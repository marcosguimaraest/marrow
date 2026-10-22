import { describe, it, expect } from 'vitest';
import { calculateDailyStats, formatDurationHoursMinutes, formatDurationMinutesSeconds } from './daily-stats';
import type { Session } from './session';

describe('DailyStats Domain Calculation', () => {
  it('formats duration into hours and minutes correctly', () => {
    expect(formatDurationHoursMinutes(0)).toBe('00h 00m');
    expect(formatDurationHoursMinutes(3660)).toBe('01h 01m');
    expect(formatDurationHoursMinutes(7200)).toBe('02h 00m');
  });

  it('formats duration into minutes and seconds correctly', () => {
    expect(formatDurationMinutesSeconds(0)).toBe('00:00');
    expect(formatDurationMinutesSeconds(65)).toBe('01:05');
    expect(formatDurationMinutesSeconds(2700)).toBe('45:00');
  });

  it('aggregates total focus time, counts and category breakdown', () => {
    const sessions: Session[] = [
      {
        id: '1',
        mission: 'Bloco 1',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 2700,
        actualFocusSec: 2700,
        pauseDurationSec: 300,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-20T10:00:00Z',
        completedAt: '2026-10-20T10:45:00Z',
        date: '2026-10-20',
        categoryId: 'cat_dev',
      },
      {
        id: '2',
        mission: 'Bloco 2',
        territory: 'CRIACAO_BRUTA',
        plannedDurationSec: 1800,
        actualFocusSec: 1200,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'INTERRUPTED',
        startedAt: '2026-10-20T11:00:00Z',
        date: '2026-10-20',
        categoryId: 'cat_writing',
      },
    ];

    const stats = calculateDailyStats(sessions, 21600);
    expect(stats.totalFocusSec).toBe(3900);
    expect(stats.completedBlocksCount).toBe(1);
    expect(stats.interruptedBlocksCount).toBe(1);
    expect(stats.totalBlocksCount).toBe(2);
    expect(stats.formattedFocusTime).toBe('01h 05m');

    const dev = stats.categoryBreakdown.find(c => c.categoryId === 'cat_dev');
    expect(dev?.focusSec).toBe(2700);

    const writing = stats.categoryBreakdown.find(c => c.categoryId === 'cat_writing');
    expect(writing?.focusSec).toBe(1200);

    expect(stats.remainingEnergySec).toBe(21600 - 3900);
  });
});
