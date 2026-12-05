// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IGoalRepository } from '../../src/domain/goal-repository';
import { getLocalDateString } from '../../src/domain/date-utils';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { SqliteGoalRepository, type GoalDatabase } from '../../src/infra/sqlite-goal-repository';

const nodeProcess = (globalThis as any).process;
const ORIGINAL_TZ = nodeProcess.env.TZ;

// 22:30 on 2026-11-30 in São Paulo is already 01:30 UTC on 2026-12-01.
const COMPLETION_INSTANT = new Date('2026-11-30T22:30:00-03:00');
const COMPLETION_ISO = '2026-12-01T01:30:00.000Z';
const COMPLETION_LOCAL_DATE = '2026-11-30';

interface GoalHarness {
  repo: IGoalRepository;
  close(): void;
}

function openSqliteAdapter(): { adapter: GoalDatabase; db: any; close(): void } {
  const { DatabaseSync } = (globalThis as any).process.getBuiltinModule('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = OFF');
  const bind = (sql: string) => sql.replace(/\$(\d+)/g, '?');
  return {
    db,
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
    repo: new InMemoryGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT),
    close: () => {},
  })],
  ['sqlite real', () => {
    const { adapter, close } = openSqliteAdapter();
    return {
      repo: new SqliteGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT, adapter),
      close,
    };
  }],
];

beforeAll(() => {
  nodeProcess.env.TZ = 'America/Sao_Paulo';
});

afterAll(() => {
  if (ORIGINAL_TZ === undefined) delete nodeProcess.env.TZ;
  else nodeProcess.env.TZ = ORIGINAL_TZ;
});

describe.each(factories)('Goal completion instant and local date (%s)', (_name, createHarness) => {
  let harness: GoalHarness;

  beforeEach(async () => {
    harness = createHarness();
    await harness.repo.init();
  });

  afterEach(() => {
    harness.close();
  });

  it('records the real instant and local day on direct completion, preserves them on edit and clears both on reopen', async () => {
    const goal = await harness.repo.createGoal({
      id: 'completion_direct',
      title: 'Conclusão direta',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 2400,
    });

    const completed = await harness.repo.updateStatus(goal.id, 'COMPLETED');
    expect(completed.completedAt).toBe(COMPLETION_ISO);
    expect(completed.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);

    const persisted = await harness.repo.findById(goal.id);
    expect(persisted?.completedAt).toBe(COMPLETION_ISO);
    expect(persisted?.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);

    const edited = await harness.repo.updateGoal(goal.id, { title: 'Conclusão editada' });
    expect(edited.completedAt).toBe(COMPLETION_ISO);
    expect(edited.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);

    const reopened = await harness.repo.updateStatus(goal.id, 'ACTIVE');
    expect(reopened.completedAt).toBeUndefined();
    expect(reopened.completedLocalDate).toBeUndefined();

    const afterReopen = await harness.repo.findById(goal.id);
    expect(afterReopen?.completedAt).toBeUndefined();
    expect(afterReopen?.completedLocalDate).toBeUndefined();
  });

  it('applies the same instant and local day through creation and status edits', async () => {
    const created = await harness.repo.createGoal({
      id: 'completion_created',
      title: 'Criada concluída',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 2400,
      status: 'COMPLETED',
    });
    expect(created.completedAt).toBe(COMPLETION_ISO);
    expect(created.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);

    const active = await harness.repo.createGoal({
      id: 'completion_updated',
      title: 'Editada para concluída',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 2400,
    });
    const completed = await harness.repo.updateGoal(active.id, { status: 'COMPLETED' });
    expect(completed.completedAt).toBe(COMPLETION_ISO);
    expect(completed.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);

    const archived = await harness.repo.updateGoal(active.id, { status: 'ARCHIVED' });
    expect(archived.completedAt).toBeUndefined();
    expect(archived.completedLocalDate).toBeUndefined();
  });

  it('cascades one clock reading to every linked goal and clears both marks on reopen or archive', async () => {
    await harness.repo.createGoal({
      id: 'cascade_first',
      title: 'Primeira meta do marco',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 2400,
      milestoneId: 'ms_completion_cascade',
    });
    await harness.repo.createGoal({
      id: 'cascade_second',
      title: 'Segunda meta do marco',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      milestoneId: 'ms_completion_cascade',
    });

    await harness.repo.updateStatusByMilestoneId('ms_completion_cascade', 'COMPLETED');

    for (const id of ['cascade_first', 'cascade_second']) {
      const goal = await harness.repo.findById(id);
      expect(goal?.status).toBe('COMPLETED');
      expect(goal?.completedAt).toBe(COMPLETION_ISO);
      expect(goal?.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);
    }

    await harness.repo.updateStatusByMilestoneId('ms_completion_cascade', 'ARCHIVED');

    for (const id of ['cascade_first', 'cascade_second']) {
      const goal = await harness.repo.findById(id);
      expect(goal?.status).toBe('ARCHIVED');
      expect(goal?.completedAt).toBeUndefined();
      expect(goal?.completedLocalDate).toBeUndefined();
    }
  });

  it('retries a failed cascade without leaving already written children behind', async () => {
    if (!(harness.repo instanceof SqliteGoalRepository)) return;

    const sqlite = openSqliteAdapter();
    let failCascade = true;
    const adapter: GoalDatabase = {
      execute: async (sql, params = []) => {
        if (failCascade && sql.includes('WHERE milestone_id')) {
          failCascade = false;
          throw new Error('disk busy');
        }
        return sqlite.adapter.execute(sql, params);
      },
      select: (sql, params = []) => sqlite.adapter.select(sql, params),
    };
    const repo = new SqliteGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT, adapter);
    try {
      await repo.init();
      await repo.createGoal({
        id: 'retry_first', title: 'Primeira', categoryId: 'cat_dev', type: 'CYCLE',
        targetDurationSec: 2400, milestoneId: 'ms_retry',
      });
      await repo.createGoal({
        id: 'retry_second', title: 'Segunda', categoryId: 'cat_dev', type: 'CYCLE',
        targetDurationSec: 2400, milestoneId: 'ms_retry',
      });

      await expect(repo.updateStatusByMilestoneId('ms_retry', 'COMPLETED')).rejects.toThrow('disk busy');
      expect((await repo.findById('retry_first'))?.status).toBe('ACTIVE');
      expect((await repo.findById('retry_second'))?.status).toBe('ACTIVE');

      await repo.updateStatusByMilestoneId('ms_retry', 'COMPLETED');
      for (const id of ['retry_first', 'retry_second']) {
        const goal = await repo.findById(id);
        expect(goal?.status).toBe('COMPLETED');
        expect(goal?.completedAt).toBe(COMPLETION_ISO);
        expect(goal?.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);
      }
    } finally {
      sqlite.close();
    }
  });
});

describe('Goal completion cascade retry in the in-memory milestone repository', () => {
  it('rolls the milestone status back on cascade failure and reapplies it on retry', async () => {
    const sessions = new InMemorySessionRepository();
    const goals = new InMemoryGoalRepository(sessions, () => COMPLETION_INSTANT);
    const milestones = new InMemoryMilestoneRepository(goals, sessions, () => COMPLETION_INSTANT);
    await goals.init();
    await milestones.init();
    const milestone = await milestones.create({ title: 'Marco com falha transitória' });
    await goals.createGoal({
      id: 'cascade_retry_memory', title: 'Meta do marco', categoryId: 'cat_dev',
      type: 'CYCLE', targetDurationSec: 2400, milestoneId: milestone.id,
    });

    const cascade = vi.spyOn(goals, 'updateStatusByMilestoneId');
    cascade.mockRejectedValueOnce(new Error('disk busy'));

    await expect(milestones.update(milestone.id, { status: 'COMPLETED' })).rejects.toThrow('disk busy');
    expect((await milestones.findById(milestone.id))?.status).toBe('ACTIVE');
    expect((await goals.findById('cascade_retry_memory'))?.status).toBe('ACTIVE');

    await milestones.update(milestone.id, { status: 'COMPLETED' });
    const goal = await goals.findById('cascade_retry_memory');
    expect(goal?.status).toBe('COMPLETED');
    expect(goal?.completedAt).toBe(COMPLETION_ISO);
    expect(goal?.completedLocalDate).toBe(COMPLETION_LOCAL_DATE);
  });
});

describe('Legacy goal completion migration', () => {
  const LEGACY_DDL = `
    CREATE TABLE goals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      category_id TEXT NOT NULL,
      type TEXT NOT NULL,
      target_duration_sec INTEGER NOT NULL,
      date TEXT,
      cycle_id TEXT,
      status TEXT,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );
  `;

  function openLegacy() {
    const harness = openSqliteAdapter();
    harness.db.exec(LEGACY_DDL);
    const insert = harness.db.prepare(`INSERT INTO goals (
      id, title, description, category_id, type, target_duration_sec, date, cycle_id, status, created_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    insert.run('legacy_completed_valid', 'Fixa concluída válida', null, 'cat_dev', 'FIXED_DAILY', 1800, null, null, 'COMPLETED', '2026-11-20T12:00:00.000Z', '2026-11-30T23:00:00.000Z');
    insert.run('legacy_completed_invalid', 'Fixa concluída inválida', null, 'cat_dev', 'FIXED_DAILY', 1800, null, null, 'COMPLETED', '2026-11-20T12:00:00.000Z', 'not-a-date');
    insert.run('legacy_active_mark', 'Meta ativa com marca', null, 'cat_dev', 'CYCLE', 1800, null, null, 'ACTIVE', '2026-11-20T12:00:00.000Z', '2026-11-30T23:00:00.000Z');
    insert.run('legacy_completed_null', 'Concluída sem instante', null, 'cat_dev', 'CYCLE', 1800, null, null, 'COMPLETED', '2026-11-20T12:00:00.000Z', null);
    return harness;
  }

  it('materializes a valid timestamp prefix without rewriting the legacy instant and stays idempotent', async () => {
    const harness = openLegacy();
    try {
      const repo = new SqliteGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT, harness.adapter);
      await repo.init();

      const columns = new Set((await harness.adapter.select('PRAGMA table_info(goals)')).map((column: any) => column.name));
      expect(columns.has('completed_local_date')).toBe(true);

      const valid = (await harness.adapter.select('SELECT * FROM goals WHERE id = $1', ['legacy_completed_valid']))[0];
      expect(valid.completed_at).toBe('2026-11-30T23:00:00.000Z');
      expect(valid.completed_local_date).toBe('2026-11-30');

      const invalid = (await harness.adapter.select('SELECT * FROM goals WHERE id = $1', ['legacy_completed_invalid']))[0];
      expect(invalid.completed_at).toBe('not-a-date');
      expect(invalid.completed_local_date).toBeNull();

      const active = (await harness.adapter.select('SELECT * FROM goals WHERE id = $1', ['legacy_active_mark']))[0];
      expect(active.completed_local_date).toBeNull();

      const withoutInstant = (await harness.adapter.select('SELECT * FROM goals WHERE id = $1', ['legacy_completed_null']))[0];
      expect(withoutInstant.completed_local_date).toBeNull();

      const visible = await repo.findGoalsWithProgressForDate(COMPLETION_LOCAL_DATE);
      expect(visible.find(item => item.goal.id === 'legacy_completed_valid')?.progress.isCompleted).toBe(true);
      expect(visible.find(item => item.goal.id === 'legacy_completed_invalid')?.progress.isCompleted).toBe(false);

      const before = await harness.adapter.select('SELECT id, completed_at, completed_local_date FROM goals ORDER BY id');
      const reopened = new SqliteGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT, harness.adapter);
      await reopened.init();
      const after = await harness.adapter.select('SELECT id, completed_at, completed_local_date FROM goals ORDER BY id');
      expect(after).toEqual(before);
      expect((await harness.adapter.select('SELECT * FROM goals WHERE id = $1', ['legacy_completed_invalid']))[0].completed_local_date).toBeNull();
    } finally {
      harness.close();
    }
  });

  it('does not prove a manual recurrence completion from an invalid legacy instant on any day', async () => {
    const harness = openLegacy();
    try {
      const repo = new SqliteGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT, harness.adapter);
      await repo.init();

      for (const date of ['2026-11-29', COMPLETION_LOCAL_DATE, '2026-12-01']) {
        const visible = await repo.findGoalsWithProgressForDate(date);
        const invalid = visible.find(item => item.goal.id === 'legacy_completed_invalid');
        if (invalid) expect(invalid.progress.isCompleted).toBe(false);
      }
    } finally {
      harness.close();
    }
  });
});

describe('Goal completion clock fixture', () => {
  it('keeps the São Paulo local day distinct from the UTC instant', () => {
    expect(COMPLETION_INSTANT.toISOString()).toBe(COMPLETION_ISO);
    expect(getLocalDateString(COMPLETION_INSTANT)).toBe(COMPLETION_LOCAL_DATE);
  });
});
