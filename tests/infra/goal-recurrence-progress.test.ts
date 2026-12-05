// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { IGoalRepository } from '../../src/domain/goal-repository';
import { calculateGoalProgress } from '../../src/domain/goal';
import { calculateMilestoneProgress, type Milestone } from '../../src/domain/milestone';
import { getLocalDateString } from '../../src/domain/date-utils';
import type { Session } from '../../src/domain/session';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { SqliteGoalRepository, type GoalDatabase } from '../../src/infra/sqlite-goal-repository';

const YESTERDAY = new Date(2026, 10, 29, 12, 0, 0);
const TODAY = new Date(2026, 10, 30, 12, 0, 0);
const TODAY_DATE = getLocalDateString(TODAY);
const YESTERDAY_DATE = getLocalDateString(YESTERDAY);

interface GoalHarness {
  repo: IGoalRepository;
  close(): void;
}

function openSqliteAdapter(): { adapter: GoalDatabase; close(): void } {
  const { DatabaseSync } = (globalThis as any).process.getBuiltinModule('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = OFF');
  const bind = (sql: string) => sql.replace(/\$(\d+)/g, '?');
  return {
    adapter: {
      execute: async (sql: string, params: unknown[] = []) => {
        db.prepare(bind(sql)).run(...(params as never[]));
      },
      select: async (sql: string, params: unknown[] = []) =>
        db.prepare(bind(sql)).all(...(params as never[])) as unknown[],
    },
    close: () => db.close(),
  };
}

const factories: Array<[string, () => GoalHarness]> = [
  ['in-memory', () => ({
    repo: new InMemoryGoalRepository(new InMemorySessionRepository(), () => TODAY),
    close: () => {},
  })],
  ['sqlite real', () => {
    const { adapter, close } = openSqliteAdapter();
    return {
      repo: new SqliteGoalRepository(new InMemorySessionRepository(), () => TODAY, adapter),
      close,
    };
  }],
];

function milestoneFixture(): Milestone {
  return {
    id: 'ms_recurrence',
    title: 'Marco da recorrência',
    status: 'ACTIVE',
    isActive: true,
    createdAt: YESTERDAY.toISOString(),
  };
}

function yesterdaySession(goalId: string): Session {
  return {
    id: `${goalId}_yesterday`,
    mission: 'Foco de ontem',
    territory: 'TRABALHO_PROFUNDO',
    plannedDurationSec: 600,
    actualFocusSec: 600,
    pauseDurationSec: 0,
    shieldEnabled: true,
    status: 'COMPLETED',
    startedAt: YESTERDAY.toISOString(),
    completedAt: YESTERDAY.toISOString(),
    date: YESTERDAY_DATE,
    goalId,
  };
}

describe.each(factories)('Recurrence completion refresh (%s)', (_name, createHarness) => {
  let harness: GoalHarness;

  beforeEach(async () => {
    harness = createHarness();
    await harness.repo.init();
  });

  afterEach(() => {
    harness.close();
  });

  it('shows a recurrence completed yesterday as pending today while keeping its historical effort', async () => {
    const sessions = (harness.repo as any).sessionRepo as InMemorySessionRepository;
    const goal = await harness.repo.createGoal({
      id: 'recurrence_goal',
      title: 'Hábito diário',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      milestoneId: 'ms_recurrence',
    });
    const session = yesterdaySession(goal.id);
    await sessions.save(session);
    await harness.repo.updateStatus(goal.id, 'COMPLETED', YESTERDAY.toISOString());

    const todayItem = (await harness.repo.findGoalsWithProgressForDate(TODAY_DATE))
      .find(item => item.goal.id === goal.id)!;
    expect(todayItem.goal.status).toBe('COMPLETED');
    expect(todayItem.progress.isCompleted).toBe(false);
    expect(todayItem.progress.statusText).toBe('NÃO INICIADA');

    const yesterdayItem = (await harness.repo.findGoalsWithProgressForDate(YESTERDAY_DATE))
      .find(item => item.goal.id === goal.id)!;
    expect(yesterdayItem.progress.isCompleted).toBe(true);

    const persisted = await harness.repo.findById(goal.id);
    const historicalProgress = calculateGoalProgress(persisted!, [session], TODAY_DATE);
    expect(historicalProgress.accumulatedSec).toBe(600);
    expect(historicalProgress.isCompleted).toBe(false);

    const milestoneProgress = calculateMilestoneProgress(milestoneFixture(), [
      { goal: persisted!, progress: historicalProgress },
    ]);
    expect(milestoneProgress.completedGoalsCount).toBe(0);
    expect(milestoneProgress.accumulatedSec).toBe(600);
  });

  it('evaluates a DAILY goal on its assigned date when the milestone is refreshed on a later day', async () => {
    const sessions = (harness.repo as any).sessionRepo as InMemorySessionRepository;
    const goal = await harness.repo.createGoal({
      id: 'historical_daily',
      title: 'Diária histórica',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 900,
      date: YESTERDAY_DATE,
      milestoneId: 'ms_recurrence',
    });
    const session = {
      ...yesterdaySession(goal.id),
      id: 'historical_yesterday',
      actualFocusSec: 180,
      plannedDurationSec: 180,
    };
    await sessions.save(session);
    await harness.repo.updateStatus(goal.id, 'COMPLETED', YESTERDAY.toISOString());

    const persisted = await harness.repo.findById(goal.id);
    expect(persisted).not.toBeNull();
    const progress = calculateGoalProgress(persisted!, [session], TODAY_DATE);
    expect(progress.isCompleted).toBe(true);

    const milestoneProgress = calculateMilestoneProgress(milestoneFixture(), [
      { goal: persisted!, progress },
    ]);
    expect(milestoneProgress.completedGoalsCount).toBe(1);
    expect(milestoneProgress.accumulatedSec).toBe(180);
  });
});

describe('Milestone repository next-day recurrence refresh', () => {
  it('keeps the completed counter pending and the effort visible for a recurrence completed yesterday', async () => {
    const sessions = new InMemorySessionRepository();
    const goals = new InMemoryGoalRepository(sessions, () => TODAY);
    const milestones = new InMemoryMilestoneRepository(goals, sessions);
    await goals.init();
    await milestones.init();
    const milestone = await milestones.create({ id: 'ms_refresh', title: 'Marco de refresh' });
    const goal = await goals.createGoal({
      id: 'refresh_fixed',
      title: 'Hábito do marco',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      milestoneId: milestone.id,
    });
    await sessions.save(yesterdaySession(goal.id));
    await goals.updateStatus(goal.id, 'COMPLETED', YESTERDAY.toISOString());

    const refreshed = (await milestones.findMilestonesWithProgress(TODAY_DATE))
      .find(item => item.milestone.id === milestone.id);
    expect(refreshed?.progress.completedGoalsCount).toBe(0);
    expect(refreshed?.progress.accumulatedSec).toBe(600);
    expect(refreshed?.linkedGoals[0]?.progress.isCompleted).toBe(false);
    expect(await goals.findById(goal.id)).toMatchObject({ status: 'COMPLETED' });
  });
});
