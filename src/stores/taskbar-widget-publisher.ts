import { get, type Readable } from 'svelte/store';
import type { IGoalRepository } from '../domain/goal-repository';
import type { IMilestoneRepository } from '../domain/milestone-repository';
import type { GoalStoreState } from './goal-store';
import type { MilestoneStoreState } from './milestone-store';
import type { SessionStore } from './session-store';
import type { TaskbarWidgetPreferencesStore } from './taskbar-widget-preferences-store';
import {
  projectTaskbarWidget,
  type ITaskbarWidgetAdapter,
  type TaskbarWidgetPayload,
} from '../domain/taskbar-widget';

/**
 * Only the read surface the publisher needs, so it stays headless and easy to
 * feed from the composition root, a test or a fake.
 */
export interface TaskbarWidgetPublisherSources {
  sessionStore: Pick<SessionStore, 'subscribe' | 'getSnapshot'>;
  goalStore: Readable<GoalStoreState>;
  milestoneStore: Readable<MilestoneStoreState>;
  goalRepository: Pick<IGoalRepository, 'findById'>;
  milestoneRepository: Pick<IMilestoneRepository, 'findById'>;
  preferencesStore: Pick<TaskbarWidgetPreferencesStore, 'subscribe' | 'getSnapshot'>;
  adapter: ITaskbarWidgetAdapter;
}

export interface TaskbarWidgetPublisher {
  start(): void;
  stop(): void;
  publishNow(): void;
}

const INITIAL_RETRY_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 4000;
const PLANNING_RETRY_DELAY_MS = 2000;

interface PlanningLookup<T> {
  sessionId: string;
  id: string;
  record: T | null;
  list: readonly unknown[] | undefined;
  loading: boolean;
  retryTimer: ReturnType<typeof setTimeout> | null;
}

function createPlanningLookup<T>(
  repository: { findById(id: string): Promise<T | null> },
  onResolved: () => void
) {
  let lookup: PlanningLookup<T> | null = null;

  function clear(): void {
    if (lookup && lookup.retryTimer !== null) clearTimeout(lookup.retryTimer);
    lookup = null;
  }

  function load(entry: PlanningLookup<T>): void {
    void repository.findById(entry.id).then(
      (record) => {
        if (lookup !== entry) return;
        entry.record = record;
        onResolved();
      },
      (error) => {
        if (lookup !== entry) return;
        console.warn('Taskbar widget planning lookup failed:', error);
        entry.retryTimer = setTimeout(() => {
          entry.retryTimer = null;
          load(entry);
        }, PLANNING_RETRY_DELAY_MS);
      }
    );
  }

  return {
    clear,
    resolve(
      sessionId: string | undefined,
      id: string | undefined,
      visible: T | undefined,
      list: readonly unknown[] | undefined,
      loading: boolean
    ): T | null {
      if (!sessionId || !id || visible) {
        clear();
        return visible ?? null;
      }

      const current = lookup?.sessionId === sessionId && lookup.id === id ? lookup : null;
      if (current) {
        // Planning refreshes can edit records that remain absent from the list.
        const refreshed = current.list !== list || (current.loading && !loading);
        if (current.retryTimer !== null || !refreshed) {
          current.list = list;
          current.loading = loading;
          return current.record;
        }
      }

      // Keep the current label during refresh and cache pending and missing results.
      clear();
      lookup = { sessionId, id, list, loading, record: current?.record ?? null, retryTimer: null };
      load(lookup);
      return lookup.record;
    },
  };
}

/**
 * The single view-independent publisher. It projects session, planning and
 * preference state into one payload and keeps at most one native invoke in
 * flight. Bursts and retries publish the latest snapshot so the native widget
 * can recover even when the stores have stopped emitting updates.
 */
export function createTaskbarWidgetPublisher(
  sources: TaskbarWidgetPublisherSources
): TaskbarWidgetPublisher {
  const { sessionStore, goalStore, milestoneStore, preferencesStore, adapter } = sources;
  const goalLookup = createPlanningLookup(sources.goalRepository, schedule);
  const milestoneLookup = createPlanningLookup(sources.milestoneRepository, schedule);
  const unsubscribers: Array<() => void> = [];
  let inFlight = false;
  let desired: TaskbarWidgetPayload | null = null;
  let publishedKey: string | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelayMs = INITIAL_RETRY_DELAY_MS;

  function computePayload(): TaskbarWidgetPayload {
    const session = sessionStore.getSnapshot();
    const sessionId = session.activeSession?.id;
    const goalId = session.activeSession?.goalId;
    const goals = goalId ? get(goalStore) : undefined;
    const visibleGoal = goals?.goalsWithProgress.find((item) => item.goal.id === goalId)?.goal;
    const goal = goalLookup.resolve(
      sessionId,
      goalId,
      visibleGoal,
      goals?.goalsWithProgress,
      goals?.loading ?? false
    );
    const milestoneId = goal?.milestoneId;
    const milestones = milestoneId ? get(milestoneStore) : undefined;
    const visibleMilestone = milestones?.milestonesWithProgress.find(
      (item) => item.milestone.id === milestoneId
    )?.milestone;
    const milestone = milestoneLookup.resolve(
      sessionId,
      milestoneId,
      visibleMilestone,
      milestones?.milestonesWithProgress,
      milestones?.loading ?? false
    );
    const preferences = preferencesStore.getSnapshot();

    return projectTaskbarWidget({
      session: session.activeSession,
      isPaused: session.isPaused,
      focusRemainingSec: session.focusRemainingSec,
      currentPauseElapsedSec: session.currentPauseElapsedSec,
      goal,
      milestone,
      runningColor: preferences.runningColor,
      idleColor: preferences.idleColor,
    });
  }

  function schedule(): void {
    desired = computePayload();
    void publishLatest();
  }

  async function publishLatest(): Promise<void> {
    if (inFlight || retryTimer !== null || !desired) return;
    const payload = desired;
    const key = JSON.stringify(payload);
    if (key === publishedKey) return;

    inFlight = true;
    try {
      await adapter.update(payload);
      publishedKey = key;
      retryDelayMs = INITIAL_RETRY_DELAY_MS;
    } catch (error) {
      publishedKey = null;
      if (desired) {
        if (retryDelayMs === INITIAL_RETRY_DELAY_MS) {
          console.warn('Taskbar widget update failed:', error);
        }
        retryTimer = setTimeout(() => {
          retryTimer = null;
          void publishLatest();
        }, retryDelayMs);
        retryDelayMs = Math.min(retryDelayMs * 2, MAX_RETRY_DELAY_MS);
      }
    } finally {
      inFlight = false;
      void publishLatest();
    }
  }

  return {
    start: () => {
      if (unsubscribers.length) return;
      unsubscribers.push(
        sessionStore.subscribe(schedule),
        goalStore.subscribe(schedule),
        milestoneStore.subscribe(schedule),
        preferencesStore.subscribe(schedule)
      );
      schedule();
    },
    stop: () => {
      while (unsubscribers.length) unsubscribers.pop()?.();
      goalLookup.clear();
      milestoneLookup.clear();
      desired = null;
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
      retryDelayMs = INITIAL_RETRY_DELAY_MS;
    },
    publishNow: schedule,
  };
}
