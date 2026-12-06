import { afterEach, describe, expect, it, vi } from 'vitest';
import { get, writable } from 'svelte/store';
import { createGoalStore, type GoalStoreState } from '../../src/stores/goal-store';
import { createMilestoneStore, type MilestoneStoreState } from '../../src/stores/milestone-store';
import { createSessionStore, type SessionStoreState } from '../../src/stores/session-store';
import { createTaskbarWidgetPublisher } from '../../src/stores/taskbar-widget-publisher';
import { SessionService } from '../../src/services/session-service';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { InMemoryTaskbarWidgetAdapter } from '../../src/infra/tauri-taskbar-widget-adapter';
import type { Goal, GoalProgress, GoalWithProgress } from '../../src/domain/goal';
import type { Milestone, MilestoneWithProgress } from '../../src/domain/milestone';
import type { Session } from '../../src/domain/session';
import type { TaskbarWidgetPayload } from '../../src/domain/taskbar-widget';

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const session: Session = {
  id: 's1',
  mission: 'Ler o capítulo',
  territory: 'ESTUDO_LEITURA',
  plannedDurationSec: 1800,
  actualFocusSec: 0,
  pauseDurationSec: 0,
  shieldEnabled: true,
  status: 'RUNNING',
  startedAt: '2026-12-06T14:00:00.000Z',
  date: '2026-12-06',
  goalId: 'g1',
};

const goalProgress: GoalProgress = {
  goalId: 'g1',
  accumulatedSec: 0,
  targetDurationSec: 3600,
  percentage: 0,
  isCompleted: false,
  statusText: 'NÃO INICIADA',
  formattedAccumulated: '0m',
  formattedTarget: '1h',
  formattedProgress: '1h',
};

const goalItem: GoalWithProgress = {
  goal: {
    id: 'g1',
    title: 'Revisar capítulo',
    categoryId: 'c1',
    type: 'CYCLE',
    targetDurationSec: 3600,
    milestoneId: 'm1',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  progress: goalProgress,
};

const milestoneItem: MilestoneWithProgress = {
  milestone: {
    id: 'm1',
    title: 'Entregar manuscrito',
    status: 'ACTIVE',
    isActive: true,
    createdAt: '2026-12-01T09:00:00.000Z',
  },
  progress: {
    milestoneId: 'm1',
    accumulatedSec: 0,
    formattedAccumulated: '0m',
    totalGoalsCount: 1,
    completedGoalsCount: 0,
    percentage: 0,
    status: 'ACTIVE',
  },
  linkedGoals: [goalItem],
};

function sessionState(overrides: Partial<SessionStoreState> = {}): SessionStoreState {
  return {
    activeSession: null,
    focusRemainingSec: 0,
    isPaused: false,
    isCompleted: false,
    pauseElapsedSec: 0,
    currentPauseElapsedSec: 0,
    pauseRemainingSec: 0,
    pauseMode: 'defined',
    ...overrides,
  };
}

function goalState(goalsWithProgress: GoalWithProgress[] = []): GoalStoreState {
  return { goalsWithProgress, activeFilter: 'ALL', selectedGoalId: null, loading: false };
}

function milestoneState(milestonesWithProgress: MilestoneWithProgress[] = []): MilestoneStoreState {
  return { milestonesWithProgress, activeFilter: 'ACTIVE', selectedMilestoneId: null, loading: false };
}

function snapshotStore<T>(initial: T) {
  const store = writable(initial);
  return { subscribe: store.subscribe, getSnapshot: () => get(store), set: store.set };
}

function sources(sessionInitial: SessionStoreState, goals = goalState(), milestones = milestoneState()) {
  const sessionStore = snapshotStore(sessionInitial);
  const goalStore = writable(goals);
  const milestoneStore = writable(milestones);
  const preferencesStore = snapshotStore({ runningColor: '#13542e', idleColor: '#c04b12' });
  const goalRepository = { findById: vi.fn<(id: string) => Promise<Goal | null>>().mockResolvedValue(null) };
  const milestoneRepository = {
    findById: vi.fn<(id: string) => Promise<Milestone | null>>().mockResolvedValue(null),
  };
  return { sessionStore, goalStore, milestoneStore, preferencesStore, goalRepository, milestoneRepository };
}

class ControllableAdapter {
  public readonly updates: TaskbarWidgetPayload[] = [];
  private readonly resolvers: Array<() => void> = [];

  update(payload: TaskbarWidgetPayload): Promise<void> {
    this.updates.push(payload);
    return new Promise<void>((resolve) => this.resolvers.push(resolve));
  }

  resolveNext(): void {
    this.resolvers.shift()?.();
  }
}

describe('taskbar widget publisher', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('publishes the idle payload on start with the stored colors', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(sessionState());
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    await flush();

    expect(adapter.lastPayload).toEqual({
      state: 'idle',
      title: null,
      milestone: null,
      seconds: 0,
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
    publisher.stop();
  });

  it('resolves the goal and milestone and publishes live remaining time', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(
      sessionState({ activeSession: session, focusRemainingSec: 1122 }),
      goalState([goalItem]),
      milestoneState([milestoneItem])
    );
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    await flush();

    expect(adapter.lastPayload).toMatchObject({
      state: 'running',
      title: 'Revisar capítulo',
      milestone: 'Entregar manuscrito',
      seconds: 1122,
    });
    expect(deps.goalRepository.findById).not.toHaveBeenCalled();
    expect(deps.milestoneRepository.findById).not.toHaveBeenCalled();
    publisher.stop();
  });

  it('looks up deactivated links once per active session and prefers visible planning records', async () => {
    vi.useFakeTimers();
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const repository = new InMemorySessionRepository();
    await repository.save({ ...session, status: 'INTERRUPTED', actualFocusSec: 1500 });
    const sessionStore = createSessionStore(new SessionService({
      repository,
      audioService: { playHonk: vi.fn(), playPauseAlert: vi.fn(), playTimerComplete: vi.fn() },
      notificationService: { notify: vi.fn().mockResolvedValue(undefined) },
      getCurrentDate: () => session.date,
    }));
    const deps = sources(sessionState());
    deps.goalRepository.findById.mockResolvedValue({ ...goalItem.goal, isActive: false });
    deps.milestoneRepository.findById.mockResolvedValue({ ...milestoneItem.milestone, isActive: false });
    const publisher = createTaskbarWidgetPublisher({ ...deps, sessionStore, adapter });

    publisher.start();
    await sessionStore.resumeInterruptedSession(session.id);
    await vi.advanceTimersByTimeAsync(0);
    expect(adapter.lastPayload).toMatchObject({
      title: 'Revisar capítulo', milestone: 'Entregar manuscrito', seconds: 300,
    });

    await vi.advanceTimersByTimeAsync(1000);
    expect(adapter.lastPayload).toMatchObject({ title: 'Revisar capítulo', seconds: 299 });
    expect(deps.goalRepository.findById.mock.calls).toEqual([['g1']]);
    expect(deps.milestoneRepository.findById.mock.calls).toEqual([['m1']]);

    deps.goalStore.set(goalState([{ ...goalItem, goal: { ...goalItem.goal, title: 'Meta editada' } }]));
    deps.milestoneStore.set(milestoneState([
      { ...milestoneItem, milestone: { ...milestoneItem.milestone, title: 'Marco editado' } },
    ]));
    await vi.advanceTimersByTimeAsync(0);
    expect(adapter.lastPayload).toMatchObject({ title: 'Meta editada', milestone: 'Marco editado' });
    publisher.stop();
  });

  it('ignores a previous session lookup that resolves after a new session with the same link', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(sessionState({ activeSession: session, focusRemainingSec: 300 }));
    let resolvePrevious!: (goal: Goal) => void;
    deps.goalRepository.findById
      .mockReturnValueOnce(new Promise<Goal>((resolve) => { resolvePrevious = resolve; }))
      .mockResolvedValueOnce({ ...goalItem.goal, title: 'Meta atual' });
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    deps.sessionStore.set(sessionState({ activeSession: { ...session, id: 's2' }, focusRemainingSec: 180 }));
    await flush();
    expect(adapter.lastPayload).toMatchObject({ title: 'Meta atual', seconds: 180 });

    resolvePrevious({ ...goalItem.goal, title: 'Meta antiga' });
    await flush();
    expect(adapter.updates).not.toContainEqual(expect.objectContaining({ title: 'Meta antiga' }));
    expect(adapter.lastPayload).toMatchObject({ title: 'Meta atual', seconds: 180 });
    publisher.stop();
  });

  it('refreshes an archived goal and a deactivated milestone after planning edits', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(sessionState({ activeSession: session, focusRemainingSec: 300 }));
    const sessionRepository = new InMemorySessionRepository();
    const goalRepository = new InMemoryGoalRepository(sessionRepository);
    const milestoneRepository = new InMemoryMilestoneRepository(goalRepository, sessionRepository);
    const milestone = await milestoneRepository.create({ title: milestoneItem.milestone.title });
    await milestoneRepository.deactivate(milestone.id);
    await goalRepository.createGoal({ ...goalItem.goal, milestoneId: milestone.id });
    await goalRepository.updateStatus(goalItem.goal.id, 'ARCHIVED');

    const goalStore = createGoalStore(goalRepository, () => session.date);
    const milestoneStore = createMilestoneStore(milestoneRepository, () => session.date);
    await goalStore.refresh();
    await milestoneStore.refresh();
    const findGoal = vi.spyOn(goalRepository, 'findById');
    const findMilestone = vi.spyOn(milestoneRepository, 'findById');
    const publisher = createTaskbarWidgetPublisher({
      ...deps, goalRepository, milestoneRepository, goalStore, milestoneStore, adapter,
    });

    publisher.start();
    await flush();
    expect(adapter.lastPayload).toMatchObject({ title: 'Revisar capítulo', milestone: 'Entregar manuscrito' });
    goalStore.setFilter('CYCLE');
    milestoneStore.setFilter('ALL');
    expect(findGoal).toHaveBeenCalledTimes(1);
    expect(findMilestone).toHaveBeenCalledTimes(1);

    await milestoneStore.updateMilestone(milestone.id, { title: 'Marco renomeado' });
    await flush();
    expect(adapter.lastPayload).toMatchObject({ title: 'Revisar capítulo', milestone: 'Marco renomeado' });
    expect(findGoal).toHaveBeenCalledTimes(1);
    expect(findMilestone).toHaveBeenCalledTimes(2);

    await goalStore.updateGoal(goalItem.goal.id, { title: 'Meta renomeada', milestoneId: null });
    await flush();
    expect(get(goalStore).goalsWithProgress.some(({ goal }) => goal.id === goalItem.goal.id)).toBe(false);
    expect(adapter.lastPayload).toMatchObject({ title: 'Meta renomeada', milestone: null });
    expect(findGoal).toHaveBeenCalledTimes(2);
    publisher.stop();
  });

  it('retries rejected planning lookups in the same session at a bounded rate', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(sessionState({ activeSession: session, focusRemainingSec: 300 }));
    deps.goalRepository.findById
      .mockRejectedValueOnce(new Error('planning repository unavailable'))
      .mockRejectedValueOnce(new Error('planning repository unavailable'))
      .mockResolvedValue({ ...goalItem.goal, status: 'ARCHIVED' });
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(adapter.lastPayload).toMatchObject({ title: session.mission });

    deps.goalStore.set(goalState());
    deps.sessionStore.set(sessionState({ activeSession: session, focusRemainingSec: 299 }));
    await vi.advanceTimersByTimeAsync(1);
    expect(deps.goalRepository.findById).toHaveBeenCalledTimes(1);

    await vi.advanceTimersToNextTimerAsync();
    expect(deps.goalRepository.findById).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(deps.goalRepository.findById).toHaveBeenCalledTimes(2);

    await vi.advanceTimersToNextTimerAsync();
    expect(deps.goalRepository.findById).toHaveBeenCalledTimes(3);
    expect(adapter.lastPayload).toMatchObject({ title: 'Revisar capítulo', seconds: 299 });
    expect(vi.getTimerCount()).toBe(0);
    publisher.stop();
  });

  it('falls back to the mission and omits a missing milestone for a recovered block', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const withoutMilestone: GoalWithProgress = {
      goal: { ...goalItem.goal, milestoneId: undefined },
      progress: goalProgress,
    };
    const deps = sources(
      sessionState({ activeSession: { ...session, status: 'RUNNING' }, focusRemainingSec: 300 }),
      goalState([withoutMilestone]),
      milestoneState([])
    );
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    await flush();

    expect(adapter.lastPayload).toMatchObject({
      state: 'running',
      title: 'Revisar capítulo',
      milestone: null,
    });

    deps.goalStore.set(goalState([]));
    await flush();
    expect(adapter.lastPayload).toMatchObject({ title: 'Ler o capítulo', milestone: null });
    deps.sessionStore.set(sessionState({ activeSession: session, focusRemainingSec: 299 }));
    expect(deps.goalRepository.findById.mock.calls).toEqual([['g1']]);
    publisher.stop();
  });

  it('publishes the current pause elapsed and restarts it on a second pause', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(
      sessionState({ activeSession: session, isPaused: true, currentPauseElapsedSec: 90 })
    );
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    await flush();
    expect(adapter.lastPayload).toMatchObject({ state: 'paused', seconds: 90 });

    deps.sessionStore.set(
      sessionState({ activeSession: session, isPaused: true, currentPauseElapsedSec: 4 })
    );
    await flush();
    expect(adapter.lastPayload).toMatchObject({ state: 'paused', seconds: 4 });
    publisher.stop();
  });

  it('keeps one invoke in flight and coalesces to the latest snapshot in order', async () => {
    const adapter = new ControllableAdapter();
    const deps = sources(sessionState());
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    expect(adapter.updates).toHaveLength(1);
    expect(adapter.updates[0].state).toBe('idle');

    deps.sessionStore.set(sessionState({ activeSession: session, focusRemainingSec: 100 }));
    deps.sessionStore.set(
      sessionState({ activeSession: session, isPaused: true, currentPauseElapsedSec: 7 })
    );
    // The first invoke is still in flight, so nothing new was sent yet.
    expect(adapter.updates).toHaveLength(1);

    adapter.resolveNext();
    await flush();

    expect(adapter.updates).toHaveLength(2);
    expect(adapter.updates[1]).toMatchObject({ state: 'paused', seconds: 7 });
    publisher.stop();
  });

  it('retries the final idle snapshot without another store event', async () => {
    vi.useFakeTimers();
    const update = vi.fn<(payload: TaskbarWidgetPayload) => Promise<void>>().mockResolvedValue(undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const deps = sources(sessionState({ activeSession: session, focusRemainingSec: 500 }));
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter: { update } });

    publisher.start();
    await vi.advanceTimersByTimeAsync(0);
    update.mockRejectedValueOnce(new Error('native unavailable'));
    deps.sessionStore.set(sessionState());
    await vi.advanceTimersByTimeAsync(0);
    expect(update).toHaveBeenCalledTimes(2);

    await vi.advanceTimersToNextTimerAsync();
    expect(update.mock.calls.map(([payload]) => payload.state)).toEqual(['running', 'idle', 'idle']);
    publisher.stop();
  });

  it('backs off after repeated failures and retries only the latest snapshot', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const update = vi.fn<(payload: TaskbarWidgetPayload) => Promise<void>>()
      .mockRejectedValue(new Error('native unavailable'));
    const deps = sources(sessionState());
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter: { update } });

    publisher.start();
    await vi.advanceTimersByTimeAsync(0);
    const delays: number[] = [];
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const previousAttempt = Date.now();
      await vi.advanceTimersToNextTimerAsync();
      delays.push(Date.now() - previousAttempt);
    }
    expect(delays[0]).toBeGreaterThan(0);
    expect(delays[1]).toBeGreaterThan(delays[0]);
    expect(delays[7]).toBe(delays[6]);

    update.mockResolvedValue(undefined);
    deps.sessionStore.set(sessionState({ activeSession: session, focusRemainingSec: 500 }));
    deps.sessionStore.set(sessionState({ activeSession: session, focusRemainingSec: 499 }));
    expect(update).toHaveBeenCalledTimes(9);
    await vi.advanceTimersToNextTimerAsync();
    expect(update).toHaveBeenCalledTimes(10);
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'running', seconds: 499 }));
    publisher.stop();
  });

  it('preserves invoke ordering across restart and cancels pending retries on stop', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let rejectFirst!: (error: Error) => void;
    const update = vi.fn<(payload: TaskbarWidgetPayload) => Promise<void>>()
      .mockReturnValueOnce(new Promise<void>((_resolve, reject) => { rejectFirst = reject; }))
      .mockResolvedValue(undefined);
    const deps = sources(sessionState({ activeSession: session, focusRemainingSec: 500 }));
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter: { update } });

    publisher.start();
    publisher.stop();
    deps.sessionStore.set(sessionState());
    publisher.start();
    expect(update).toHaveBeenCalledTimes(1);

    rejectFirst(new Error('native unavailable'));
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    publisher.stop();
    expect(vi.getTimerCount()).toBe(0);

    publisher.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(update.mock.calls.map(([payload]) => payload.state)).toEqual(['running', 'idle']);
    publisher.stop();
  });

  it('publishes distinct title and milestone pairs that contain pipes', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(
      sessionState({ activeSession: session, focusRemainingSec: 300 }),
      goalState([{ ...goalItem, goal: { ...goalItem.goal, title: 'A|B' } }]),
      milestoneState([
        { ...milestoneItem, milestone: { ...milestoneItem.milestone, title: 'C' } },
        { ...milestoneItem, milestone: { ...milestoneItem.milestone, id: 'm2', title: 'B|C' } },
      ])
    );
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    expect(adapter.lastPayload).toMatchObject({ title: 'A|B', milestone: 'C' });
    deps.goalStore.set(goalState([
      { ...goalItem, goal: { ...goalItem.goal, title: 'A', milestoneId: 'm2' } },
    ]));
    await flush();

    expect(adapter.lastPayload).toMatchObject({ title: 'A', milestone: 'B|C' });
    publisher.stop();
  });

  it('stops publishing after stop', async () => {
    const adapter = new InMemoryTaskbarWidgetAdapter();
    const deps = sources(sessionState());
    const publisher = createTaskbarWidgetPublisher({ ...deps, adapter });

    publisher.start();
    await flush();
    const count = adapter.updates.length;

    publisher.stop();
    deps.sessionStore.set(sessionState({ activeSession: session, focusRemainingSec: 10 }));
    await flush();

    expect(adapter.updates).toHaveLength(count);
  });
});
