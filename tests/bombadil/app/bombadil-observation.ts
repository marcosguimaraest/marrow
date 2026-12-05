import { get } from 'svelte/store';
import type { Category } from '../../../src/domain/category';
import type { DailyStats } from '../../../src/domain/daily-stats';
import type { GoalFilter, GoalStoreState } from '../../../src/stores/goal-store';
import type { Goal, GoalWithProgress } from '../../../src/domain/goal';
import type { MilestoneFilter, MilestoneStoreState } from '../../../src/stores/milestone-store';
import type { Milestone, MilestoneWithProgress } from '../../../src/domain/milestone';
import type { Session } from '../../../src/domain/session';
import type { CategoryStoreState } from '../../../src/stores/category-store';
import type { SessionStoreState } from '../../../src/stores/session-store';
import type { WindowViewMode } from '../../../src/stores/window-store';
import {
  categoryStore,
  dailyStatsStore,
  goalStore,
  milestoneStore,
  sessionStore,
  windowStore,
} from '../../../src/stores';

export const BOMBADIL_OBSERVATION_VERSION = 1 as const;

export interface PlanningRecords {
  ledgerCategory: Category | null;
  fixedGoal: Goal | null;
  historicalGoal: Goal | null;
  milestone: Milestone | null;
}

export interface BombadilObservationSnapshot {
  readonly version: typeof BOMBADIL_OBSERVATION_VERSION;
  readonly fixture: string | null;
  readonly ready: true;
  readonly view: WindowViewMode;
  readonly session: Readonly<SessionStoreState>;
  readonly sessions: readonly Session[];
  readonly persistedSessions: readonly Session[];
  readonly categories: readonly Category[];
  readonly goals: readonly GoalWithProgress[];
  readonly milestones: readonly MilestoneWithProgress[];
  readonly selectedCategoryId: string;
  readonly selectedGoalId: string | null;
  readonly selectedMilestoneId: string | null;
  readonly filters: {
    readonly goals: GoalFilter;
    readonly milestones: MilestoneFilter;
  };
  readonly stats: Readonly<DailyStats>;
  readonly planningRecords?: Readonly<PlanningRecords>;
}

export interface ObservationSources {
  session: () => SessionStoreState;
  view: () => WindowViewMode;
  dailyStats: () => { todaySessions: Session[]; stats: DailyStats };
  persistedSessions: () => Session[];
  categories: () => CategoryStoreState;
  goals: () => GoalStoreState;
  milestones: () => MilestoneStoreState;
}

export interface BombadilObservationApi {
  readonly version: typeof BOMBADIL_OBSERVATION_VERSION;
  readonly read: () => BombadilObservationSnapshot;
}

export interface InstallBombadilObservationOptions {
  fixture?: string | null;
  target?: Window & typeof globalThis;
  sources?: ObservationSources;
  planningRecords?: () => PlanningRecords;
}

const defaultSources: ObservationSources = {
  session: () => sessionStore.getSnapshot(),
  view: () => windowStore.getView(),
  dailyStats: () => get(dailyStatsStore),
  // The browser session repository writes this snapshot before the Hub refreshes history.
  persistedSessions: () => JSON.parse(localStorage.getItem('marrow_sessions_backup') ?? '[]') as Session[],
  categories: () => get(categoryStore),
  goals: () => get(goalStore),
  milestones: () => get(milestoneStore),
};

function cloneJson<T>(value: T): T {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : (JSON.parse(JSON.stringify(value)) as T);
}

/**
 * Freeze a detached copy so a specification can never mutate live store state.
 * Only use this on values already cloned by `createObservationSnapshot`.
 */
export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

export function createObservationSnapshot(
  sources: ObservationSources,
  fixture: string | null,
  planningRecords?: PlanningRecords
): BombadilObservationSnapshot {
  const session = sources.session();
  const daily = sources.dailyStats();
  const categories = sources.categories();
  const goals = sources.goals();
  const milestones = sources.milestones();

  return deepFreeze({
    version: BOMBADIL_OBSERVATION_VERSION,
    fixture,
    ready: true as const,
    view: sources.view(),
    session: cloneJson(session),
    sessions: cloneJson(daily.todaySessions),
    persistedSessions: cloneJson(sources.persistedSessions()),
    categories: cloneJson(categories.categories),
    goals: cloneJson(goals.goalsWithProgress),
    milestones: cloneJson(milestones.milestonesWithProgress),
    selectedCategoryId: categories.selectedCategoryId,
    selectedGoalId: goals.selectedGoalId,
    selectedMilestoneId: milestones.selectedMilestoneId,
    filters: {
      goals: goals.activeFilter,
      milestones: milestones.activeFilter,
    },
    stats: cloneJson(daily.stats),
    ...(planningRecords && { planningRecords: cloneJson(planningRecords) }),
  });
}

export function parseBombadilSearch(search: string): { enabled: boolean; fixture: string | null } {
  const params = new URLSearchParams(search);
  return {
    enabled: params.get('bombadil') === '1',
    fixture: params.get('fixture'),
  };
}

export function shouldInstallBombadilHarness(mode: string, search: string): boolean {
  return mode === 'bombadil' && parseBombadilSearch(search).enabled;
}

export function installBombadilObservation(
  options: InstallBombadilObservationOptions = {}
): () => void {
  const sources = options.sources ?? defaultSources;
  const target = options.target ?? window;
  const fixture = options.fixture ?? null;

  const api: BombadilObservationApi = Object.freeze({
    version: BOMBADIL_OBSERVATION_VERSION,
    read: () => createObservationSnapshot(sources, fixture, options.planningRecords?.()),
  });

  Object.defineProperty(target, '__MARROW_BOMBADIL__', {
    value: api,
    configurable: true,
    enumerable: false,
    writable: false,
  });

  return () => {
    delete (target as unknown as { __MARROW_BOMBADIL__?: BombadilObservationApi }).__MARROW_BOMBADIL__;
  };
}
