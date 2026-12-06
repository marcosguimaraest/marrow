import { describe, expect, it, vi } from 'vitest';
import type { Category } from '../../../src/domain/category';
import type { DailyStats } from '../../../src/domain/daily-stats';
import type { GoalWithProgress } from '../../../src/domain/goal';
import type { MilestoneWithProgress } from '../../../src/domain/milestone';
import type { Session } from '../../../src/domain/session';
import { SqliteSessionRepository } from '../../../src/infra/sqlite-session-repository';
import type { SessionStoreState } from '../../../src/stores/session-store';
import {
  BOMBADIL_OBSERVATION_VERSION,
  createObservationSnapshot,
  installBombadilObservation,
  parseBombadilSearch,
  shouldInstallBombadilHarness,
  type BombadilObservationApi,
  type ObservationSources,
} from './bombadil-observation';

const session: Session = {
  id: 'bombadil-session',
  mission: 'Fixture session',
  territory: 'ESTUDO_LEITURA',
  plannedDurationSec: 1800,
  actualFocusSec: 600,
  pauseDurationSec: 0,
  shieldEnabled: true,
  status: 'INTERRUPTED',
  startedAt: '2026-11-25T15:00:00.000Z',
  completedAt: '2026-11-25T15:10:00.000Z',
  date: '2026-11-25',
  categoryId: 'cat_study',
};

const category: Category = {
  id: 'cat_study',
  name: 'ESTUDO & LEITURA',
  icon: 'menu_book',
  isDefault: true,
  isActive: true,
  createdAt: '2026-11-25T00:00:00.000Z',
};

const stats: DailyStats = {
  totalFocusSec: 600,
  completedBlocksCount: 0,
  interruptedBlocksCount: 1,
  totalBlocksCount: 1,
  formattedFocusTime: '00h 10m',
  categoryBreakdown: [],
  remainingEnergySec: 21000,
  formattedRemainingEnergy: '05h 50m',
  dailyTargetPercentage: 3,
};

function sources(): ObservationSources {
  return {
    session: (): SessionStoreState => ({
      activeSession: null,
      focusRemainingSec: 1800,
      isPaused: false,
      isCompleted: false,
      pauseElapsedSec: 0,
      currentPauseElapsedSec: 0,
      pauseRemainingSec: 0,
      pauseMode: 'defined',
    }),
    view: () => 'HUB',
    dailyStats: () => ({ todaySessions: [session], stats, loading: false }),
    persistedSessions: () => [session],
    categories: () => ({ categories: [category], selectedCategoryId: 'cat_study', loading: false }),
    goals: () => ({
      goalsWithProgress: [] as GoalWithProgress[],
      activeFilter: 'ALL',
      selectedGoalId: null,
      loading: false,
    }),
    milestones: () => ({
      milestonesWithProgress: [] as MilestoneWithProgress[],
      activeFilter: 'ACTIVE',
      selectedMilestoneId: null,
      loading: false,
    }),
  };
}

describe('Bombadil observation contract', () => {
  it('publishes a complete, read-only snapshot of the observable stores', () => {
    const snapshot = createObservationSnapshot(sources(), 'interrupted-session');

    expect(snapshot.version).toBe(BOMBADIL_OBSERVATION_VERSION);
    expect(snapshot.fixture).toBe('interrupted-session');
    expect(snapshot.ready).toBe(true);
    expect(snapshot.view).toBe('HUB');
    expect(snapshot.session.focusRemainingSec).toBe(1800);
    expect(snapshot.sessions).toEqual([session]);
    expect(snapshot.categories).toEqual([category]);
    expect(snapshot.stats).toEqual(stats);
    expect(snapshot.filters).toEqual({ goals: 'ALL', milestones: 'ACTIVE' });
  });

  it('deep-freezes every object and array exposed to the specification', () => {
    const snapshot = createObservationSnapshot(sources(), 'interrupted-session');

    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.sessions)).toBe(true);
    expect(Object.isFrozen(snapshot.sessions[0])).toBe(true);
    expect(Object.isFrozen(snapshot.stats)).toBe(true);
    expect(() => {
      (snapshot as { fixture: string | null }).fixture = 'tampered';
    }).toThrow();
    expect(() => {
      (snapshot.sessions as Session[]).push(session);
    }).toThrow();
  });

  it('detaches optional repository records for the selected planning fixture', () => {
    const ledgerCategory = { ...category, isActive: false };
    const records = { ledgerCategory, fixedGoal: null, historicalGoal: null, milestone: null };
    const snapshot = createObservationSnapshot(sources(), 'planning-categories', records);

    ledgerCategory.isActive = true;
    expect(snapshot.planningRecords?.ledgerCategory?.isActive).toBe(false);
    expect(Object.isFrozen(snapshot.planningRecords)).toBe(true);
    expect(Object.isFrozen(snapshot.planningRecords?.ledgerCategory)).toBe(true);
    expect(createObservationSnapshot(sources(), 'empty')).not.toHaveProperty('planningRecords');
  });

  it('exposes only a version and a read function, never a mutator', () => {
    const target = {} as Window & typeof globalThis;

    const uninstall = installBombadilObservation({
      fixture: 'interrupted-session',
      target,
      sources: sources(),
    });

    const api = (target as unknown as { __MARROW_BOMBADIL__: Record<string, unknown> }).__MARROW_BOMBADIL__;
    expect(Object.keys(api).sort()).toEqual(['read', 'version']);
    expect(api.version).toBe(BOMBADIL_OBSERVATION_VERSION);
    expect((api.read as () => { fixture: string | null })().fixture).toBe('interrupted-session');

    uninstall();
    expect((target as unknown as { __MARROW_BOMBADIL__?: unknown }).__MARROW_BOMBADIL__).toBeUndefined();
  });

  it('reads persisted browser sessions before the Hub refreshes its daily history', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const repository = new SqliteSessionRepository();
    const target = {} as Window & typeof globalThis & { __MARROW_BOMBADIL__: BombadilObservationApi };
    const uninstall = installBombadilObservation({ target });
    const read = target.__MARROW_BOMBADIL__.read;

    try {
      await repository.save({ ...session, status: 'RUNNING', completedAt: undefined });
      const running = read();
      expect(running.sessions).toEqual([]);
      expect(running.persistedSessions).toEqual([
        expect.objectContaining({ id: session.id, status: 'RUNNING' }),
      ]);

      await repository.update(session);
      expect(read().persistedSessions).toEqual([session]);
      expect(running.persistedSessions[0].status).toBe('RUNNING');
      expect(Object.isFrozen(read().persistedSessions[0])).toBe(true);
    } finally {
      uninstall();
      vi.unstubAllGlobals();
    }
  });

  it('installs only for the dedicated Bombadil build with an explicit URL gate', () => {
    expect(shouldInstallBombadilHarness('bombadil', '?bombadil=1')).toBe(true);
    expect(shouldInstallBombadilHarness('bombadil', '?bombadil=1&fixture=interrupted-session')).toBe(true);
    expect(shouldInstallBombadilHarness('production', '?bombadil=1')).toBe(false);
    expect(shouldInstallBombadilHarness('development', '?bombadil=1')).toBe(false);
    expect(shouldInstallBombadilHarness('bombadil', '')).toBe(false);
    expect(shouldInstallBombadilHarness('bombadil', '?bombadil=0')).toBe(false);
  });

  it('parses the fixture name and defaults to the empty fixture', () => {
    expect(parseBombadilSearch('?bombadil=1&fixture=interrupted-session')).toEqual({
      enabled: true,
      fixture: 'interrupted-session',
    });
    expect(parseBombadilSearch('?bombadil=1')).toEqual({ enabled: true, fixture: null });
    expect(parseBombadilSearch('')).toEqual({ enabled: false, fixture: null });
  });
});
