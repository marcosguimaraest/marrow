// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  InMemoryTaskbarWidgetPreferences,
  LocalStorageTaskbarWidgetPreferences,
  TASKBAR_WIDGET_PREFERENCES_STORAGE_KEY,
} from '../../src/infra/local-storage-taskbar-widget-preferences';

function stubLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  const api = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
  vi.stubGlobal('localStorage', api);
  return store;
}

describe('LocalStorageTaskbarWidgetPreferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('round-trips a saved preference', () => {
    stubLocalStorage();
    const storage = new LocalStorageTaskbarWidgetPreferences();
    storage.save({ runningColor: '#112233', idleColor: '#445566' });

    expect(storage.load()).toEqual({ runningColor: '#112233', idleColor: '#445566' });
  });

  it('returns the defaults when nothing is stored', () => {
    stubLocalStorage();
    expect(new LocalStorageTaskbarWidgetPreferences().load()).toEqual({
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
  });

  it('recovers from malformed storage instead of throwing', () => {
    stubLocalStorage({ [TASKBAR_WIDGET_PREFERENCES_STORAGE_KEY]: '{not json' });
    expect(new LocalStorageTaskbarWidgetPreferences().load()).toEqual({
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
  });

  it('keeps a valid field while repairing an invalid one', () => {
    stubLocalStorage({
      [TASKBAR_WIDGET_PREFERENCES_STORAGE_KEY]: JSON.stringify({
        runningColor: '#a1b2c3',
        idleColor: 'not-a-color',
      }),
    });
    expect(new LocalStorageTaskbarWidgetPreferences().load()).toEqual({
      runningColor: '#a1b2c3',
      idleColor: '#c04b12',
    });
  });

  it('uses the defaults when local storage is unavailable', () => {
    vi.stubGlobal('localStorage', undefined);
    const storage = new LocalStorageTaskbarWidgetPreferences();
    expect(storage.load()).toEqual({ runningColor: '#13542e', idleColor: '#c04b12' });
    expect(() => storage.save({ runningColor: '#000000', idleColor: '#ffffff' })).not.toThrow();
  });

  it('swallows a storage write failure', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    });
    expect(() =>
      new LocalStorageTaskbarWidgetPreferences().save({ runningColor: '#000000', idleColor: '#ffffff' })
    ).not.toThrow();
  });
});

describe('InMemoryTaskbarWidgetPreferences', () => {
  it('starts at the defaults and persists in memory', () => {
    const storage = new InMemoryTaskbarWidgetPreferences();
    expect(storage.load()).toEqual({ runningColor: '#13542e', idleColor: '#c04b12' });
    storage.save({ runningColor: '#010203', idleColor: '#0a0b0c' });
    expect(storage.load()).toEqual({ runningColor: '#010203', idleColor: '#0a0b0c' });
  });
});
