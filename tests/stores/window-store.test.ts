import { describe, it, expect, vi } from 'vitest';
import { get } from 'svelte/store';
import { InMemoryWindowManager } from '../../src/infra/tauri-window-adapter';
import { createWindowStore } from '../../src/stores/window-store';

describe('WindowStore', () => {
  it('initializes in HUB view', () => {
    const store = createWindowStore(new InMemoryWindowManager());

    expect(get(store)).toBe('HUB');
    expect(store.getView()).toBe('HUB');
  });

  it('restores the main window while navigating between HUB and ACTIVE_SESSION', async () => {
    const manager = new InMemoryWindowManager();
    const store = createWindowStore(manager);

    await store.minimize();
    expect(manager.isMainVisible).toBe(false);

    await store.toActiveSession();
    expect(get(store)).toBe('ACTIVE_SESSION');
    expect(store.getView()).toBe('ACTIVE_SESSION');
    expect(manager.isMainVisible).toBe(true);

    await store.minimize();
    expect(manager.isMainVisible).toBe(false);
    expect(store.getView()).toBe('ACTIVE_SESSION');

    await store.toHub();
    expect(get(store)).toBe('HUB');
    expect(store.getView()).toBe('HUB');
    expect(manager.isMainVisible).toBe(true);
  });

  it('depends only on main window restoration and minimization', async () => {
    const manager = {
      toExpandedMode: vi.fn().mockResolvedValue(undefined),
      minimize: vi.fn().mockResolvedValue(undefined),
    };
    const store = createWindowStore(manager);

    await store.toActiveSession();
    await store.toHub();
    await store.minimize();

    expect(manager.toExpandedMode).toHaveBeenCalledTimes(2);
    expect(manager.minimize).toHaveBeenCalledOnce();
  });
});
