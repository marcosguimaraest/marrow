import { writable, type Readable } from 'svelte/store';
import type { Session, CreateSessionParams } from '../domain/session';
import type { SessionService, PauseParams, PauseMode } from '../services/session-service';

export interface SessionStoreState {
  activeSession: Session | null;
  focusRemainingSec: number;
  isPaused: boolean;
  isCompleted: boolean;
  pauseElapsedSec: number;
  currentPauseElapsedSec: number;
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
  onSessionEnded?: () => Promise<void> | void
): SessionStore {
  function getSnapshot(): SessionStoreState {
    return {
      activeSession: service.activeSession,
      focusRemainingSec: service.focusRemainingSec,
      isPaused: service.isPaused,
      isCompleted: service.isCompleted,
      pauseElapsedSec: service.pauseElapsedSec,
      currentPauseElapsedSec: service.currentPauseElapsedSec,
      pauseRemainingSec: service.pauseRemainingSec,
      pauseMode: service.pauseMode,
    };
  }

  const { subscribe, set } = writable<SessionStoreState>(getSnapshot());

  service.subscribe(() => {
    set(getSnapshot());
  });

  return {
    subscribe,
    getSnapshot,
    startSession: (params) => service.startSession(params),
    pauseSession: (params) => service.pauseSession(params),
    resumeSession: () => service.resumeSession(),
    sealStampEarly: async () => {
      const session = await service.sealStampEarly();
      await onSessionEnded?.();
      return session;
    },
    interruptSession: async (reason) => {
      await service.interruptSession(reason);
      await onSessionEnded?.();
    },
    resumeInterruptedSession: (id) => service.resumeInterruptedSession(id),
  };
}
