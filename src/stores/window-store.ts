import { writable } from 'svelte/store';
import type { IWindowManager } from '../infra/tauri-window-adapter';

export type WindowViewMode = 'HUB' | 'ACTIVE_SESSION' | 'WIDGET';

export function createWindowStore(windowManager: IWindowManager) {
  const currentView = writable<WindowViewMode>('HUB');
  let autoWidgetOnBlur: boolean = true;
  let activeViewValue: WindowViewMode = 'HUB';

  currentView.subscribe((val) => {
    activeViewValue = val;
  });

  const toHub = async () => {
    currentView.set('HUB');
    await windowManager.toExpandedMode();
  };

  const toActiveSession = async () => {
    currentView.set('ACTIVE_SESSION');
    await windowManager.toExpandedMode();
  };

  const toWidget = async () => {
    currentView.set('WIDGET');
    await windowManager.toWidgetMode();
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
    toHub,
    toActiveSession,
    toWidget,
    minimize,
    setAutoWidgetOnBlur,
    setupFocusListener,
  };
}
