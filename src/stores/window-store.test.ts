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

  it('switches between HUB and ACTIVE_SESSION in main window without secondary widget', async () => {
    const store = createWindowStore(windowManager);

    await store.toActiveSession();
    expect(store.getView()).toBe('ACTIVE_SESSION');
    expect(windowManager.isMainVisible).toBe(true);

    await store.toHub();
    expect(store.getView()).toBe('HUB');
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
