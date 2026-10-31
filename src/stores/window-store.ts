import { writable } from 'svelte/store';
import type { IWindowManager } from '../domain/window-manager';

export type WindowViewMode = 'HUB' | 'ACTIVE_SESSION';

export function createWindowStore(windowManager: IWindowManager) {
  const currentView = writable<WindowViewMode>('HUB');
  const alwaysOnTopStore = writable<boolean>(true);
  let autoWidgetOnBlur: boolean = true;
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

  const toHub = async (keepWidget: boolean = true) => {
    currentView.set('HUB');
    await windowManager.expandFromWidget(keepWidget);
  };

  const toActiveSession = async (keepWidget: boolean = false) => {
    currentView.set('ACTIVE_SESSION');
    await windowManager.expandFromWidget(keepWidget);
  };

  const toWidget = async (keepMain: boolean = false) => {
    // Se não for manter o main visível, preservamos ACTIVE_SESSION para que a janela principal nunca fique em branco
    if (!keepMain) {
      currentView.set('ACTIVE_SESSION');
    }
    await windowManager.showWidget(keepMain);
  };

  const hideWidget = async () => {
    await windowManager.hideWidget();
  };

  const toggleAlwaysOnTop = async (): Promise<boolean> => {
    const next = await windowManager.toggleAlwaysOnTop();
    alwaysOnTopStore.set(next);
    return next;
  };

  const setWidgetPillMode = async (isPill: boolean) => {
    await windowManager.setWidgetPillMode(isPill);
  };

  const minimize = async () => {
    await windowManager.minimize();
  };

  const setAutoWidgetOnBlur = (enabled: boolean) => {
    autoWidgetOnBlur = enabled;
  };

  const setupFocusListener = (): (() => void) => {
    return windowManager.onFocusChange((focused) => {
      if (!focused && autoWidgetOnBlur && activeViewValue === 'ACTIVE_SESSION') {
        toWidget();
      }
    });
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
