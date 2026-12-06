import { describe, expect, it } from 'vitest';
import {
  DEFAULT_IDLE_COLOR,
  DEFAULT_RUNNING_COLOR,
  DEFAULT_TASKBAR_WIDGET_PREFERENCES,
  normalizeTaskbarColor,
  parseTaskbarWidgetPreferences,
} from '../../src/domain/taskbar-widget-preferences';

describe('taskbar widget preferences', () => {
  it('exposes the approved default colors', () => {
    expect(DEFAULT_RUNNING_COLOR).toBe('#13542e');
    expect(DEFAULT_IDLE_COLOR).toBe('#c04b12');
    expect(DEFAULT_TASKBAR_WIDGET_PREFERENCES).toEqual({
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
  });

  it('accepts only six-digit hex colors and normalizes their case', () => {
    expect(normalizeTaskbarColor('#AABBCC')).toBe('#aabbcc');
    expect(normalizeTaskbarColor('  #0a0b0c  ')).toBe('#0a0b0c');
    expect(normalizeTaskbarColor('#abc')).toBeNull();
    expect(normalizeTaskbarColor('aabbcc')).toBeNull();
    expect(normalizeTaskbarColor('#aabbccdd')).toBeNull();
    expect(normalizeTaskbarColor(42)).toBeNull();
    expect(normalizeTaskbarColor(undefined)).toBeNull();
  });

  it('falls back to both defaults for missing or non-object storage', () => {
    expect(parseTaskbarWidgetPreferences(undefined)).toEqual(DEFAULT_TASKBAR_WIDGET_PREFERENCES);
    expect(parseTaskbarWidgetPreferences(null)).toEqual(DEFAULT_TASKBAR_WIDGET_PREFERENCES);
    expect(parseTaskbarWidgetPreferences('nope')).toEqual(DEFAULT_TASKBAR_WIDGET_PREFERENCES);
  });

  it('falls back per field so one corrupt color keeps the other', () => {
    expect(parseTaskbarWidgetPreferences({ runningColor: '#112233' })).toEqual({
      runningColor: '#112233',
      idleColor: DEFAULT_IDLE_COLOR,
    });
    expect(parseTaskbarWidgetPreferences({ runningColor: 'bad', idleColor: '#445566' })).toEqual({
      runningColor: DEFAULT_RUNNING_COLOR,
      idleColor: '#445566',
    });
  });
});
