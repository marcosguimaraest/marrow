import type { IWindowManager } from '../domain/window-manager';

export class InMemoryWindowManager implements IWindowManager {
  public isMainVisible: boolean = true;

  async toExpandedMode(): Promise<void> {
    this.isMainVisible = true;
  }

  async minimize(): Promise<void> {
    this.isMainVisible = false;
  }
}

export class TauriWindowManager implements IWindowManager {
  private readonly isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  async toExpandedMode(): Promise<void> {
    if (!this.isTauri) return;

    try {
      const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
      const mainWin = await WebviewWindow.getByLabel('main');
      if (mainWin) {
        await mainWin.unminimize();
        await mainWin.show();
        await mainWin.setFocus();
      }
    } catch (err) {
      console.warn('Tauri main window restoration error:', err);
    }
  }

  async minimize(): Promise<void> {
    if (!this.isTauri) return;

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
