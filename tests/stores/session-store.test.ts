import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { SessionService } from '../../src/services/session-service';
import { createSessionStore } from '../../src/stores/session-store';

describe('SessionStore', () => {
  let repository: InMemorySessionRepository;
  let service: SessionService;
  let onCompleted: ReturnType<typeof vi.fn>;
  let notify: ReturnType<typeof vi.fn>;

  const params = {
    mission: 'Local focus mission',
    territory: 'TRABALHO_PROFUNDO' as const,
    plannedDurationSec: 1800,
  };

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new InMemorySessionRepository();
    onCompleted = vi.fn().mockResolvedValue(undefined);
    notify = vi.fn().mockResolvedValue(undefined);
    service = new SessionService({
      repository,
      audioService: {
        playHonk: vi.fn(),
        playTimerComplete: vi.fn(),
        playPauseAlert: vi.fn(),
      },
      notificationService: { notify },
      onSessionCompleted: onCompleted,
      getCurrentDate: () => '2026-10-20',
      getCurrentISO: () => new Date().toISOString(),
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('publishes the active session and timer ticks from the local service', async () => {
    const store = createSessionStore(service);
    expect(get(store).activeSession).toBeNull();
    expect(get(store).isPaused).toBe(false);

    const session = await store.startSession(params);

    expect(get(store).activeSession).toEqual(session);
    expect(store.getSnapshot().focusRemainingSec).toBe(1800);
    expect(await repository.findById(session.id)).toEqual(session);

    await vi.advanceTimersByTimeAsync(2000);

    expect(get(store).focusRemainingSec).toBe(1798);
    expect(get(store).activeSession?.actualFocusSec).toBe(2);
  });

  it('publishes natural completion and preserves service notification and completion callbacks', async () => {
    const store = createSessionStore(service, onCompleted);
    const session = await store.startSession({ ...params, plannedDurationSec: 5 });

    await vi.advanceTimersByTimeAsync(5000);

    expect(get(store).activeSession).toBeNull();
    expect(get(store).isCompleted).toBe(true);
    expect(await repository.findById(session.id)).toMatchObject({
      status: 'COMPLETED', actualFocusSec: 5,
    });
    expect(onCompleted).toHaveBeenCalledOnce();
    expect(onCompleted).toHaveBeenCalledWith(expect.objectContaining({ id: session.id, status: 'COMPLETED' }));
    expect(notify).toHaveBeenCalledWith('Marrow - Bloco Concluído!', expect.stringContaining(params.mission));
  });

  it('pauses and resumes directly while keeping timer and subscribers in sync', async () => {
    const onEnded = vi.fn();
    const store = createSessionStore(service, onEnded);
    await store.startSession(params);
    await vi.advanceTimersByTimeAsync(2000);

    store.pauseSession({ mode: 'defined', durationMin: 5 });
    expect(get(store)).toMatchObject({ isPaused: true, pauseMode: 'defined', pauseRemainingSec: 300 });

    await vi.advanceTimersByTimeAsync(3000);
    expect(get(store)).toMatchObject({ focusRemainingSec: 1798, pauseElapsedSec: 3, pauseRemainingSec: 297 });

    store.resumeSession();
    await vi.advanceTimersByTimeAsync(1000);
    expect(get(store)).toMatchObject({ isPaused: false, focusRemainingSec: 1797, pauseElapsedSec: 3 });
    expect(onEnded).not.toHaveBeenCalled();
  });

  it('supports arbitrary pauses directly in the main window', async () => {
    const store = createSessionStore(service);
    await store.startSession(params);

    store.pauseSession({ mode: 'arbitrary' });
    await vi.advanceTimersByTimeAsync(2000);

    expect(get(store)).toMatchObject({
      isPaused: true, pauseMode: 'arbitrary', focusRemainingSec: 1800, pauseElapsedSec: 2, pauseRemainingSec: 0,
    });

    store.resumeSession();
    expect(get(store).isPaused).toBe(false);
  });

  it('exposes the current pause elapsed separately from cumulative pause time', async () => {
    const store = createSessionStore(service);
    await store.startSession(params);

    store.pauseSession({ mode: 'arbitrary' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(get(store)).toMatchObject({ currentPauseElapsedSec: 2, pauseElapsedSec: 2 });

    store.resumeSession();
    store.pauseSession({ mode: 'arbitrary' });
    expect(get(store).currentPauseElapsedSec).toBe(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(get(store)).toMatchObject({ currentPauseElapsedSec: 3, pauseElapsedSec: 5 });
  });

  it('catches up the widget pause elapsed on a delayed tick while keeping ledger and countdown ticks', async () => {
    const store = createSessionStore(service);
    const session = await store.startSession(params);
    store.pauseSession({ mode: 'defined', durationMin: 1 });

    vi.setSystemTime(Date.now() + 5000);
    await vi.advanceTimersByTimeAsync(1000);

    expect(get(store)).toMatchObject({
      currentPauseElapsedSec: 6,
      pauseElapsedSec: 1,
      pauseRemainingSec: 59,
      focusRemainingSec: params.plannedDurationSec,
    });
    await store.sealStampEarly();
    expect(await repository.findById(session.id)).toMatchObject({ pauseDurationSec: 1 });
  });

  it('seals locally, persists focused time, and awaits the ended callback', async () => {
    const onEnded = vi.fn(async () => {
      const sessions = await repository.findAll();
      expect(sessions[0]).toMatchObject({ status: 'COMPLETED', actualFocusSec: 4 });
      expect(service.activeSession).toBeNull();
    });
    const store = createSessionStore(service, onEnded);
    await store.startSession(params);
    await vi.advanceTimersByTimeAsync(4000);

    const sealed = await store.sealStampEarly();

    expect(sealed).toMatchObject({ status: 'COMPLETED', actualFocusSec: 4 });
    expect(get(store).activeSession).toBeNull();
    expect(onEnded).toHaveBeenCalledOnce();
    expect(onCompleted).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('interrupts locally, awaits the ended callback, and resumes the persisted session', async () => {
    const onEnded = vi.fn(async () => {
      expect((await repository.findAll())[0]).toMatchObject({
        status: 'INTERRUPTED', notes: 'A deliberate break', actualFocusSec: 4,
      });
      expect(service.activeSession).toBeNull();
    });
    const store = createSessionStore(service, onEnded);
    const session = await store.startSession(params);
    await vi.advanceTimersByTimeAsync(4000);

    await store.interruptSession('A deliberate break');

    expect(get(store).activeSession).toBeNull();
    expect(onEnded).toHaveBeenCalledOnce();
    expect(onCompleted).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    const resumed = await store.resumeInterruptedSession(session.id);
    expect(resumed).toMatchObject({ id: session.id, status: 'RUNNING', actualFocusSec: 4 });
    expect(get(store).focusRemainingSec).toBe(1796);
    await vi.advanceTimersByTimeAsync(1000);
    expect(get(store).activeSession?.actualFocusSec).toBe(5);
    expect(get(store).focusRemainingSec).toBe(1795);
    expect(onEnded).toHaveBeenCalledOnce();
  });

  it('preserves the current session and skips the ended callback when resuming an unknown session fails', async () => {
    const onEnded = vi.fn();
    const store = createSessionStore(service, onEnded);
    const current = await store.startSession(params);

    await expect(store.resumeInterruptedSession('missing')).rejects.toThrow('não encontrada');

    expect(get(store).activeSession?.id).toBe(current.id);
    expect(onEnded).not.toHaveBeenCalled();
  });
});
