import { describe, it, expect } from 'vitest';
import { calculateDailyStats, formatDurationHoursMinutes, formatDurationMinutesSeconds } from '../../src/domain/daily-stats';
import type { Session } from '../../src/domain/session';
import type { Category } from '../../src/domain/category';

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

  it('uses user custom categories when provided and preserves zero-focus active categories', () => {
    const customCategories: Category[] = [
      { id: 'cat_study', name: 'ESTUDO', icon: 'menu_book', createdAt: '2026-10-27T10:00:00Z', isActive: true },
      { id: 'cat_movies', name: 'FILMES', icon: 'movie', createdAt: '2026-10-27T10:00:00Z', isActive: true },
      { id: 'cat_journal', name: 'JOURNAL', icon: 'auto_stories', createdAt: '2026-10-27T10:00:00Z', isActive: true },
      { id: 'cat_work', name: 'TRABALHO', icon: 'terminal', createdAt: '2026-10-27T10:00:00Z', isActive: true },
    ];

    const sessions: Session[] = [
      {
        id: 's1',
        mission: 'Estudo Matinal',
        territory: 'ESTUDO_LEITURA',
        plannedDurationSec: 2700,
        actualFocusSec: 1800,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-27T14:00:00Z',
        date: '2026-10-27',
        categoryId: 'cat_study',
      },
    ];

    const stats = calculateDailyStats(sessions, customCategories, 21600);
    expect(stats.categoryBreakdown).toHaveLength(4);

    const study = stats.categoryBreakdown.find(c => c.categoryId === 'cat_study');
    expect(study?.categoryName).toBe('ESTUDO');
    expect(study?.focusSec).toBe(1800);
    expect(study?.formattedTime).toBe('00h 30m');

    const movies = stats.categoryBreakdown.find(c => c.categoryId === 'cat_movies');
    expect(movies?.categoryName).toBe('FILMES');
    expect(movies?.focusSec).toBe(0);
    expect(movies?.formattedTime).toBe('00h 00m');

    const work = stats.categoryBreakdown.find(c => c.categoryId === 'cat_work');
    expect(work?.categoryName).toBe('TRABALHO');
    expect(work?.focusSec).toBe(0);
  });

  it('includes inactive or unlisted categories if they have focus time today', () => {
    const activeCategories: Category[] = [
      { id: 'cat_study', name: 'ESTUDO', icon: 'menu_book', createdAt: '2026-10-27T10:00:00Z', isActive: true },
    ];

    const sessions: Session[] = [
      {
        id: 's1',
        mission: 'Trabalho Antigo',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 2700,
        actualFocusSec: 1200,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-27T11:00:00Z',
        date: '2026-10-27',
        categoryId: 'cat_deactivated',
      },
    ];

    const stats = calculateDailyStats(sessions, activeCategories);
    expect(stats.categoryBreakdown).toHaveLength(2);

    const deactivated = stats.categoryBreakdown.find(c => c.categoryId === 'cat_deactivated');
    expect(deactivated).toBeDefined();
    expect(deactivated?.focusSec).toBe(1200);
  });

  it('handles sessions with missing categoryId without assigning to cat_dev', () => {
    const activeCategories: Category[] = [
      { id: 'cat_study', name: 'ESTUDO', icon: 'menu_book', createdAt: '2026-10-27T10:00:00Z', isActive: true },
    ];

    const sessions: Session[] = [
      {
        id: 's1',
        mission: 'Sessão sem categoria',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 1800,
        actualFocusSec: 900,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-27T11:00:00Z',
        date: '2026-10-27',
      },
    ];

    const stats = calculateDailyStats(sessions, activeCategories);
    const uncategorized = stats.categoryBreakdown.find(c => c.categoryId === 'uncategorized');
    expect(uncategorized).toBeDefined();
    expect(uncategorized?.categoryName).toBe('SEM CATEGORIA');
    expect(uncategorized?.focusSec).toBe(900);

    const dev = stats.categoryBreakdown.find(c => c.categoryId === 'cat_dev');
    expect(dev).toBeUndefined();
  });
});
