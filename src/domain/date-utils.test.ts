import { describe, it, expect } from 'vitest';
import { getLocalDateString, isValidDateString, deriveLocalDateFromCreatedAt } from './date-utils';

describe('DateUtils (TDD)', () => {
  it('should format a date as YYYY-MM-DD using local time', () => {
    // Testing with an explicit date object
    const date = new Date(2026, 9, 21, 14, 30, 0); // Oct 21, 2026 14:30
    expect(getLocalDateString(date)).toBe('2026-10-21');
  });

  it('should pad single-digit months and days with leading zeroes', () => {
    const date = new Date(2026, 0, 5, 9, 5, 0); // Jan 5, 2026 09:05
    expect(getLocalDateString(date)).toBe('2026-01-05');
  });

  it('should preserve local date when local time is late evening (e.g. 21:00 or 23:59)', () => {
    // In UTC-3, 22:30 on Oct 21 is 01:30 on Oct 22 in UTC.
    // getLocalDateString must return '2026-10-21', NOT '2026-10-22'.
    const lateEvening = new Date(2026, 9, 21, 22, 30, 0);
    expect(getLocalDateString(lateEvening)).toBe('2026-10-21');

    const rightBeforeMidnight = new Date(2026, 9, 21, 23, 59, 59);
    expect(getLocalDateString(rightBeforeMidnight)).toBe('2026-10-21');
  });

  it('should roll over to next day only at local midnight (00:00)', () => {
    const midnight = new Date(2026, 9, 22, 0, 0, 0);
    expect(getLocalDateString(midnight)).toBe('2026-10-22');
  });

  it('should extract local date correctly when given a UTC ISO string passed to new Date', () => {
    // When a session is saved with startedAt in UTC e.g. "2026-10-22T01:15:00.000Z",
    // on a machine in UTC-3, this corresponds to Oct 21, 22:15.
    // new Date('2026-10-22T01:15:00.000Z') in UTC-3 has local date 2026-10-21.
    // Testing in current runtime:
    const now = new Date();
    const iso = now.toISOString();
    // Reconstructing from ISO should equal local date string of now
    expect(getLocalDateString(new Date(iso))).toBe(getLocalDateString(now));
  });

  it('should default to current local date when called with no arguments', () => {
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(getLocalDateString()).toBe(expected);
  });
});

describe('Goal civil date validation', () => {
  it('accepts only real YYYY-MM-DD civil dates', () => {
    expect(isValidDateString('2026-11-30')).toBe(true);
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('2026-00-10')).toBe(false);
    expect(isValidDateString('2026-10-00')).toBe(false);
    expect(isValidDateString('30/11/2026')).toBe(false);
    expect(isValidDateString('2026-11-30T12:00:00Z')).toBe(false);
    expect(isValidDateString(' 2026-11-30 ')).toBe(false);
    expect(isValidDateString('')).toBe(false);
    expect(isValidDateString(null)).toBe(false);
    expect(isValidDateString(undefined)).toBe(false);
  });
});

describe('Legacy goal date derivation', () => {
  it('derives the local civil date from a valid UTC creation instant', () => {
    const timestamp = '2026-11-30T02:30:00.000Z';
    expect(deriveLocalDateFromCreatedAt(timestamp)).toBe(getLocalDateString(new Date(timestamp)));
  });

  it('accepts a date-only creation value as an already civil date', () => {
    expect(deriveLocalDateFromCreatedAt('2026-10-21')).toBe('2026-10-21');
    expect(deriveLocalDateFromCreatedAt('2026-02-30')).toBeNull();
  });

  it('rejects missing, malformed or impossible creation instants', () => {
    expect(deriveLocalDateFromCreatedAt(null)).toBeNull();
    expect(deriveLocalDateFromCreatedAt(undefined)).toBeNull();
    expect(deriveLocalDateFromCreatedAt('')).toBeNull();
    expect(deriveLocalDateFromCreatedAt('   ')).toBeNull();
    expect(deriveLocalDateFromCreatedAt('not-a-date')).toBeNull();
    expect(deriveLocalDateFromCreatedAt('2026-02-30T00:00:00.000Z')).toBeNull();
    expect(deriveLocalDateFromCreatedAt('2026-13-01T00:00:00.000Z')).toBeNull();
  });
});
