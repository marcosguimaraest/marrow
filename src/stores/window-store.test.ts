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

  it('restores main window and allows keeping or hiding widget when navigating to hub or active session', async () => {
    const store = createWindowStore(windowManager);

    await store.toWidget();
    expect(windowManager.isWidgetVisible).toBe(true);

    // Expanding to active session hides widget by default
    await store.toActiveSession();
    expect(windowManager.isWidgetVisible).toBe(false);
    expect(windowManager.isMainVisible).toBe(true);

    // Opening widget while keeping main visible in Hub
    await store.toHub();
    expect(store.getView()).toBe('HUB');
    await store.toWidget(true);
    expect(windowManager.isWidgetVisible).toBe(true);
    expect(windowManager.isMainVisible).toBe(true);
    expect(store.getView()).toBe('HUB'); // Preserved HUB view!

    // toHub(false) explicitly hides widget if requested
    await store.toHub(false);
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
