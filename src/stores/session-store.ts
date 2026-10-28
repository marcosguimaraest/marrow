import { writable, type Readable } from 'svelte/store';
import type { Session, CreateSessionParams } from '../domain/session';
import type { SessionService, PauseParams, PauseMode } from '../services/session-service';
import type { ICrossWindowBridge, SessionSyncState } from '../domain/session-sync';

export interface SessionStoreState {
  activeSession: Session | null;
  focusRemainingSec: number;
  isPaused: boolean;
  isCompleted: boolean;
  pauseElapsedSec: number;
  pauseRemainingSec: number;
  pauseMode: PauseMode;
}

export interface SessionStore extends Readable<SessionStoreState> {
  getSnapshot(): SessionStoreState;
  startSession(params: CreateSessionParams): Promise<Session>;
  pauseSession(params: PauseParams): void;
  resumeSession(): void;
  sealStampEarly(): Promise<Session | null>;
  interruptSession(reason?: string): Promise<void>;
  resumeInterruptedSession(id: string): Promise<Session>;
}

export function createSessionStore(
  service: SessionService,
  bridge?: ICrossWindowBridge,
  onSessionEnded?: () => Promise<void> | void
): SessionStore {
  function getSnapshot(): SessionStoreState {
    return {
      activeSession: service.activeSession,
      focusRemainingSec: service.focusRemainingSec,
      isPaused: service.isPaused,
      isCompleted: service.isCompleted,
      pauseElapsedSec: service.pauseElapsedSec,
      pauseRemainingSec: service.pauseRemainingSec,
      pauseMode: service.pauseMode,
    };
  }

  const { subscribe, set } = writable<SessionStoreState>(getSnapshot());

  const syncStateToBridge = () => {
    if (bridge) {
      bridge.emitState({
        activeSession: service.activeSession,
        focusRemainingSec: service.focusRemainingSec,
        isPaused: service.isPaused,
        pauseElapsedSec: service.pauseElapsedSec,
        pauseRemainingSec: service.pauseRemainingSec,
        pauseMode: service.pauseMode,
      });
    }
  };

  service.subscribe(() => {
    set(getSnapshot());
    syncStateToBridge();
  });

  if (bridge) {
    bridge.onAction(async (action) => {
      switch (action.type) {
        case 'PAUSE':
          service.pauseSession({ mode: action.mode, durationMin: action.durationMin });
          break;
        case 'RESUME':
          service.resumeSession();
          break;
        case 'SEAL':
          await service.sealStampEarly();
          if (onSessionEnded) {
            await onSessionEnded();
          }
          break;
        case 'INTERRUPT':
          await service.interruptSession(action.reason);
          if (onSessionEnded) {
            await onSessionEnded();
          }
          break;
        case 'REQUEST_STATE':
          syncStateToBridge();
          break;
      }
    });
  }

  return {
    subscribe,
    getSnapshot,
    startSession: async (params) => {
      const session = await service.startSession(params);
      syncStateToBridge();
      return session;
    },
    pauseSession: (params) => {
      service.pauseSession(params);
      syncStateToBridge();
    },
    resumeSession: () => {
      service.resumeSession();
      syncStateToBridge();
    },
    sealStampEarly: async () => {
      const res = await service.sealStampEarly();
      syncStateToBridge();
      if (onSessionEnded) {
        await onSessionEnded();
      }
      return res;
    },
    interruptSession: async (reason) => {
      await service.interruptSession(reason);
      syncStateToBridge();
      if (onSessionEnded) {
        await onSessionEnded();
      }
    },
    resumeInterruptedSession: async (id) => {
      const res = await service.resumeInterruptedSession(id);
      syncStateToBridge();
      return res;
    },
  };
}

export function createWidgetSessionStore(bridge: ICrossWindowBridge) {
  let currentState: SessionSyncState = {
    activeSession: null,
    focusRemainingSec: 0,
    isPaused: false,
    pauseElapsedSec: 0,
    pauseRemainingSec: 0,
    pauseMode: null,
  };

  const { subscribe, set } = writable<SessionSyncState>(currentState);

  bridge.onState((state) => {
    currentState = state;
    set(currentState);
  });

  bridge.emitAction({ type: 'REQUEST_STATE' });

  return {
    subscribe,
    getSnapshot: () => currentState,
    pauseSession: (params: PauseParams) => {
      bridge.emitAction({
        type: 'PAUSE',
        mode: params.mode,
        durationMin: params.durationMin,
      });
    },
    resumeSession: () => {
      bridge.emitAction({ type: 'RESUME' });
    },
    sealStampEarly: async () => {
      await bridge.emitAction({ type: 'SEAL' });
      return null;
    },
    interruptSession: async (reason: string = 'Interrompido via mini widget') => {
      await bridge.emitAction({ type: 'INTERRUPT', reason });
    },
  };
}
