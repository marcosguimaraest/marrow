import type { Session } from './session';

export interface SessionSyncState {
  activeSession: Session | null;
  focusRemainingSec: number;
  isPaused: boolean;
  pauseElapsedSec: number;
  pauseRemainingSec: number;
  pauseMode: 'defined' | 'arbitrary' | null;
  categoryName?: string;
  categoryColor?: string;
}

export type SessionSyncAction =
  | { type: 'PAUSE'; mode: 'defined' | 'arbitrary'; durationMin?: number }
  | { type: 'RESUME' }
  | { type: 'SEAL' }
  | { type: 'INTERRUPT'; reason: string }
  | { type: 'REQUEST_STATE' };

export interface ICrossWindowBridge {
  emitState(state: SessionSyncState): Promise<void>;
  onState(callback: (state: SessionSyncState) => void | Promise<void>): () => void;
  emitAction(action: SessionSyncAction): Promise<void>;
  onAction(callback: (action: SessionSyncAction) => void | Promise<void>): () => void;
}
