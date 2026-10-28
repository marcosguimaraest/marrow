import type {
  ICrossWindowBridge,
  SessionSyncState,
  SessionSyncAction,
} from '../domain/session-sync';

const STATE_EVENT = 'marrow://session-sync-state';
const ACTION_EVENT = 'marrow://session-sync-action';

export class InMemoryCrossWindowBridge implements ICrossWindowBridge {
  private stateListeners: Set<(state: SessionSyncState) => void | Promise<void>> = new Set();
  private actionListeners: Set<(action: SessionSyncAction) => void | Promise<void>> = new Set();

  async emitState(state: SessionSyncState): Promise<void> {
    for (const listener of this.stateListeners) {
      await listener(state);
    }
  }

  onState(callback: (state: SessionSyncState) => void | Promise<void>): () => void {
    this.stateListeners.add(callback);
    return () => {
      this.stateListeners.delete(callback);
    };
  }

  async emitAction(action: SessionSyncAction): Promise<void> {
    for (const listener of this.actionListeners) {
      await listener(action);
    }
  }

  onAction(callback: (action: SessionSyncAction) => void | Promise<void>): () => void {
    this.actionListeners.add(callback);
    return () => {
      this.actionListeners.delete(callback);
    };
  }
}

export class TauriCrossWindowBridge implements ICrossWindowBridge {
  private isTauri: boolean;
  private broadcastChannel: BroadcastChannel | null = null;

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    if (!this.isTauri && typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.broadcastChannel = new BroadcastChannel('marrow_cross_window_channel');
    }
  }

  async emitState(state: SessionSyncState): Promise<void> {
    if (this.isTauri) {
      try {
        const { emit } = await import('@tauri-apps/api/event');
        await emit(STATE_EVENT, state);
      } catch (err) {
        console.warn('Tauri emitState error:', err);
      }
    } else if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'STATE', payload: state });
    }
  }

  onState(callback: (state: SessionSyncState) => void): () => void {
    if (this.isTauri) {
      let unlistenFn: (() => void) | undefined;
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<SessionSyncState>(STATE_EVENT, (event) => {
          callback(event.payload);
        }).then((unlisten) => {
          unlistenFn = unlisten;
        });
      });

      return () => {
        if (unlistenFn) unlistenFn();
      };
    }

    if (this.broadcastChannel) {
      const handler = (e: MessageEvent) => {
        if (e.data?.type === 'STATE') {
          callback(e.data.payload);
        }
      };
      this.broadcastChannel.addEventListener('message', handler);
      return () => {
        this.broadcastChannel?.removeEventListener('message', handler);
      };
    }

    return () => {};
  }

  async emitAction(action: SessionSyncAction): Promise<void> {
    if (this.isTauri) {
      try {
        const { emit } = await import('@tauri-apps/api/event');
        await emit(ACTION_EVENT, action);
      } catch (err) {
        console.warn('Tauri emitAction error:', err);
      }
    } else if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'ACTION', payload: action });
    }
  }

  onAction(callback: (action: SessionSyncAction) => void): () => void {
    if (this.isTauri) {
      let unlistenFn: (() => void) | undefined;
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<SessionSyncAction>(ACTION_EVENT, (event) => {
          callback(event.payload);
        }).then((unlisten) => {
          unlistenFn = unlisten;
        });
      });

      return () => {
        if (unlistenFn) unlistenFn();
      };
    }

    if (this.broadcastChannel) {
      const handler = (e: MessageEvent) => {
        if (e.data?.type === 'ACTION') {
          callback(e.data.payload);
        }
      };
      this.broadcastChannel.addEventListener('message', handler);
      return () => {
        this.broadcastChannel?.removeEventListener('message', handler);
      };
    }

    return () => {};
  }
}
