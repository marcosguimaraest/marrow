import { writable } from 'svelte/store';
import type { IWindowManager } from '../domain/window-manager';

export type WindowViewMode = 'HUB' | 'ACTIVE_SESSION';

export function createWindowStore(windowManager: IWindowManager) {
  const currentView = writable<WindowViewMode>('HUB');
  const alwaysOnTopStore = writable<boolean>(true);
  let activeViewValue: WindowViewMode = 'HUB';
  let alwaysOnTopValue: boolean = true;

  currentView.subscribe((val) => {
    activeViewValue = val;
  });

  alwaysOnTopStore.subscribe((val) => {
    alwaysOnTopValue = val;
  });

  // Load initial pin state
  windowManager.isAlwaysOnTop().then((pinned) => {
    alwaysOnTopStore.set(pinned);
  });

  const toHub = async (_keepWidget?: boolean) => {
    currentView.set('HUB');
    await windowManager.toExpandedMode();
  };

  const toActiveSession = async (_keepWidget?: boolean) => {
    currentView.set('ACTIVE_SESSION');
    await windowManager.toExpandedMode();
  };

  const toWidget = async (_keepMain?: boolean) => {
    // Deprecated: PiP widget retired. Session remains in main window.
    await windowManager.toExpandedMode();
  };

  const hideWidget = async () => {
    // Deprecated
  };

  const toggleAlwaysOnTop = async (): Promise<boolean> => {
    const next = await windowManager.toggleAlwaysOnTop();
    alwaysOnTopStore.set(next);
    return next;
  };

  const setWidgetPillMode = async (_isPill: boolean) => {
    // Deprecated
  };

  const minimize = async () => {
    await windowManager.minimize();
  };

  const setAutoWidgetOnBlur = (_enabled: boolean) => {
    // Deprecated: auto widget on blur disabled
  };

  const setupFocusListener = (): (() => void) => {
    return () => {};
  };

  return {
    subscribe: currentView.subscribe,
    alwaysOnTop: { subscribe: alwaysOnTopStore.subscribe },
    getAlwaysOnTop: () => alwaysOnTopValue,
    getView: () => activeViewValue,
    toHub,
    toActiveSession,
    toWidget,
    hideWidget,
    toggleAlwaysOnTop,
    setWidgetPillMode,
    minimize,
    setAutoWidgetOnBlur,
    setupFocusListener,
  };
}
