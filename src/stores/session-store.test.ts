import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InMemorySessionRepository } from '../infra/in-memory-session-repository';
import { InMemoryCrossWindowBridge } from '../infra/cross-window-bridge';
import { SessionService } from '../services/session-service';
import { createSessionStore, createWidgetSessionStore } from './session-store';

describe('SessionStore (TDD)', () => {
  let repository: InMemorySessionRepository;
  let service: SessionService;
  let bridge: InMemoryCrossWindowBridge;

  beforeEach(() => {
    repository = new InMemorySessionRepository();
    bridge = new InMemoryCrossWindowBridge();
    service = new SessionService({
      repository,
      audioService: {
        playHonk: vi.fn(),
        playTimerComplete: vi.fn(),
        playPauseAlert: vi.fn(),
      },
      notificationService: {
        notify: vi.fn().mockResolvedValue(undefined),
      },
      getCurrentDate: () => '2026-10-20',
      getCurrentISO: () => '2026-10-20T14:15:00.000Z',
    });
  });

  it('should create reactive store reflecting active session state', async () => {
    const store = createSessionStore(service);
    let state = store.getSnapshot();
    expect(state.activeSession).toBeNull();
    expect(state.isPaused).toBe(false);

    await store.startSession({
      mission: 'Test Mission',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 2700,
    });

    state = store.getSnapshot();
    expect(state.activeSession?.mission).toBe('Test Mission');
    expect(state.focusRemainingSec).toBe(2700);
  });

  it('should update reactive store when timer completes naturally', async () => {
    vi.useFakeTimers();
    const store = createSessionStore(service);

    await store.startSession({
      mission: 'Test Mission 2',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 5,
    });

    expect(store.getSnapshot().activeSession).not.toBeNull();

    await vi.advanceTimersByTimeAsync(5000);

    const state = store.getSnapshot();
    expect(state.activeSession).toBeNull();
    expect(state.isCompleted).toBe(true);
    vi.useRealTimers();
  });

  it('should emit state to cross-window bridge when session updates', async () => {
    const stateCallback = vi.fn();
    bridge.onState(stateCallback);

    const store = createSessionStore(service, bridge);

    await store.startSession({
      mission: 'Bridge Mission',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
    });

    expect(stateCallback).toHaveBeenCalled();
    const lastCall = stateCallback.mock.calls[stateCallback.mock.calls.length - 1][0];
    expect(lastCall.activeSession?.mission).toBe('Bridge Mission');
    expect(lastCall.focusRemainingSec).toBe(1800);
  });

  it('should process remote actions received via bridge', async () => {
    const onEnded = vi.fn();
    const store = createSessionStore(service, bridge, onEnded);

    await store.startSession({
      mission: 'Remote Action Mission',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
    });

    // Pause via bridge
    await bridge.emitAction({ type: 'PAUSE', mode: 'defined', durationMin: 5 });
    expect(store.getSnapshot().isPaused).toBe(true);
    expect(store.getSnapshot().pauseRemainingSec).toBe(300);

    // Resume via bridge
    await bridge.emitAction({ type: 'RESUME' });
    expect(store.getSnapshot().isPaused).toBe(false);

    // Seal via bridge
    await bridge.emitAction({ type: 'SEAL' });
    expect(store.getSnapshot().activeSession).toBeNull();
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it('should allow widget session store to mirror host state and trigger actions', async () => {
    const hostStore = createSessionStore(service, bridge);
    const widgetStore = createWidgetSessionStore(bridge);

    let widgetState = widgetStore.getSnapshot();
    expect(widgetState.activeSession).toBeNull();

    await hostStore.startSession({
      mission: 'Widget Mirrored Mission',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1200,
    });

    widgetState = widgetStore.getSnapshot();
    expect(widgetState.activeSession?.mission).toBe('Widget Mirrored Mission');
    expect(widgetState.focusRemainingSec).toBe(1200);

    // Widget triggers pause
    widgetStore.pauseSession({ mode: 'defined', durationMin: 10 });
    expect(hostStore.getSnapshot().isPaused).toBe(true);

    // Widget triggers resume
    widgetStore.resumeSession();
    expect(hostStore.getSnapshot().isPaused).toBe(false);
  });
});
