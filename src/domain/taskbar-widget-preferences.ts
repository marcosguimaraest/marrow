/**
 * App-local widget preferences. They stay outside the SQLite ledger because
 * they describe the local taskbar surface, not a focus record.
 */
export interface TaskbarWidgetPreferences {
  runningColor: string;
  idleColor: string;
}

export interface ITaskbarWidgetPreferencesStorage {
  load(): TaskbarWidgetPreferences;
  save(preferences: TaskbarWidgetPreferences): void;
}

export const DEFAULT_RUNNING_COLOR = '#13542e';
export const DEFAULT_IDLE_COLOR = '#c04b12';

export const DEFAULT_TASKBAR_WIDGET_PREFERENCES: TaskbarWidgetPreferences = {
  runningColor: DEFAULT_RUNNING_COLOR,
  idleColor: DEFAULT_IDLE_COLOR,
};

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

/**
 * Accept only `#RRGGBB`. Anything else, including missing storage, fails closed
 * to the caller's default instead of leaking a malformed native color.
 */
export function normalizeTaskbarColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null;
}

/**
 * Read a stored preference object defensively: a missing, partial or invalid
 * field falls back to its default independently so one corrupt color cannot
 * discard the other.
 */
export function parseTaskbarWidgetPreferences(raw: unknown): TaskbarWidgetPreferences {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    runningColor: normalizeTaskbarColor(source.runningColor) ?? DEFAULT_RUNNING_COLOR,
    idleColor: normalizeTaskbarColor(source.idleColor) ?? DEFAULT_IDLE_COLOR,
  };
}
