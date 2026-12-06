import { writable, type Readable } from 'svelte/store';
import {
  DEFAULT_IDLE_COLOR,
  DEFAULT_RUNNING_COLOR,
  normalizeTaskbarColor,
  type ITaskbarWidgetPreferencesStorage,
  type TaskbarWidgetPreferences,
} from '../domain/taskbar-widget-preferences';

export interface TaskbarWidgetPreferencesStore extends Readable<TaskbarWidgetPreferences> {
  getSnapshot(): TaskbarWidgetPreferences;
  setRunningColor(color: string): void;
  setIdleColor(color: string): void;
  resetRunningColor(): void;
  resetIdleColor(): void;
}

/**
 * App-local preference store for the two independent pulse colors. Valid
 * `#RRGGBB` updates persist immediately; invalid input is ignored so a stray
 * value can never reach the native payload. Resetting one color leaves the
 * other choice in place.
 */
export function createTaskbarWidgetPreferencesStore(
  storage: ITaskbarWidgetPreferencesStorage
): TaskbarWidgetPreferencesStore {
  const initial = storage.load();
  const { subscribe, set } = writable<TaskbarWidgetPreferences>(initial);
  let current = initial;
  subscribe((value) => {
    current = value;
  });

  function commit(next: TaskbarWidgetPreferences): void {
    current = next;
    set(next);
    storage.save(next);
  }

  return {
    subscribe,
    getSnapshot: () => current,
    setRunningColor: (color) => {
      const normalized = normalizeTaskbarColor(color);
      if (normalized) commit({ ...current, runningColor: normalized });
    },
    setIdleColor: (color) => {
      const normalized = normalizeTaskbarColor(color);
      if (normalized) commit({ ...current, idleColor: normalized });
    },
    resetRunningColor: () => commit({ ...current, runningColor: DEFAULT_RUNNING_COLOR }),
    resetIdleColor: () => commit({ ...current, idleColor: DEFAULT_IDLE_COLOR }),
  };
}
