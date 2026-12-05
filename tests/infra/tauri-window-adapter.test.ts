import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryWindowManager, TauriWindowManager } from '../../src/infra/tauri-window-adapter';

const { getByLabel, invoke } = vi.hoisted(() => ({
  getByLabel: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: { getByLabel },
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

describe('Main window manager', () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('restores the in-memory main window after minimization', async () => {
    const manager = new InMemoryWindowManager();
    expect(manager.isMainVisible).toBe(true);

    await manager.minimize();
    expect(manager.isMainVisible).toBe(false);

    await manager.toExpandedMode();
    expect(manager.isMainVisible).toBe(true);
  });

  it('unminimizes, shows, and focuses the native main window without a widget command', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    const calls: string[] = [];
    getByLabel.mockResolvedValue({
      unminimize: vi.fn(async () => { calls.push('unminimize'); }),
      show: vi.fn(async () => { calls.push('show'); }),
      setFocus: vi.fn(async () => { calls.push('focus'); }),
    });

    await new TauriWindowManager().toExpandedMode();

    expect(getByLabel.mock.calls).toEqual([['main']]);
    expect(calls).toEqual(['unminimize', 'show', 'focus']);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('minimizes the native main window', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    const minimize = vi.fn().mockResolvedValue(undefined);
    getByLabel.mockResolvedValue({ minimize });

    await new TauriWindowManager().minimize();

    expect(getByLabel.mock.calls).toEqual([['main']]);
    expect(minimize).toHaveBeenCalledOnce();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('supports web preview without calling native APIs', async () => {
    vi.stubGlobal('window', {});
    const manager = new TauriWindowManager();

    await manager.toExpandedMode();
    await manager.minimize();

    expect(getByLabel).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('handles a missing native main window without issuing a widget fallback', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    getByLabel.mockResolvedValue(null);
    const manager = new TauriWindowManager();

    await expect(manager.toExpandedMode()).resolves.toBeUndefined();
    await expect(manager.minimize()).resolves.toBeUndefined();

    expect(getByLabel.mock.calls).toEqual([['main'], ['main']]);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('reports native restoration failure without throwing into navigation', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    const failure = new Error('Native window unavailable');
    getByLabel.mockRejectedValue(failure);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(new TauriWindowManager().toExpandedMode()).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith(expect.any(String), failure);
  });
});
