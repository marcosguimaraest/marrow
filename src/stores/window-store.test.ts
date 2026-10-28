import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryWindowManager } from '../infra/tauri-window-adapter';
import { createWindowStore } from './window-store';

describe('WindowStore (TDD)', () => {
  let windowManager: InMemoryWindowManager;

  beforeEach(() => {
    windowManager = new InMemoryWindowManager();
  });

  it('initializes in HUB view and expands main window', async () => {
    const store = createWindowStore(windowManager);
    let current = '';
    store.subscribe((val) => {
      current = val;
    });

    expect(current).toBe('HUB');
    expect(windowManager.isMainVisible).toBe(true);
  });

  it('transitions to widget mode, hiding main and showing widget', async () => {
    const store = createWindowStore(windowManager);

    await store.toWidget();
    expect(windowManager.isWidgetVisible).toBe(true);
    expect(windowManager.isMainVisible).toBe(false);
  });

  it('preserves ACTIVE_SESSION view in main window when switching to widget mode', async () => {
    const store = createWindowStore(windowManager);

    await store.toActiveSession();
    expect(store.getView()).toBe('ACTIVE_SESSION');

    await store.toWidget();
    expect(store.getView()).toBe('ACTIVE_SESSION');
    expect(windowManager.isWidgetVisible).toBe(true);
    expect(windowManager.isMainVisible).toBe(false);
  });

  it('restores main window and hides widget when expanding to active session or hub', async () => {
    const store = createWindowStore(windowManager);

    await store.toWidget();
    expect(windowManager.isWidgetVisible).toBe(true);

    await store.toActiveSession();
    expect(windowManager.isWidgetVisible).toBe(false);
    expect(windowManager.isMainVisible).toBe(true);

    await store.toWidget();
    await store.toHub();
    expect(windowManager.isWidgetVisible).toBe(false);
    expect(windowManager.isMainVisible).toBe(true);
  });

  it('toggles always on top reactively', async () => {
    const store = createWindowStore(windowManager);

    expect(store.getAlwaysOnTop()).toBe(true);
    const toggled = await store.toggleAlwaysOnTop();
    expect(toggled).toBe(false);
    expect(store.getAlwaysOnTop()).toBe(false);
  });
});
