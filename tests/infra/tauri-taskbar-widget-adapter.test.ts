// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TaskbarWidgetPayload } from '../../src/domain/taskbar-widget';
import {
  InMemoryTaskbarWidgetAdapter,
  TauriTaskbarWidgetAdapter,
} from '../../src/infra/tauri-taskbar-widget-adapter';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@tauri-apps/api/core', () => ({ invoke }));

const payload: TaskbarWidgetPayload = {
  state: 'running',
  title: 'Revisar capítulo',
  milestone: 'Entregar manuscrito',
  seconds: 1122,
  runningColor: '#13542e',
  idleColor: '#c04b12',
};

describe('taskbar widget adapters', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('records payloads in the non-native adapter', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    await adapter.update(payload);
    expect(adapter.lastPayload).toEqual(payload);
    expect(adapter.updates).toEqual([payload]);
  });

  it('invokes set_taskbar_widget with the sole payload key in the native shell', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    invoke.mockResolvedValue(undefined);

    await new TauriTaskbarWidgetAdapter().update(payload);

    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('set_taskbar_widget', { payload });
    const [, args] = invoke.mock.calls[0] as [string, Record<string, unknown>];
    expect(Object.keys(args)).toEqual(['payload']);
  });

  it('skips native invokes in browser development', async () => {
    vi.stubGlobal('window', {});

    await expect(new TauriTaskbarWidgetAdapter().update(payload)).resolves.toBeUndefined();

    expect(invoke).not.toHaveBeenCalled();
  });

  it('surfaces a native failure so the publisher can absorb it', async () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    invoke.mockRejectedValue(new Error('widget unavailable'));

    await expect(new TauriTaskbarWidgetAdapter().update(payload)).rejects.toThrow('widget unavailable');
  });
});
