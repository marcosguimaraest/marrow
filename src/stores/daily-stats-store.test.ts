import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InMemorySessionRepository } from '../infra/in-memory-session-repository';
import { createDailyStatsStore } from './daily-stats-store';
import type { Session } from '../domain/session';

describe('DailyStatsStore (TDD)', () => {
  let repository: InMemorySessionRepository;

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new InMemorySessionRepository();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should query today sessions using local date by default even past 21:00', async () => {
    // Set system time to 2026-10-21 22:45:00 (which in UTC is 2026-10-22 01:45:00)
    const lateNight = new Date(2026, 9, 21, 22, 45, 0);
    vi.setSystemTime(lateNight);

    // Save a session that was completed earlier today on Oct 21
    const sessionEarlierToday: Session = {
      id: 'session-1',
      mission: 'Estudo Matinal',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 2700,
      actualFocusSec: 2700,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T13:00:00.000Z',
      date: '2026-10-21',
    };
    await repository.save(sessionEarlierToday);

    // Create store with default parameters
    const store = createDailyStatsStore(repository);
    await store.refresh();

    let state: any;
    store.subscribe((val) => {
      state = val;
    })();

    // It should find the session from today (2026-10-21), NOT look for 2026-10-22
    expect(state.todaySessions).toHaveLength(1);
    expect(state.todaySessions[0].id).toBe('session-1');
    expect(state.stats.totalFocusSec).toBe(2700);
    expect(state.stats.completedBlocksCount).toBe(1);
  });
});
