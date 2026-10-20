export interface IWindowManager {
  toWidgetMode(): Promise<void>;
  toExpandedMode(): Promise<void>;
  minimize(): Promise<void>;
  onFocusChange(callback: (focused: boolean) => void): () => void;
}

export class TauriWindowManager implements IWindowManager {
  private isTauri: boolean = false;

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  async toWidgetMode(): Promise<void> {
    if (this.isTauri) {
      try {
        const { getCurrentWindow, LogicalSize } = await import('@tauri-apps/api/window');
        const appWindow = getCurrentWindow();
        await appWindow.setSize(new LogicalSize(560, 260));
        await appWindow.setAlwaysOnTop(true);
      } catch (err) {
        console.warn('Tauri window resize error:', err);
      }
    }
  }

  async toExpandedMode(): Promise<void> {
    if (this.isTauri) {
      try {
        const { getCurrentWindow, LogicalSize } = await import('@tauri-apps/api/window');
        const appWindow = getCurrentWindow();
        await appWindow.setSize(new LogicalSize(1200, 800));
        await appWindow.setAlwaysOnTop(false);
      } catch (err) {
        console.warn('Tauri window resize error:', err);
      }
    }
  }

  async minimize(): Promise<void> {
    if (this.isTauri) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const appWindow = getCurrentWindow();
        await appWindow.minimize();
      } catch (err) {
        console.warn('Tauri window minimize error:', err);
      }
    }
  }

  onFocusChange(callback: (focused: boolean) => void): () => void {
    if (this.isTauri) {
      let cleanup: (() => void) | undefined;

      import('@tauri-apps/api/window').then(({ getCurrentWindow }) => {
        const appWindow = getCurrentWindow();
        appWindow.onFocusChanged(({ payload: focused }) => {
          callback(focused);
        }).then((unlisten) => {
          cleanup = unlisten;
        });
      });

      return () => {
        if (typeof cleanup === 'function') {
          cleanup();
        }
      };
    }

    // Web fallback
    const onFocus = () => callback(true);
    const onBlur = () => callback(false);

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
      window.addEventListener('blur', onBlur);
      return () => {
        window.removeEventListener('focus', onFocus);
        window.removeEventListener('blur', onBlur);
      };
    }

    return () => {};
  }
}
