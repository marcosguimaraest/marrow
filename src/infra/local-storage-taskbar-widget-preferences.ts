import {
  DEFAULT_TASKBAR_WIDGET_PREFERENCES,
  parseTaskbarWidgetPreferences,
  type ITaskbarWidgetPreferencesStorage,
  type TaskbarWidgetPreferences,
} from '../domain/taskbar-widget-preferences';

export const TASKBAR_WIDGET_PREFERENCES_STORAGE_KEY = 'marrow_taskbar_widget_preferences';

function cloneDefault(): TaskbarWidgetPreferences {
  return { ...DEFAULT_TASKBAR_WIDGET_PREFERENCES };
}

/**
 * Persist the pulse colors as an origin-local preference. Missing, unreadable
 * or malformed storage falls back to the defaults, and a write failure keeps
 * the choice in memory for the current run instead of throwing.
 */
export class LocalStorageTaskbarWidgetPreferences implements ITaskbarWidgetPreferencesStorage {
  load(): TaskbarWidgetPreferences {
    try {
      if (typeof localStorage === 'undefined') return cloneDefault();
      const stored = localStorage.getItem(TASKBAR_WIDGET_PREFERENCES_STORAGE_KEY);
      if (!stored) return cloneDefault();
      return parseTaskbarWidgetPreferences(JSON.parse(stored));
    } catch {
      return cloneDefault();
    }
  }

  save(preferences: TaskbarWidgetPreferences): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(TASKBAR_WIDGET_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Storage can be unavailable or full. The app keeps the in-memory value
      // and the SQLite ledger is never touched.
    }
  }
}

export class InMemoryTaskbarWidgetPreferences implements ITaskbarWidgetPreferencesStorage {
  private preferences: TaskbarWidgetPreferences;

  constructor(initial: TaskbarWidgetPreferences = cloneDefault()) {
    this.preferences = { ...initial };
  }

  load(): TaskbarWidgetPreferences {
    return { ...this.preferences };
  }

  save(preferences: TaskbarWidgetPreferences): void {
    this.preferences = { ...preferences };
  }
}
