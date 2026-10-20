import { describe, it, expect } from 'vitest';
import type { Session } from './session';
import { calculateDailyStats } from './daily-stats';

describe('DailyStats (TDD)', () => {
  const sampleSessions: Session[] = [
    {
      id: '1',
      mission: 'Tarefa 1',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 2700,
      actualFocusSec: 2700, // 45m
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-20T08:30:00.000Z',
      completedAt: '2026-10-20T09:15:00.000Z',
      date: '2026-10-20',
    },
    {
      id: '2',
      mission: 'Tarefa 2',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 2700,
      actualFocusSec: 1800, // 30m
      pauseDurationSec: 300,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-20T09:30:00.000Z',
      completedAt: '2026-10-20T10:05:00.000Z',
      date: '2026-10-20',
    },
    {
      id: '3',
      mission: 'Tarefa Interrompida',
      territory: 'CRIACAO_BRUTA',
      plannedDurationSec: 2700,
      actualFocusSec: 600, // 10m
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'INTERRUPTED',
      startedAt: '2026-10-20T10:30:00.000Z',
      date: '2026-10-20',
    },
  ];

  it('should calculate total focus time and block counts', () => {
    const stats = calculateDailyStats(sampleSessions);
    expect(stats.totalFocusSec).toBe(5100); // 2700 + 1800 + 600 = 5100s = 1h 25m
    expect(stats.completedBlocksCount).toBe(2);
    expect(stats.interruptedBlocksCount).toBe(1);
    expect(stats.totalBlocksCount).toBe(3);
  });

  it('should format total focus time into human readable string', () => {
    const stats = calculateDailyStats(sampleSessions);
    expect(stats.formattedFocusTime).toBe('01h 25m');
  });
});
