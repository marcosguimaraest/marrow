import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { InMemoryCategoryRepository } from '../../src/infra/in-memory-category-repository';
import { createDailyStatsStore } from '../../src/stores/daily-stats-store';
import type { Session } from '../../src/domain/session';

describe('DailyStatsStore (TDD)', () => {
  let repository: InMemorySessionRepository;
  let categoryRepo: InMemoryCategoryRepository;

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new InMemorySessionRepository();
    categoryRepo = new InMemoryCategoryRepository();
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

  it('should dynamically load categories from categoryRepository and build accurate categoryBreakdown', async () => {
    const today = '2026-10-27';
    vi.setSystemTime(new Date(2026, 9, 27, 10, 0, 0));

    await categoryRepo.init();
    // Create custom user categories
    const catFilmes = await categoryRepo.createCategory({ name: 'FILMES', icon: 'movie' });
    const catTrabalho = await categoryRepo.createCategory({ name: 'TRABALHO', icon: 'work' });

    // Save session in FILMES
    const session: Session = {
      id: 'sess-filmes-1',
      mission: 'Assistir Documentário',
      territory: 'OFFLINE_TOTAL',
      plannedDurationSec: 2700,
      actualFocusSec: 2700,
      pauseDurationSec: 0,
      shieldEnabled: false,
      status: 'COMPLETED',
      startedAt: '2026-10-27T10:00:00.000Z',
      date: today,
      categoryId: catFilmes.id,
    };
    await repository.save(session);

    const store = createDailyStatsStore(repository, categoryRepo, () => today);
    await store.refresh();

    let state: any;
    store.subscribe((val) => {
      state = val;
    })();

    const filmesBreakdown = state.stats.categoryBreakdown.find((c: any) => c.categoryId === catFilmes.id);
    expect(filmesBreakdown).toBeDefined();
    expect(filmesBreakdown.categoryName).toBe('FILMES');
    expect(filmesBreakdown.focusSec).toBe(2700);
    expect(filmesBreakdown.formattedTime).toBe('00h 45m');

    const trabalhoBreakdown = state.stats.categoryBreakdown.find((c: any) => c.categoryId === catTrabalho.id);
    expect(trabalhoBreakdown).toBeDefined();
    expect(trabalhoBreakdown.categoryName).toBe('TRABALHO');
    expect(trabalhoBreakdown.focusSec).toBe(0);
    expect(trabalhoBreakdown.formattedTime).toBe('00h 00m');
  });

  it('should resolve and include deactivated categories when they have sessions recorded today', async () => {
    const today = '2026-10-27';
    vi.setSystemTime(new Date(2026, 9, 27, 10, 0, 0));

    await categoryRepo.init();
    const tempCat = await categoryRepo.createCategory({ name: 'PROVISÓRIA', icon: 'schedule' });

    // Session recorded before deactivation
    const session: Session = {
      id: 'sess-temp-1',
      mission: 'Tarefa Provisória',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
      actualFocusSec: 1800,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-27T08:00:00.000Z',
      date: today,
      categoryId: tempCat.id,
    };
    await repository.save(session);

    // Now deactivate the category
    await categoryRepo.deactivateCategory(tempCat.id);

    const store = createDailyStatsStore(repository, categoryRepo, () => today);
    await store.refresh();

    let state: any;
    store.subscribe((val) => {
      state = val;
    })();

    const tempBreakdown = state.stats.categoryBreakdown.find((c: any) => c.categoryId === tempCat.id);
    expect(tempBreakdown).toBeDefined();
    expect(tempBreakdown.categoryName).toBe('PROVISÓRIA');
    expect(tempBreakdown.focusSec).toBe(1800);
  });
});
