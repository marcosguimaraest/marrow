import { get, writable } from 'svelte/store';
import type { IWindowManager } from '../domain/window-manager';

export type WindowViewMode = 'HUB' | 'ACTIVE_SESSION';

export function createWindowStore(windowManager: IWindowManager) {
  const currentView = writable<WindowViewMode>('HUB');

  return {
    subscribe: currentView.subscribe,
    getView: () => get(currentView),
    toHub: async () => {
      currentView.set('HUB');
      await windowManager.toExpandedMode();
    },
    toActiveSession: async () => {
      currentView.set('ACTIVE_SESSION');
      await windowManager.toExpandedMode();
    },
    minimize: () => windowManager.minimize(),
  };
}
