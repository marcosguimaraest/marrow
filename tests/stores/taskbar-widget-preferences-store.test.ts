import { describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { InMemoryTaskbarWidgetPreferences } from '../../src/infra/local-storage-taskbar-widget-preferences';
import { createTaskbarWidgetPreferencesStore } from '../../src/stores/taskbar-widget-preferences-store';
import type {
  ITaskbarWidgetPreferencesStorage,
  TaskbarWidgetPreferences,
} from '../../src/domain/taskbar-widget-preferences';

class RecordingStorage implements ITaskbarWidgetPreferencesStorage {
  public saved: TaskbarWidgetPreferences[] = [];
  constructor(private readonly value: TaskbarWidgetPreferences) {}
  load(): TaskbarWidgetPreferences {
    return { ...this.value };
  }
  save(preferences: TaskbarWidgetPreferences): void {
    this.saved.push({ ...preferences });
  }
}

describe('taskbar widget preferences store', () => {
  it('starts from the stored value and exposes it', () => {
    const store = createTaskbarWidgetPreferencesStore(
      new InMemoryTaskbarWidgetPreferences({ runningColor: '#010101', idleColor: '#020202' })
    );
    expect(get(store)).toEqual({ runningColor: '#010101', idleColor: '#020202' });
    expect(store.getSnapshot()).toEqual({ runningColor: '#010101', idleColor: '#020202' });
  });

  it('normalizes and persists valid color changes', () => {
    const storage = new RecordingStorage({ runningColor: '#13542e', idleColor: '#c04b12' });
    const store = createTaskbarWidgetPreferencesStore(storage);

    store.setRunningColor('#AABBCC');

    expect(get(store).runningColor).toBe('#aabbcc');
    expect(get(store).idleColor).toBe('#c04b12');
    expect(storage.saved.at(-1)).toEqual({ runningColor: '#aabbcc', idleColor: '#c04b12' });
  });

  it('ignores invalid colors and never persists them', () => {
    const storage = new RecordingStorage({ runningColor: '#13542e', idleColor: '#c04b12' });
    const store = createTaskbarWidgetPreferencesStore(storage);

    store.setRunningColor('nope');
    store.setIdleColor('#12345');

    expect(get(store)).toEqual({ runningColor: '#13542e', idleColor: '#c04b12' });
    expect(storage.saved).toHaveLength(0);
  });

  it('resets one color without touching the other choice', () => {
    const store = createTaskbarWidgetPreferencesStore(new InMemoryTaskbarWidgetPreferences());
    store.setRunningColor('#112233');
    store.setIdleColor('#445566');

    store.resetRunningColor();
    expect(get(store)).toEqual({ runningColor: '#13542e', idleColor: '#445566' });

    store.resetIdleColor();
    expect(get(store)).toEqual({ runningColor: '#13542e', idleColor: '#c04b12' });
  });
});
