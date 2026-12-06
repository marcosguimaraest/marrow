import type { ITaskbarWidgetAdapter, TaskbarWidgetPayload } from '../domain/taskbar-widget';

/**
 * Records the payloads the publisher hands over. Used by tests and by any
 * environment that must not reach the native shell.
 */
export class InMemoryTaskbarWidgetAdapter implements ITaskbarWidgetAdapter {
  public readonly updates: TaskbarWidgetPayload[] = [];
  public lastPayload: TaskbarWidgetPayload | null = null;

  async update(payload: TaskbarWidgetPayload): Promise<void> {
    this.lastPayload = payload;
    this.updates.push(payload);
  }
}

export class TauriTaskbarWidgetAdapter implements ITaskbarWidgetAdapter {
  private readonly isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  async update(payload: TaskbarWidgetPayload): Promise<void> {
    // Browser development and the isolated preview never reach the native shell.
    if (!this.isTauri) return;

    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('set_taskbar_widget', { payload });
  }
}
