// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLocalDateString } from '../../src/domain/date-utils';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import {
  SqliteGoalRepository,
  migrateGoalsSchema,
  repairLegacyDailyGoalDates,
  seedDefaultGoals,
  type GoalDatabase,
} from '../../src/infra/sqlite-goal-repository';
import { CREATE_GOALS_TABLE_SQL } from '../../src/infra/sqlite-schema';

const FIXED_NOW = new Date(2026, 10, 30, 12, 0, 0);
const NEXT_DAY = new Date(2026, 11, 1, 12, 0, 0);
const TODAY = getLocalDateString(FIXED_NOW);
const VALID_LEGACY_DATE = '2026-10-21';
const INVALID_LEGACY_DATE = '2026-02-30';
const OTHER_CREATED_AT = '2026-10-05T15:00:00.000Z';
const OTHER_EXPECTED_DATE = getLocalDateString(new Date(OTHER_CREATED_AT));

interface AdapterHarness {
  adapter: GoalDatabase;
  db: any;
  close(): void;
}

function openAdapter(): AdapterHarness {
  const { DatabaseSync } = (globalThis as any).process.getBuiltinModule('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = OFF');
  const bind = (sql: string) => sql.replace(/\$(\d+)/g, '?');
  return {
    db: raw,
    adapter: {
      execute: async (sql: string, params: unknown[] = []) => {
        raw.prepare(bind(sql)).run(...(params as never[]));
      },
      select: async (sql: string, params: unknown[] = []) =>
        raw.prepare(bind(sql)).all(...(params as never[])) as unknown[],
    },
    close: () => raw.close(),
  };
}

const LEGACY_GOALS_DDL = `
CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category_id TEXT NOT NULL,
  type TEXT NOT NULL,
  target_duration_sec INTEGER NOT NULL,
  date TEXT,
  cycle_id TEXT,
  created_at TEXT NOT NULL
);
`;

function createLegacyDatabase(): AdapterHarness {
  const harness = openAdapter();
  harness.db.exec(LEGACY_GOALS_DDL);
  harness.db.exec(`
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      mission TEXT NOT NULL,
      date TEXT NOT NULL,
      goal_id TEXT
    );
  `);
  const insertGoal = harness.db.prepare(`INSERT INTO goals (
    id, title, description, category_id, type, target_duration_sec, date, cycle_id, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  insertGoal.run('legacy_missing', 'Meta diária sem data', null, 'cat_dev', 'DAILY', 1800, null, null, FIXED_NOW.toISOString());
  insertGoal.run('legacy_invalid', 'Meta diária com data inválida', null, 'cat_dev', 'DAILY', 1800, INVALID_LEGACY_DATE, null, OTHER_CREATED_AT);
  insertGoal.run('legacy_valid', 'Meta diária válida', null, 'cat_dev', 'DAILY', 1800, VALID_LEGACY_DATE, null, '2020-01-01T00:00:00.000Z');
  insertGoal.run('legacy_unrecoverable', 'Meta irrecuperável', null, 'cat_dev', 'DAILY', 1800, 'not-a-date', null, 'not-a-date');
  insertGoal.run('legacy_cycle', 'Meta de ciclo', null, 'cat_dev', 'CYCLE', 1800, null, 'cycle_08', FIXED_NOW.toISOString());
  insertGoal.run('legacy_fixed', 'Meta fixa', null, 'cat_dev', 'FIXED_DAILY', 1800, null, null, FIXED_NOW.toISOString());

  harness.db.prepare('INSERT INTO sessions (id, mission, date, goal_id) VALUES (?, ?, ?, ?)')
    .run('legacy_session', 'Histórico preservado', '2026-10-21', 'legacy_unrecoverable');

  return harness;
}

describe('SQLite legacy DAILY date reconciliation', () => {
  let harness: AdapterHarness;

  beforeEach(() => {
    harness = createLegacyDatabase();
  });

  afterEach(() => {
    harness?.close();
    vi.useRealTimers();
  });

  async function goalRow(id: string): Promise<any> {
    const rows = await harness.adapter.select('SELECT * FROM goals WHERE id = $1', [id]);
    expect(rows).toHaveLength(1);
    return rows[0];
  }

  it('migrates the schema and repairs absent or malformed DAILY dates once', async () => {
    await migrateGoalsSchema(harness.adapter);
    await repairLegacyDailyGoalDates(harness.adapter);

    const columns = new Set((await harness.adapter.select('PRAGMA table_info(goals)')).map((column: any) => column.name));
    expect(columns.has('is_active')).toBe(true);
    expect(columns.has('milestone_id')).toBe(true);
    expect(columns.has('status')).toBe(true);
    expect(columns.has('color_theme')).toBe(true);
    expect(columns.has('completed_at')).toBe(true);

    expect((await goalRow('legacy_missing')).date).toBe(TODAY);
    expect((await goalRow('legacy_invalid')).date).toBe(OTHER_EXPECTED_DATE);
    expect((await goalRow('legacy_valid')).date).toBe(VALID_LEGACY_DATE);
    expect((await goalRow('legacy_unrecoverable')).date).toBeNull();
    expect((await goalRow('legacy_unrecoverable')).title).toBe('Meta irrecuperável');
    expect((await goalRow('legacy_cycle')).date).toBeNull();
    expect((await goalRow('legacy_fixed')).date).toBeNull();

    expect(await goalRow('legacy_missing')).toMatchObject({ title: 'Meta diária sem data', created_at: FIXED_NOW.toISOString() });
    const sessions = await harness.adapter.select('SELECT * FROM sessions WHERE goal_id = $1', ['legacy_unrecoverable']);
    expect(sessions).toHaveLength(1);
  });

  it('preserves repaired dates when the database is opened again on another day', async () => {
    await migrateGoalsSchema(harness.adapter);
    await repairLegacyDailyGoalDates(harness.adapter);
    const before = await harness.adapter.select('SELECT id, date, created_at FROM goals ORDER BY id');

    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 2, 12, 0, 0));
    await migrateGoalsSchema(harness.adapter);
    await repairLegacyDailyGoalDates(harness.adapter);
    const after = await harness.adapter.select('SELECT id, date, created_at FROM goals ORDER BY id');

    expect(after).toEqual(before);
    expect((await goalRow('legacy_missing')).date).toBe(TODAY);
    expect((await goalRow('legacy_invalid')).date).toBe(OTHER_EXPECTED_DATE);
    expect((await goalRow('legacy_unrecoverable')).date).toBeNull();
  });

  it('keeps unrecoverable rows out of the day query and accepts an explicit correction', async () => {
    const repo = new SqliteGoalRepository(new InMemorySessionRepository(), () => FIXED_NOW, harness.adapter);
    await repo.init();

    const todayGoals = await repo.findGoalsWithProgressForDate(TODAY);
    expect(todayGoals.some(item => item.goal.id === 'legacy_missing')).toBe(true);
    expect(todayGoals.some(item => item.goal.id === 'legacy_unrecoverable')).toBe(false);

    await repo.updateGoal('legacy_unrecoverable', { date: '2026-12-04' });

    const corrected = await repo.findById('legacy_unrecoverable');
    expect(corrected?.date).toBe('2026-12-04');
    expect(corrected?.title).toBe('Meta irrecuperável');
    expect((await repo.findGoalsWithProgressForDate('2026-12-04')).some(item => item.goal.id === 'legacy_unrecoverable')).toBe(true);
  });
});

describe('Goal seed creation parity', () => {
  it('assigns the local seed day in memory and keeps cycle_08 only on the cycle seed', async () => {
    const repo = new InMemoryGoalRepository(new InMemorySessionRepository(), () => FIXED_NOW);
    await repo.init();

    const daily = await repo.findById('goal_seed_4');
    expect(daily?.date).toBe(TODAY);
    expect(daily?.cycleId).toBeUndefined();

    const cycle = await repo.findById('goal_seed_3');
    expect(cycle?.cycleId).toBe('cycle_08');
    expect(cycle?.date).toBeUndefined();

    expect((await repo.findById('goal_seed_1'))?.date).toBeUndefined();
    expect((await repo.findById('goal_seed_2'))?.date).toBeUndefined();
  });

  it('creates SQLite seeds with the same rules and does not rewrite the daily seed on another day', async () => {
    const harness = openAdapter();
    try {
      await harness.adapter.execute(CREATE_GOALS_TABLE_SQL);
      await migrateGoalsSchema(harness.adapter);
      await seedDefaultGoals(harness.adapter, FIXED_NOW);

      const seeded = await harness.adapter.select('SELECT id, date, cycle_id FROM goals ORDER BY id');
      expect(seeded).toHaveLength(4);
      expect(seeded.find((row: any) => row.id === 'goal_seed_4')?.date).toBe(TODAY);
      expect(seeded.find((row: any) => row.id === 'goal_seed_3')?.cycle_id).toBe('cycle_08');
      expect(seeded.find((row: any) => row.id === 'goal_seed_1')?.date).toBeNull();
      expect(seeded.find((row: any) => row.id === 'goal_seed_2')?.date).toBeNull();

      await seedDefaultGoals(harness.adapter, NEXT_DAY);

      const reopened = await harness.adapter.select('SELECT id, date, cycle_id FROM goals ORDER BY id');
      expect(reopened).toHaveLength(4);
      expect(reopened.find((row: any) => row.id === 'goal_seed_4')?.date).toBe(TODAY);

      const repo = new SqliteGoalRepository(new InMemorySessionRepository(), () => NEXT_DAY, harness.adapter);
      await repo.init();
      const visible = await repo.findGoalsWithProgressForDate(TODAY);
      expect(visible.some(item => item.goal.id === 'goal_seed_4')).toBe(true);
    } finally {
      harness.close();
    }
  });
});

describe('SQLite opaque cycle identifier preservation', () => {
  it('keeps a legacy cycle identifier with surrounding spaces byte-for-byte on an ordinary edit', async () => {
    const harness = openAdapter();
    try {
      await harness.adapter.execute(CREATE_GOALS_TABLE_SQL);
      await migrateGoalsSchema(harness.adapter);

      const opaque = '  cycle 08 opaco  ';
      await harness.adapter.execute(
        `INSERT INTO goals (id, title, category_id, type, target_duration_sec, cycle_id, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        ['opaque_cycle', 'Ciclo opaco', 'cat_dev', 'CYCLE', 1800, opaque, FIXED_NOW.toISOString()]
      );

      const repo = new SqliteGoalRepository(new InMemorySessionRepository(), () => FIXED_NOW, harness.adapter);
      await repo.init();

      const updated = await repo.updateGoal('opaque_cycle', { title: 'Ciclo renomeado' });
      expect(updated.cycleId).toBe(opaque);

      const row = await harness.adapter.select('SELECT cycle_id FROM goals WHERE id = $1', ['opaque_cycle']);
      expect(row[0].cycle_id).toBe(opaque);
    } finally {
      harness.close();
    }
  });
});
