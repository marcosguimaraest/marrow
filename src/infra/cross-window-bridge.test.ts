import { describe, it, expect, vi } from 'vitest';
import { InMemoryCrossWindowBridge } from './cross-window-bridge';
import type { SessionSyncState, SessionSyncAction } from '../domain/session-sync';

describe('CrossWindowBridge', () => {
  it('transfers session sync state from host to listener', async () => {
    const bridge = new InMemoryCrossWindowBridge();
    const stateCallback = vi.fn();

    const unsubscribe = bridge.onState(stateCallback);

    const sampleState: SessionSyncState = {
      activeSession: null,
      focusRemainingSec: 1500,
      isPaused: false,
      pauseElapsedSec: 0,
      pauseRemainingSec: 0,
      pauseMode: null,
      categoryName: 'Trabalho',
    };

    await bridge.emitState(sampleState);

    expect(stateCallback).toHaveBeenCalledWith(sampleState);

    unsubscribe();
    await bridge.emitState({ ...sampleState, focusRemainingSec: 1499 });
    expect(stateCallback).toHaveBeenCalledTimes(1);
  });

  it('transfers actions from remote to host listener', async () => {
    const bridge = new InMemoryCrossWindowBridge();
    const actionCallback = vi.fn();

    const unsubscribe = bridge.onAction(actionCallback);

    const action: SessionSyncAction = { type: 'PAUSE', mode: 'defined', durationMin: 5 };
    await bridge.emitAction(action);

    expect(actionCallback).toHaveBeenCalledWith(action);

    unsubscribe();
    await bridge.emitAction({ type: 'RESUME' });
    expect(actionCallback).toHaveBeenCalledTimes(1);
  });
});
