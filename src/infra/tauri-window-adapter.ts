import type { IWindowManager, WidgetPosition } from '../domain/window-manager';
export type { IWindowManager, WidgetPosition } from '../domain/window-manager';

export const WIDGET_WIDTH = 380;
export const WIDGET_HEIGHT = 340;
export const WIDGET_PILL_HEIGHT = 56;
export const WIDGET_MARGIN = 20;

export const STORAGE_POS_KEY = 'marrow_widget_coords';
export const STORAGE_PIN_KEY = 'marrow_widget_pin';

export function calculatePiPPosition(
  workArea: { position: { x: number; y: number }; size: { width: number; height: number } },
  scaleFactor: number = 1,
  margin: number = WIDGET_MARGIN
): WidgetPosition {
  const logicalWorkWidth = workArea.size.width / scaleFactor;
  const logicalWorkHeight = workArea.size.height / scaleFactor;
  const logicalWorkX = workArea.position.x / scaleFactor;
  const logicalWorkY = workArea.position.y / scaleFactor;

  const targetX = Math.round(logicalWorkX + logicalWorkWidth - WIDGET_WIDTH - margin);
  const targetY = Math.round(logicalWorkY + logicalWorkHeight - WIDGET_HEIGHT - margin);

  return { x: targetX, y: targetY };
}

export class InMemoryWindowManager implements IWindowManager {
  public isWidgetVisible: boolean = false;
  public isMainVisible: boolean = true;
  public isPillMode: boolean = false;
  private alwaysOnTopState: boolean = true;
  private focusListeners: Set<(focused: boolean) => void> = new Set();

  constructor() {
    if (typeof localStorage !== 'undefined') {
      const savedPin = localStorage.getItem(STORAGE_PIN_KEY);
      if (savedPin !== null) {
        this.alwaysOnTopState = savedPin === 'true';
      }
    }
  }

  async showWidget(keepMain: boolean = false): Promise<void> {
    this.isWidgetVisible = true;
    if (!keepMain) {
      this.isMainVisible = false;
    }
  }

  async hideWidget(): Promise<void> {
    this.isWidgetVisible = false;
  }

  async expandFromWidget(keepWidget: boolean = false): Promise<void> {
    if (!keepWidget) {
      this.isWidgetVisible = false;
    }
    this.isMainVisible = true;
  }

  async toExpandedMode(): Promise<void> {
    this.isMainVisible = true;
    this.isWidgetVisible = false;
  }

  async minimize(): Promise<void> {
    this.isMainVisible = false;
  }

  async toggleAlwaysOnTop(): Promise<boolean> {
    this.alwaysOnTopState = !this.alwaysOnTopState;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PIN_KEY, String(this.alwaysOnTopState));
    }
    return this.alwaysOnTopState;
  }

  async isAlwaysOnTop(): Promise<boolean> {
    return this.alwaysOnTopState;
  }

  async setWidgetPillMode(isPill: boolean): Promise<void> {
    this.isPillMode = isPill;
  }

  getSavedPosition(): WidgetPosition | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_POS_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  savePosition(pos: WidgetPosition): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(pos));
    }
  }

  async calculateDefaultPiPPosition(): Promise<WidgetPosition> {
    return {
      x: 1920 - WIDGET_WIDTH - WIDGET_MARGIN,
      y: 1040 - WIDGET_HEIGHT - WIDGET_MARGIN,
    };
  }

  onFocusChange(callback: (focused: boolean) => void): () => void {
    this.focusListeners.add(callback);
    return () => {
      this.focusListeners.delete(callback);
    };
  }
}

export class TauriWindowManager implements IWindowManager {
  private isTauri: boolean = false;
  private unlistenMove?: () => void;

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  getSavedPosition(): WidgetPosition | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_POS_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  }

  savePosition(pos: WidgetPosition): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(pos));
    }
  }

  async calculateDefaultPiPPosition(): Promise<WidgetPosition> {
    if (this.isTauri) {
      try {
        const { primaryMonitor } = await import('@tauri-apps/api/window');
        const monitor = await primaryMonitor();
        if (monitor) {
          return calculatePiPPosition(
            monitor.workArea,
            monitor.scaleFactor,
            WIDGET_MARGIN
          );
        }
      } catch (err) {
        console.warn('Failed to get primaryMonitor for PiP position:', err);
      }
    }

    return {
      x: 1920 - WIDGET_WIDTH - WIDGET_MARGIN,
      y: 1040 - WIDGET_HEIGHT - WIDGET_MARGIN,
    };
  }

  async isAlwaysOnTop(): Promise<boolean> {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_PIN_KEY);
      if (saved !== null) {
        return saved === 'true';
      }
    }
    return true;
  }

  async toggleAlwaysOnTop(): Promise<boolean> {
    const nextVal = !(await this.isAlwaysOnTop());
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PIN_KEY, String(nextVal));
    }

    if (this.isTauri) {
      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const widgetWin = await WebviewWindow.getByLabel('widget');
        if (widgetWin) {
          await widgetWin.setAlwaysOnTop(nextVal);
        }
      } catch (err) {
        console.warn('Failed to setAlwaysOnTop on widget:', err);
      }
    }

    return nextVal;
  }

  async showWidget(keepMain: boolean = false): Promise<void> {
    if (this.isTauri) {
      // 1. Substituição atômica via Rust (oculta main se keepMain for falso, e exibe widget)
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('show_widget_window', { keepMain });
      } catch (err) {
        console.warn('show_widget_window invoke fallback:', err);
      }

      // 2. Configurações de foco, pin e posição da janela do widget
      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const { LogicalPosition } = await import('@tauri-apps/api/window');

        const widgetWin = await WebviewWindow.getByLabel('widget');
        const mainWin = await WebviewWindow.getByLabel('main');

        if (widgetWin) {
          try {
            await widgetWin.setFocusable(false);
          } catch {}

          try {
            const pinned = await this.isAlwaysOnTop();
            await widgetWin.setAlwaysOnTop(pinned);
          } catch {}

          try {
            let pos = this.getSavedPosition();
            if (!pos) {
              pos = await this.calculateDefaultPiPPosition();
            }
            await widgetWin.setPosition(new LogicalPosition(pos.x, pos.y));
          } catch {}

          if (!this.unlistenMove) {
            try {
              const unlisten = await widgetWin.onMoved(({ payload: physicalPos }) => {
                this.savePosition({ x: physicalPos.x, y: physicalPos.y });
              });
              this.unlistenMove = unlisten;
            } catch {}
          }

          try {
            await widgetWin.show();
          } catch {}
        }

        if (mainWin && !keepMain) {
          try {
            await mainWin.hide();
          } catch {}
        }
      } catch (err) {
        console.warn('Tauri showWidget setup error:', err);
      }
    }
  }

  async hideWidget(): Promise<void> {
    if (this.isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('hide_widget_window');
      } catch (err) {
        console.warn('hide_widget_window invoke fallback:', err);
      }

      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const widgetWin = await WebviewWindow.getByLabel('widget');
        if (widgetWin) {
          await widgetWin.hide();
        }
      } catch (err) {
        console.warn('Tauri hideWidget error:', err);
      }
    }
  }

  async expandFromWidget(keepWidget: boolean = false): Promise<void> {
    if (this.isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('expand_from_widget_window', { keepWidget });
      } catch (err) {
        console.warn('expand_from_widget_window invoke fallback:', err);
      }

      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const widgetWin = await WebviewWindow.getByLabel('widget');
        const mainWin = await WebviewWindow.getByLabel('main');

        if (widgetWin && !keepWidget) {
          try {
            await widgetWin.hide();
          } catch {}
        }

        if (mainWin) {
          try {
            await mainWin.show();
            await mainWin.setFocus();
          } catch {}
        }
      } catch (err) {
        console.warn('Tauri expandFromWidget error:', err);
      }
    }
  }

  async toExpandedMode(): Promise<void> {
    await this.expandFromWidget();
  }

  async setWidgetPillMode(isPill: boolean): Promise<void> {
    if (this.isTauri) {
      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const { LogicalSize } = await import('@tauri-apps/api/window');
        const widgetWin = await WebviewWindow.getByLabel('widget');
        if (widgetWin) {
          await widgetWin.setSize(
            new LogicalSize(WIDGET_WIDTH, isPill ? WIDGET_PILL_HEIGHT : WIDGET_HEIGHT)
          );
        }
      } catch (err) {
        console.warn('Tauri setWidgetPillMode error:', err);
      }
    }
  }

  async minimize(): Promise<void> {
    if (this.isTauri) {
      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const mainWin = await WebviewWindow.getByLabel('main');
        if (mainWin) {
          await mainWin.minimize();
        }
      } catch (err) {
        console.warn('Tauri minimize error:', err);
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
