// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { IGoalRepository } from '../../src/domain/goal-repository';
import { getLocalDateString } from '../../src/domain/date-utils';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { SqliteGoalRepository, type GoalDatabase } from '../../src/infra/sqlite-goal-repository';

const FIXED_NOW = new Date(2026, 10, 30, 12, 0, 0);
const TODAY = getLocalDateString(FIXED_NOW);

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
    repo: new InMemoryGoalRepository(new InMemorySessionRepository(), () => FIXED_NOW),
    close: () => {},
  })],
  ['sqlite real', () => {
    const { adapter, close } = openSqliteAdapter();
    return {
      repo: new SqliteGoalRepository(new InMemorySessionRepository(), () => FIXED_NOW, adapter),
      close,
    };
  }],
];

describe.each(factories)('Goal metadata contract (%s)', (_name, createHarness) => {
  let harness: GoalHarness;

  beforeEach(async () => {
    harness = createHarness();
    await harness.repo.init();
  });

  afterEach(() => {
    harness.close();
  });

  it('assigns the local operation day to a new DAILY goal without a date', async () => {
    const goal = await harness.repo.createGoal({
      id: 'contract_daily_today',
      title: 'Meta diária sem data explícita',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
    });

    expect(goal.date).toBe(TODAY);
    expect(goal.cycleId).toBeUndefined();
    expect(goal.createdAt).toBe(FIXED_NOW.toISOString());
    expect((await harness.repo.findById(goal.id))?.date).toBe(TODAY);
  });

  it('rejects an impossible explicit DAILY date before writing', async () => {
    await expect(harness.repo.createGoal({
      id: 'contract_invalid_create',
      title: 'Data impossível',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-02-30',
    })).rejects.toThrow(/data/i);

    expect(await harness.repo.findById('contract_invalid_create')).toBeNull();
  });

  it('keeps id, creation instant and the original date across an ordinary edit', async () => {
    const goal = await harness.repo.createGoal({
      id: 'contract_ordinary_edit',
      title: 'Diária histórica',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });

    const updated = await harness.repo.updateGoal(goal.id, { title: 'Diária renomeada' });

    expect(updated.id).toBe(goal.id);
    expect(updated.createdAt).toBe(goal.createdAt);
    expect(updated.date).toBe('2026-10-21');
    expect((await harness.repo.findById(goal.id))?.date).toBe('2026-10-21');
  });

  it('preserves an existing cycle identifier on ordinary edits and removes it with null', async () => {
    const goal = await harness.repo.createGoal({
      id: 'contract_cycle_edit',
      title: 'Ciclo existente',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: 'cycle_08',
    });
    expect(goal.cycleId).toBe('cycle_08');

    const renamed = await harness.repo.updateGoal(goal.id, { title: 'Ciclo preservado' });
    expect(renamed.cycleId).toBe('cycle_08');

    const replaced = await harness.repo.updateGoal(goal.id, { cycleId: 'cycle_09' });
    expect(replaced.cycleId).toBe('cycle_09');

    const removed = await harness.repo.updateGoal(goal.id, { cycleId: null });
    expect(removed.cycleId).toBeUndefined();
    expect((await harness.repo.findById(goal.id))?.cycleId).toBeUndefined();
  });

  it('clears fields that no longer apply on every horizon conversion', async () => {
    const fixed = await harness.repo.createGoal({
      id: 'contract_fixed_conversion',
      title: 'Fixa para conversões',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
      cycleId: 'cycle_08',
    });
    expect(fixed.date).toBeUndefined();
    expect(fixed.cycleId).toBeUndefined();

    const asDaily = await harness.repo.updateGoal(fixed.id, { type: 'DAILY' });
    expect(asDaily.date).toBe(TODAY);
    expect(asDaily.cycleId).toBeUndefined();

    const asCycle = await harness.repo.updateGoal(fixed.id, { type: 'CYCLE' });
    expect(asCycle.date).toBeUndefined();
    expect(asCycle.cycleId).toBeUndefined();

    const asFixed = await harness.repo.updateGoal(fixed.id, { type: 'FIXED_DAILY' });
    expect(asFixed.date).toBeUndefined();
    expect(asFixed.cycleId).toBeUndefined();

    const cycle = await harness.repo.createGoal({
      id: 'contract_cycle_conversion',
      title: 'Ciclo para conversões',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: 'cycle_08',
      date: '2026-10-21',
    });
    expect(cycle.date).toBeUndefined();
    expect(cycle.cycleId).toBe('cycle_08');

    const cycleToDaily = await harness.repo.updateGoal(cycle.id, { type: 'DAILY' });
    expect(cycleToDaily.date).toBe(TODAY);
    expect(cycleToDaily.cycleId).toBeUndefined();

    const cycleAgain = await harness.repo.updateGoal(cycle.id, { type: 'CYCLE' });
    expect(cycleAgain.date).toBeUndefined();
    expect(cycleAgain.cycleId).toBeUndefined();
  });

  it('accepts a valid explicit DAILY date and rejects an invalid one without writing', async () => {
    const goal = await harness.repo.createGoal({
      id: 'contract_daily_date_edit',
      title: 'Diária com data explícita',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });

    const moved = await harness.repo.updateGoal(goal.id, { date: '2026-10-22' });
    expect(moved.date).toBe('2026-10-22');

    await expect(harness.repo.updateGoal(goal.id, { date: '2026-12-32' }))
      .rejects.toThrow(/data/i);

    const persisted = await harness.repo.findById(goal.id);
    expect(persisted?.date).toBe('2026-10-22');
    expect(persisted?.title).toBe('Diária com data explícita');
  });

  it('rejects an explicit null DAILY date on create, edit and conversion before writing', async () => {
    await expect(harness.repo.createGoal({
      id: 'contract_null_create',
      title: 'Anular criação',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: null as unknown as string,
    })).rejects.toThrow(/data/i);
    expect(await harness.repo.findById('contract_null_create')).toBeNull();

    const daily = await harness.repo.createGoal({
      id: 'contract_null_edit',
      title: 'Diária com data',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });

    await expect(harness.repo.updateGoal(daily.id, { date: null })).rejects.toThrow(/data/i);
    const afterEdit = await harness.repo.findById(daily.id);
    expect(afterEdit?.date).toBe('2026-10-21');
    expect(afterEdit?.title).toBe('Diária com data');

    const fixed = await harness.repo.createGoal({
      id: 'contract_null_convert',
      title: 'Fixa para anular',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
    });

    await expect(harness.repo.updateGoal(fixed.id, { type: 'DAILY', date: null })).rejects.toThrow(/data/i);
    const afterConvert = await harness.repo.findById(fixed.id);
    expect(afterConvert?.type).toBe('FIXED_DAILY');
    expect(afterConvert?.date).toBeUndefined();
  });

  it('lists DAILY goals only on their exact valid date while recurring horizons stay visible', async () => {
    const daily = await harness.repo.createGoal({
      id: 'contract_daily_visibility',
      title: 'Diária de hoje',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
    });
    const fixed = await harness.repo.createGoal({
      id: 'contract_fixed_visibility',
      title: 'Fixa visível',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
    });
    const cycle = await harness.repo.createGoal({
      id: 'contract_cycle_visibility',
      title: 'Ciclo visível',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
    });

    const todayIds = (await harness.repo.findGoalsWithProgressForDate(TODAY)).map(item => item.goal.id);
    expect(todayIds).toContain(daily.id);
    expect(todayIds).toContain(fixed.id);
    expect(todayIds).toContain(cycle.id);

    const otherDayIds = (await harness.repo.findGoalsWithProgressForDate('2026-12-01')).map(item => item.goal.id);
    expect(otherDayIds).not.toContain(daily.id);
    expect(otherDayIds).toContain(fixed.id);
    expect(otherDayIds).toContain(cycle.id);

    const invalidDayIds = (await harness.repo.findGoalsWithProgressForDate('2026-02-30')).map(item => item.goal.id);
    expect(invalidDayIds).not.toContain(daily.id);
  });

  it('preserves a supplied opaque cycle identifier byte-for-byte through create and update', async () => {
    const supplied = '  cycle 08 opaco  ';
    const goal = await harness.repo.createGoal({
      id: 'contract_opaque_cycle_supplied',
      title: 'Ciclo opaco criado',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: supplied,
    });
    expect(goal.cycleId).toBe(supplied);
    expect(goal.cycleId).toHaveLength(supplied.length);
    expect((await harness.repo.findById(goal.id))?.cycleId).toBe(supplied);

    const replacement = ' cycle 09 ';
    const updated = await harness.repo.updateGoal(goal.id, { cycleId: replacement });
    expect(updated.cycleId).toBe(replacement);
    expect(updated.cycleId).toHaveLength(replacement.length);
    expect((await harness.repo.findById(goal.id))?.cycleId).toBe(replacement);

    const blank = await harness.repo.createGoal({
      id: 'contract_blank_cycle',
      title: 'Ciclo em branco',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: '   ',
    });
    expect(blank.cycleId).toBeUndefined();
    expect((await harness.repo.findById(blank.id))?.cycleId).toBeUndefined();
  });
});
