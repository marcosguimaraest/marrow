// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { IGoalRepository } from '../../src/domain/goal-repository';
import { calculateGoalRemainingMin } from '../../src/domain/goal';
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
const CYCLE_TARGET_SEC = 2400;

interface GoalHarness {
  repo: IGoalRepository;
  sessions: InMemorySessionRepository;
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
  ['in-memory', () => {
    const sessions = new InMemorySessionRepository();
    return {
      sessions,
      repo: new InMemoryGoalRepository(sessions, () => TODAY),
      close: () => {},
    };
  }],
  ['sqlite real', () => {
    const { adapter, close } = openSqliteAdapter();
    const sessions = new InMemorySessionRepository();
    return {
      sessions,
      repo: new SqliteGoalRepository(sessions, () => TODAY, adapter),
      close,
    };
  }],
];

function session(id: string, goalId: string | undefined, date: string, focusSec: number): Session {
  const startedAt = `${date}T12:00:00.000Z`;
  return {
    id,
    mission: `Sessão ${id}`,
    territory: 'TRABALHO_PROFUNDO',
    plannedDurationSec: focusSec,
    actualFocusSec: focusSec,
    pauseDurationSec: 0,
    shieldEnabled: true,
    status: 'COMPLETED',
    startedAt,
    completedAt: startedAt,
    date,
    goalId,
  };
}

describe.each(factories)('CYCLE goal progress across days (%s)', (_name, createHarness) => {
  let harness: GoalHarness;

  beforeEach(async () => {
    harness = createHarness();
    await harness.repo.init();
  });

  afterEach(() => {
    harness.close();
  });

  it('accumulates 600s yesterday and 480s today without duplicating today, showing 45% and 22 minutes left', async () => {
    const goal = await harness.repo.createGoal({
      id: 'cycle_goal',
      title: 'Ciclo de escrita',
      categoryId: 'cat_writing',
      type: 'CYCLE',
      targetDurationSec: CYCLE_TARGET_SEC,
    });
    await harness.sessions.save(session('cycle_yesterday', goal.id, YESTERDAY_DATE, 600));
    await harness.sessions.save(session('cycle_today', goal.id, TODAY_DATE, 480));

    const item = (await harness.repo.findGoalsWithProgressForDate(TODAY_DATE))
      .find(entry => entry.goal.id === goal.id)!;

    expect(item.progress.accumulatedSec).toBe(1080);
    expect(item.progress.formattedAccumulated).toBe('18m');
    expect(item.progress.percentage).toBe(45);
    expect(item.progress.formattedProgress).toBe('18m / 40m');
    expect(calculateGoalRemainingMin(item.goal.targetDurationSec, item.progress.accumulatedSec)).toBe(22);
  });

  it('keeps multiple cycles independent and excludes sessions without a goal link', async () => {
    const first = await harness.repo.createGoal({
      id: 'cycle_first', title: 'Primeiro ciclo', categoryId: 'cat_dev',
      type: 'CYCLE', targetDurationSec: CYCLE_TARGET_SEC,
    });
    const second = await harness.repo.createGoal({
      id: 'cycle_second', title: 'Segundo ciclo', categoryId: 'cat_dev',
      type: 'CYCLE', targetDurationSec: 3600,
    });
    await harness.sessions.save(session('first_yesterday', first.id, YESTERDAY_DATE, 600));
    await harness.sessions.save(session('first_today', first.id, TODAY_DATE, 480));
    await harness.sessions.save(session('second_today', second.id, TODAY_DATE, 300));
    await harness.sessions.save(session('unlinked_today', undefined, TODAY_DATE, 900));

    const items = await harness.repo.findGoalsWithProgressForDate(TODAY_DATE);
    const firstItem = items.find(entry => entry.goal.id === first.id)!;
    const secondItem = items.find(entry => entry.goal.id === second.id)!;

    expect(firstItem.progress.accumulatedSec).toBe(1080);
    expect(firstItem.progress.percentage).toBe(45);
    expect(secondItem.progress.accumulatedSec).toBe(300);
    expect(secondItem.progress.percentage).toBe(8);
    expect(items).toHaveLength((await harness.repo.findAll()).filter(goal =>
      goal.isActive !== false && goal.status !== 'ARCHIVED' && goal.status !== 'ABANDONED'
    ).length);
  });

  it('keeps the same cycle balance after unlinking its milestone, including a standalone cycle', async () => {
    const sessions = harness.sessions;
    const goals = harness.repo;
    const milestones = new InMemoryMilestoneRepository(goals, sessions);
    await milestones.init();
    const milestone = await milestones.create({ id: 'ms_cycle', title: 'Marco do ciclo' });
    const goal = await goals.createGoal({
      id: 'standalone_cycle', title: 'Ciclo avulso', categoryId: 'cat_writing',
      type: 'CYCLE', targetDurationSec: CYCLE_TARGET_SEC, milestoneId: milestone.id,
    });
    await sessions.save(session('standalone_yesterday', goal.id, YESTERDAY_DATE, 600));
    await sessions.save(session('standalone_today', goal.id, TODAY_DATE, 480));

    const before = (await milestones.findMilestonesWithProgress(TODAY_DATE))
      .find(entry => entry.milestone.id === milestone.id)!;
    expect(before.linkedGoals[0]?.progress.accumulatedSec).toBe(1080);
    expect(before.progress.accumulatedSec).toBe(1080);

    await goals.updateGoal(goal.id, { milestoneId: null });

    const after = (await goals.findGoalsWithProgressForDate(TODAY_DATE))
      .find(entry => entry.goal.id === goal.id)!;
    expect(after.goal.milestoneId).toBeUndefined();
    expect(after.progress.accumulatedSec).toBe(1080);
    expect(after.progress.percentage).toBe(45);

    const milestoneAfter = (await milestones.findMilestonesWithProgress(TODAY_DATE))
      .find(entry => entry.milestone.id === milestone.id)!;
    expect(milestoneAfter.linkedGoals).toHaveLength(0);
    expect(milestoneAfter.progress.accumulatedSec).toBe(0);
  });
});
