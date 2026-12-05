// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GoalDatabase } from '../../src/infra/sqlite-goal-repository';
import { SqliteGoalRepository, repairLegacyDailyGoalDates } from '../../src/infra/sqlite-goal-repository';
import { CREATE_CATEGORIES_TABLE_SQL, CREATE_GOALS_TABLE_SQL } from '../../src/infra/sqlite-schema';
import { SqliteMilestoneRepository } from '../../src/infra/sqlite-milestone-repository';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { getLocalDateString } from '../../src/domain/date-utils';
import type { IGoalRepository } from '../../src/domain/goal-repository';
import type { IMilestoneRepository } from '../../src/domain/milestone-repository';
import type { ISessionRepository } from '../../src/domain/session-repository';

const nodeProcess = (globalThis as any).process;
const nodeFs = nodeProcess.getBuiltinModule('node:fs');
const nodeOs = nodeProcess.getBuiltinModule('node:os');
const nodePath = nodeProcess.getBuiltinModule('node:path');
const ORIGINAL_TZ = nodeProcess.env.TZ;

// 23:59:59.500 on 2026-11-30 in São Paulo is already 02:59:59.500 UTC on 2026-12-01.
const NEAR_MIDNIGHT = new Date('2026-11-30T23:59:59.500-03:00');
const NEAR_MIDNIGHT_ISO = '2026-12-01T02:59:59.500Z';
const NEAR_MIDNIGHT_LOCAL_DATE = '2026-11-30';
const COMPLETION_INSTANT = new Date('2026-11-30T22:30:00-03:00');
const COMPLETION_ISO = '2026-12-01T01:30:00.000Z';

const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

interface AdapterHarness {
  adapter: GoalDatabase;
  db: any;
  close(): void;
}

interface AdapterHooks {
  beforeExecute?: (sql: string, params: unknown[]) => Promise<void> | void;
}

function openSqliteAdapter(file: string = ':memory:', hooks: AdapterHooks = {}): AdapterHarness {
  const { DatabaseSync } = (globalThis as any).process.getBuiltinModule('node:sqlite');
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  const bind = (sql: string) => sql.replace(/\$(\d+)/g, '?');
  return {
    db,
    adapter: {
      execute: async (sql: string, params: unknown[] = []) => {
        if (hooks.beforeExecute) await hooks.beforeExecute(sql, params);
        db.prepare(bind(sql)).run(...(params as never[]));
      },
      select: async (sql: string, params: unknown[] = []) =>
        db.prepare(bind(sql)).all(...(params as never[])) as unknown[],
    },
    close: () => db.close(),
  };
}

function seedCategories(db: any): void {
  db.exec(CREATE_CATEGORIES_TABLE_SQL);
  db.exec(`
    INSERT OR IGNORE INTO categories (id, name, icon, created_at) VALUES
      ('cat_dev', 'Código & Dev', 'code', '2026-01-01T00:00:00.000Z'),
      ('cat_journal', 'Diário', 'book', '2026-01-01T00:00:00.000Z'),
      ('cat_writing', 'Escrita', 'pen', '2026-01-01T00:00:00.000Z'),
      ('cat_study', 'Estudo', 'school', '2026-01-01T00:00:00.000Z');
  `);
}

interface MilestoneHarness {
  goals: IGoalRepository;
  milestones: IMilestoneRepository;
  sessions: ISessionRepository;
  db: any;
  close(): void;
}

function createSqliteHarness(
  file: string = ':memory:',
  now: () => Date = () => COMPLETION_INSTANT,
  hooks: AdapterHooks = {}
): MilestoneHarness {
  const sqlite = openSqliteAdapter(file, hooks);
  seedCategories(sqlite.db);
  const sessions = new InMemorySessionRepository();
  const goals = new SqliteGoalRepository(sessions, now, sqlite.adapter);
  const milestones = new SqliteMilestoneRepository(goals, sessions, now, sqlite.adapter);
  return {
    goals,
    milestones,
    sessions,
    db: sqlite.db,
    close: () => sqlite.close(),
  };
}

function createMemoryHarness(now: () => Date = () => COMPLETION_INSTANT): MilestoneHarness {
  const sessions = new InMemorySessionRepository();
  const goals = new InMemoryGoalRepository(sessions, now);
  const milestones = new InMemoryMilestoneRepository(goals, sessions, now);
  return { goals, milestones, sessions, db: null, close: () => {} };
}

function createBrowserFallbackHarness(now: () => Date = () => COMPLETION_INSTANT): MilestoneHarness {
  const sessions = new InMemorySessionRepository();
  const goals = new InMemoryGoalRepository(sessions, now);
  const milestones = new SqliteMilestoneRepository(goals, sessions, now);
  return { goals, milestones, sessions, db: null, close: () => {} };
}

const milestoneFactories: Array<[string, (now?: () => Date) => MilestoneHarness]> = [
  ['memory', now => createMemoryHarness(now)],
  ['sqlite browser fallback', now => createBrowserFallbackHarness(now)],
  ['sqlite real', now => createSqliteHarness(':memory:', now)],
];

async function linkMilestoneGoals(harness: MilestoneHarness) {
  const milestone = await harness.milestones.create({ id: 'ms_atomic', title: 'Marco atômico' });
  await harness.goals.createGoal({
    id: 'child_active',
    title: 'Filha ativa',
    categoryId: 'cat_dev',
    type: 'CYCLE',
    targetDurationSec: 2400,
    milestoneId: milestone.id,
  });
  await harness.goals.createGoal({
    id: 'child_second',
    title: 'Segunda filha',
    categoryId: 'cat_dev',
    type: 'CYCLE',
    targetDurationSec: 2400,
    milestoneId: milestone.id,
  });
  return milestone;
}

beforeAll(() => {
  nodeProcess.env.TZ = 'America/Sao_Paulo';
});

afterAll(() => {
  if (ORIGINAL_TZ === undefined) delete nodeProcess.env.TZ;
  else nodeProcess.env.TZ = ORIGINAL_TZ;
});

describe.each(milestoneFactories)('Atomic milestone completion (%s)', (_name, createHarness) => {
  let harness: MilestoneHarness;

  afterEach(() => harness?.close());

  it('stamps parent and every cascaded child from one action instant just before midnight', async () => {
    let clockReads = 0;
    const now = () => new Date(NEAR_MIDNIGHT.getTime() + clockReads++ * 1000);
    harness = createHarness(now);
    const milestone = await linkMilestoneGoals(harness);
    clockReads = 0;

    await harness.milestones.updateStatus(milestone.id, 'COMPLETED');

    expect(clockReads).toBe(1);
    const parent = await harness.milestones.findById(milestone.id);
    expect(parent?.status).toBe('COMPLETED');
    expect(parent?.completedAt).toBe(NEAR_MIDNIGHT_ISO);

    for (const id of ['child_active', 'child_second']) {
      const child = await harness.goals.findById(id);
      expect(child?.status).toBe('COMPLETED');
      expect(child?.completedAt).toBe(NEAR_MIDNIGHT_ISO);
      expect(child?.completedLocalDate).toBe(NEAR_MIDNIGHT_LOCAL_DATE);
    }
  });

  it('preserves independently completed children across title-only and same-status edits while the parent stays active', async () => {
    harness = createHarness();
    const milestone = await linkMilestoneGoals(harness);
    const independentInstant = '2026-11-29T15:00:00.000Z';
    await harness.goals.updateStatus('child_second', 'COMPLETED', independentInstant);
    const independent = await harness.goals.findById('child_second');

    await harness.milestones.update(milestone.id, { title: 'Nome apenas' });
    let preserved = await harness.goals.findById('child_second');
    expect(preserved?.status).toBe('COMPLETED');
    expect(preserved?.completedAt).toBe(independent?.completedAt);

    await harness.milestones.update(milestone.id, { title: 'Mesmo estado', status: 'ACTIVE' });
    preserved = await harness.goals.findById('child_second');
    expect(preserved?.status).toBe('COMPLETED');
    expect(preserved?.completedAt).toBe(independent?.completedAt);
    expect((await harness.milestones.findById(milestone.id))?.status).toBe('ACTIVE');
  });

  it('cascades an explicit status transition to every active child while leaving soft-deleted children untouched', async () => {
    harness = createHarness();
    const milestone = await linkMilestoneGoals(harness);
    await harness.goals.updateStatus('child_second', 'COMPLETED', '2026-11-29T15:00:00.000Z');
    await harness.goals.createGoal({
      id: 'child_deleted',
      title: 'Filha desativada',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 2400,
      milestoneId: milestone.id,
    });
    await harness.goals.updateStatus('child_deleted', 'COMPLETED', '2026-11-28T15:00:00.000Z');
    await harness.goals.deactivateGoal('child_deleted');
    const deletedBefore = await harness.goals.findById('child_deleted');

    await harness.milestones.updateStatus(milestone.id, 'ARCHIVED');

    const parent = await harness.milestones.findById(milestone.id);
    expect(parent?.status).toBe('ARCHIVED');
    for (const id of ['child_active', 'child_second']) {
      const child = await harness.goals.findById(id);
      expect(child?.status).toBe('ARCHIVED');
      expect(child?.completedAt).toBeUndefined();
      expect(child?.completedLocalDate).toBeUndefined();
    }

    const deleted = await harness.goals.findById('child_deleted');
    expect(deleted?.isActive).toBe(false);
    expect(deleted?.status).toBe('COMPLETED');
    expect(deleted?.completedAt).toBe(deletedBefore?.completedAt);
  });

  it('preserves a concurrent title edit while the milestone completes', async () => {
    harness = createHarness();
    const milestone = await linkMilestoneGoals(harness);

    const [completed, edited] = await Promise.all([
      harness.milestones.updateStatus(milestone.id, 'COMPLETED'),
      harness.milestones.update(milestone.id, { title: 'Título concorrente' }),
    ]);

    const parent = await harness.milestones.findById(milestone.id);
    expect(parent?.status).toBe('COMPLETED');
    expect(parent?.title).toBe('Título concorrente');
    expect(completed.status).toBe('COMPLETED');
    expect(edited.title).toBe('Título concorrente');
    for (const id of ['child_active', 'child_second']) {
      const child = await harness.goals.findById(id);
      expect(child?.status).toBe('COMPLETED');
      expect(child?.completedAt).toBe(parent?.completedAt);
    }
  });

  it('stamps and cascades a duplicate completion only once', async () => {
    harness = createHarness();
    const milestone = await linkMilestoneGoals(harness);
    let cascadeCalls = 0;
    if (harness.db) {
      harness.db.exec(`
        CREATE TABLE goal_update_log (id INTEGER PRIMARY KEY AUTOINCREMENT, note TEXT);
        CREATE TRIGGER log_goal_update AFTER UPDATE ON goals
        BEGIN
          INSERT INTO goal_update_log (note) VALUES ('goal updated');
        END;
      `);
    } else {
      const original = harness.goals.updateStatusByMilestoneId.bind(harness.goals);
      vi.spyOn(harness.goals, 'updateStatusByMilestoneId').mockImplementation(async (...args: any[]) => {
        cascadeCalls++;
        return original(...(args as [string, any, any]));
      });
    }

    const [first, second] = await Promise.all([
      harness.milestones.updateStatus(milestone.id, 'COMPLETED'),
      harness.milestones.updateStatus(milestone.id, 'COMPLETED'),
    ]);

    const parent = await harness.milestones.findById(milestone.id);
    expect(first.completedAt).toBe(parent?.completedAt);
    expect(second.completedAt).toBe(parent?.completedAt);
    for (const id of ['child_active', 'child_second']) {
      const child = await harness.goals.findById(id);
      expect(child?.status).toBe('COMPLETED');
      expect(child?.completedAt).toBe(parent?.completedAt);
    }
    if (harness.db) {
      expect(harness.db.prepare('SELECT COUNT(*) AS total FROM goal_update_log').get().total).toBe(2);
    } else {
      expect(cascadeCalls).toBe(1);
    }
  });
});

const memoryMilestoneFactories: Array<[string, (now?: () => Date) => MilestoneHarness]> = [
  ['memory', now => createMemoryHarness(now)],
  ['sqlite browser fallback', now => createBrowserFallbackHarness(now)],
];

describe.each(memoryMilestoneFactories)('Memory milestone deactivation race (%s)', (_name, createHarness) => {
  let harness: MilestoneHarness;

  afterEach(() => {
    vi.restoreAllMocks();
    harness?.close();
  });

  it('does not resurrect a milestone deactivated while completion is cascading', async () => {
    harness = createHarness();
    const milestone = await linkMilestoneGoals(harness);
    const cascadeEntered = deferred();
    const releaseCascade = deferred();
    const original = harness.goals.updateStatusByMilestoneId.bind(harness.goals);
    vi.spyOn(harness.goals, 'updateStatusByMilestoneId').mockImplementation(async (...args: any[]) => {
      cascadeEntered.resolve();
      await releaseCascade.promise;
      return original(...(args as [string, any, any]));
    });

    const completion = harness.milestones.updateStatus(milestone.id, 'COMPLETED');
    await cascadeEntered.promise;
    const deactivation = harness.milestones.deactivate(milestone.id);
    await delay(15);
    releaseCascade.resolve();
    await Promise.all([completion, deactivation]);

    const persisted = await harness.milestones.findById(milestone.id);
    expect(persisted?.isActive).toBe(false);
    expect(persisted?.status).toBe('COMPLETED');
  });
});

describe('Atomic milestone completion in real SQLite', () => {
  let dir: string;

  afterEach(() => {
    if (dir) nodeFs.rmSync(dir, { recursive: true, force: true });
    dir = '';
  });

  function newFile(): string {
    dir = nodeFs.mkdtempSync(nodePath.join(nodeOs.tmpdir(), 'marrow-atomic-'));
    return nodePath.join(dir, 'marrow.db');
  }

  it('rolls back the whole editor save on a real SQLite child error and succeeds on retry', async () => {
    const harness = createSqliteHarness(':memory:', () => COMPLETION_INSTANT);
    try {
      const milestone = await linkMilestoneGoals(harness);
      harness.db.exec(`
        CREATE TRIGGER fail_goal_update
        BEFORE UPDATE ON goals
        BEGIN
          SELECT RAISE(ABORT, 'child write failed');
        END;
      `);

      await expect(
        harness.milestones.update(milestone.id, { title: 'Título novo', status: 'COMPLETED' })
      ).rejects.toThrow(/child write failed/);

      const failedParent = await harness.milestones.findById(milestone.id);
      expect(failedParent?.title).toBe('Marco atômico');
      expect(failedParent?.status).toBe('ACTIVE');
      expect(failedParent?.completedAt).toBeUndefined();
      for (const id of ['child_active', 'child_second']) {
        const child = await harness.goals.findById(id);
        expect(child?.status).toBe('ACTIVE');
        expect(child?.completedAt).toBeUndefined();
      }

      harness.db.exec('DROP TRIGGER fail_goal_update');
      await harness.milestones.update(milestone.id, { title: 'Título novo', status: 'COMPLETED' });

      const retriedParent = await harness.milestones.findById(milestone.id);
      expect(retriedParent?.title).toBe('Título novo');
      expect(retriedParent?.status).toBe('COMPLETED');
      expect(retriedParent?.completedAt).toBe(COMPLETION_ISO);
      for (const id of ['child_active', 'child_second']) {
        const child = await harness.goals.findById(id);
        expect(child?.status).toBe('COMPLETED');
        expect(child?.completedAt).toBe(COMPLETION_ISO);
        expect(child?.completedLocalDate).toBe(NEAR_MIDNIGHT_LOCAL_DATE);
      }
    } finally {
      harness.close();
    }
  });

  it('migrates an existing milestones table before installing the cascade trigger', async () => {
    const path = newFile();
    const sqlite = openSqliteAdapter(path);
    try {
      seedCategories(sqlite.db);
      sqlite.db.exec(CREATE_GOALS_TABLE_SQL);
      sqlite.db.exec(`
        CREATE TABLE milestones (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT,
          category_id TEXT,
          target_date TEXT,
          color_theme TEXT DEFAULT 'FOREST',
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          is_active INTEGER DEFAULT 1,
          created_at TEXT NOT NULL,
          completed_at TEXT
        );
        INSERT INTO milestones (id, title, status, is_active, created_at)
        VALUES ('legacy_ms', 'Marco legado', 'ACTIVE', 1, '2026-11-01T12:00:00.000Z');
      `);
      const sessions = new InMemorySessionRepository();
      const goals = new SqliteGoalRepository(sessions, () => COMPLETION_INSTANT, sqlite.adapter);
      const milestones = new SqliteMilestoneRepository(goals, sessions, () => COMPLETION_INSTANT, sqlite.adapter);
      await milestones.init();

      const columns = new Set(
        (await sqlite.adapter.select('PRAGMA table_info(milestones)')).map((column: any) => column.name)
      );
      expect(columns.has('completed_local_date')).toBe(true);

      await goals.createGoal({
        id: 'legacy_child', title: 'Filha legada', categoryId: 'cat_dev',
        type: 'CYCLE', targetDurationSec: 2400, milestoneId: 'legacy_ms',
      });
      await milestones.updateStatus('legacy_ms', 'COMPLETED');

      const child = await goals.findById('legacy_child');
      expect(child?.status).toBe('COMPLETED');
      expect(child?.completedAt).toBe(COMPLETION_ISO);
      expect(child?.completedLocalDate).toBe(NEAR_MIDNIGHT_LOCAL_DATE);
    } finally {
      sqlite.close();
    }
  });

  it('keeps parent and children consistent when two file-backed connections race status requests', async () => {
    const path = newFile();
    let reachedChildCascade!: () => void;
    const childCascadeStarted = new Promise<void>(resolve => { reachedChildCascade = resolve; });
    const first = createSqliteHarness(path, () => COMPLETION_INSTANT, {
      beforeExecute: async (sql) => {
        if (sql.includes('WHERE milestone_id')) {
          reachedChildCascade();
          await delay(60);
        }
      },
    });
    const second = createSqliteHarness(path, () => COMPLETION_INSTANT);
    try {
      const milestone = await linkMilestoneGoals(first);

      const completion = first.milestones.updateStatus(milestone.id, 'COMPLETED');
      await Promise.race([childCascadeStarted, delay(15)]);
      await second.milestones.updateStatus(milestone.id, 'ARCHIVED');
      await completion;

      const parent = await first.milestones.findById(milestone.id);
      expect(parent?.status).toBe('ARCHIVED');
      for (const id of ['child_active', 'child_second']) {
        const child = await first.goals.findById(id);
        expect(child?.status).toBe(parent?.status);
        expect(child?.completedAt).toBeUndefined();
      }
    } finally {
      first.close();
      second.close();
    }
  });

  it('does not let a stale completion overwrite the first committed completion stamps', async () => {
    const path = newFile();
    const laterInstant = new Date('2026-12-01T00:00:01-03:00');
    const earlierInstant = new Date('2026-11-30T23:59:59-03:00');
    let reachedStatusWrite!: () => void;
    const statusWriteStarted = new Promise<void>(resolve => { reachedStatusWrite = resolve; });
    const stale = createSqliteHarness(path, () => laterInstant, {
      beforeExecute: async (sql) => {
        if (sql.includes('UPDATE milestones SET') && !sql.includes('title =')) {
          reachedStatusWrite();
          await delay(60);
        }
      },
    });
    const fresh = createSqliteHarness(path, () => earlierInstant);
    try {
      const milestone = await linkMilestoneGoals(stale);

      const pending = stale.milestones.updateStatus(milestone.id, 'COMPLETED');
      await Promise.race([statusWriteStarted, delay(15)]);
      const winner = await fresh.milestones.updateStatus(milestone.id, 'COMPLETED');
      const loser = await pending;

      const parentRow = stale.db.prepare(
        'SELECT completed_at, completed_local_date FROM milestones WHERE id = ?'
      ).get(milestone.id);
      expect(winner.completedAt).toBe(earlierInstant.toISOString());
      expect(loser.completedAt).toBe(earlierInstant.toISOString());
      expect(parentRow.completed_at).toBe(earlierInstant.toISOString());
      expect(parentRow.completed_local_date).toBe('2026-11-30');
      for (const id of ['child_active', 'child_second']) {
        const child = await stale.goals.findById(id);
        expect(child?.completedAt).toBe(earlierInstant.toISOString());
        expect(child?.completedLocalDate).toBe('2026-11-30');
      }
    } finally {
      stale.close();
      fresh.close();
    }
  });

  it('keeps editor metadata when its stale status transition loses to a concurrent completion', async () => {
    const path = newFile();
    const laterInstant = new Date('2026-12-01T00:00:01-03:00');
    const earlierInstant = new Date('2026-11-30T23:59:59-03:00');
    let reachedStatusWrite!: () => void;
    const statusWriteStarted = new Promise<void>(resolve => { reachedStatusWrite = resolve; });
    const stale = createSqliteHarness(path, () => laterInstant, {
      beforeExecute: async (sql) => {
        if (sql.includes('UPDATE milestones SET') && sql.includes('title =')) {
          reachedStatusWrite();
          await delay(60);
        }
      },
    });
    const fresh = createSqliteHarness(path, () => earlierInstant);
    try {
      const milestone = await linkMilestoneGoals(stale);

      const pending = stale.milestones.update(milestone.id, {
        title: 'Título atrasado',
        status: 'COMPLETED',
      });
      await Promise.race([statusWriteStarted, delay(15)]);
      await fresh.milestones.updateStatus(milestone.id, 'COMPLETED');
      const editorResult = await pending;

      const persisted = await stale.milestones.findById(milestone.id);
      expect(editorResult.title).toBe('Título atrasado');
      expect(editorResult.completedAt).toBe(earlierInstant.toISOString());
      expect(persisted?.title).toBe('Título atrasado');
      expect(persisted?.status).toBe('COMPLETED');
      expect(persisted?.completedAt).toBe(earlierInstant.toISOString());
      for (const id of ['child_active', 'child_second']) {
        const child = await stale.goals.findById(id);
        expect(child?.completedAt).toBe(earlierInstant.toISOString());
      }
    } finally {
      stale.close();
      fresh.close();
    }
  });

  it('applies a stale different-status transition after a competing completion', async () => {
    const path = newFile();
    let reachedStatusWrite!: () => void;
    const statusWriteStarted = new Promise<void>(resolve => { reachedStatusWrite = resolve; });
    const archive = createSqliteHarness(path, () => new Date('2026-12-01T00:00:01-03:00'), {
      beforeExecute: async (sql) => {
        if (sql.includes('UPDATE milestones SET') && !sql.includes('title =')) {
          reachedStatusWrite();
          await delay(60);
        }
      },
    });
    const fresh = createSqliteHarness(path, () => new Date('2026-11-30T23:59:59-03:00'));
    try {
      const milestone = await linkMilestoneGoals(archive);

      const pending = archive.milestones.updateStatus(milestone.id, 'ARCHIVED');
      await Promise.race([statusWriteStarted, delay(15)]);
      await fresh.milestones.updateStatus(milestone.id, 'COMPLETED');
      const archived = await pending;

      expect(archived.status).toBe('ARCHIVED');
      expect(archived.completedAt).toBeUndefined();
      const persisted = await archive.milestones.findById(milestone.id);
      expect(persisted?.status).toBe('ARCHIVED');
      expect(persisted?.completedAt).toBeUndefined();
      for (const id of ['child_active', 'child_second']) {
        const child = await archive.goals.findById(id);
        expect(child?.status).toBe('ARCHIVED');
        expect(child?.completedAt).toBeUndefined();
      }
    } finally {
      archive.close();
      fresh.close();
    }
  });

  it('applies a stale editor transition to a different target together with its metadata', async () => {
    const path = newFile();
    let reachedStatusWrite!: () => void;
    const statusWriteStarted = new Promise<void>(resolve => { reachedStatusWrite = resolve; });
    const editor = createSqliteHarness(path, () => new Date('2026-12-01T00:00:01-03:00'), {
      beforeExecute: async (sql) => {
        if (sql.includes('UPDATE milestones SET') && sql.includes('title =')) {
          reachedStatusWrite();
          await delay(60);
        }
      },
    });
    const fresh = createSqliteHarness(path, () => new Date('2026-11-30T23:59:59-03:00'));
    try {
      const milestone = await linkMilestoneGoals(editor);

      const pending = editor.milestones.update(milestone.id, {
        title: 'Título arquivado',
        status: 'ARCHIVED',
      });
      await Promise.race([statusWriteStarted, delay(15)]);
      await fresh.milestones.updateStatus(milestone.id, 'COMPLETED');
      const result = await pending;

      expect(result.title).toBe('Título arquivado');
      expect(result.status).toBe('ARCHIVED');
      const persisted = await editor.milestones.findById(milestone.id);
      expect(persisted?.title).toBe('Título arquivado');
      expect(persisted?.status).toBe('ARCHIVED');
      for (const id of ['child_active', 'child_second']) {
        const child = await editor.goals.findById(id);
        expect(child?.status).toBe('ARCHIVED');
      }
    } finally {
      editor.close();
      fresh.close();
    }
  });

  it('does not overwrite metadata omitted by a partial patch', async () => {
    const path = newFile();
    let reachedTitleWrite!: () => void;
    const titleWriteStarted = new Promise<void>(resolve => { reachedTitleWrite = resolve; });
    const first = createSqliteHarness(path, () => COMPLETION_INSTANT, {
      beforeExecute: async (sql) => {
        if (sql.includes('UPDATE milestones SET') && sql.includes('title =') && !sql.includes('status =')) {
          reachedTitleWrite();
          await delay(60);
        }
      },
    });
    const second = createSqliteHarness(path, () => COMPLETION_INSTANT);
    try {
      const milestone = await first.milestones.create({
        id: 'ms_partial',
        title: 'Título original',
        description: 'Descrição original',
      });

      const pending = first.milestones.update(milestone.id, { title: 'Título novo' });
      await Promise.race([titleWriteStarted, delay(15)]);
      await second.milestones.update(milestone.id, { description: 'Descrição concorrente' });
      const result = await pending;

      expect(result.title).toBe('Título novo');
      expect(result.description).toBe('Descrição concorrente');
      const persisted = await first.milestones.findById(milestone.id);
      expect(persisted?.title).toBe('Título novo');
      expect(persisted?.description).toBe('Descrição concorrente');
    } finally {
      first.close();
      second.close();
    }
  });

  it('leaves legacy DAILY dates null when createdAt derives an out-of-range local day', async () => {
    const path = newFile();
    const sqlite = openSqliteAdapter(path);
    try {
      seedCategories(sqlite.db);
      sqlite.db.exec(CREATE_GOALS_TABLE_SQL);
      const insert = sqlite.db.prepare(`
        INSERT INTO goals (
          id, title, description, category_id, type, target_duration_sec, date, cycle_id,
          milestone_id, color_theme, status, is_active, created_at, completed_at, completed_local_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insert.run('legacy_low', 'Baixo', null, 'cat_dev', 'DAILY', 1800, null, null, null, 'FOREST', 'ACTIVE', 1, '0000-01-01T00:00:00Z', null, null);
      insert.run('legacy_high', 'Alto', null, 'cat_dev', 'DAILY', 1800, null, null, null, 'FOREST', 'ACTIVE', 1, '9999-12-31T23:59:59-11:00', null, null);

      await repairLegacyDailyGoalDates(sqlite.adapter);

      const rows = sqlite.db.prepare('SELECT id, date FROM goals ORDER BY id').all();
      expect(rows).toEqual([
        { id: 'legacy_high', date: null },
        { id: 'legacy_low', date: null },
      ]);
    } finally {
      sqlite.close();
    }
  });

  it('never cascades from metadata-only milestone edits, including an unchanged status from the editor', async () => {
    const harness = createSqliteHarness();
    try {
      const milestone = await linkMilestoneGoals(harness);
      await harness.goals.updateStatus('child_second', 'COMPLETED', '2026-11-29T15:00:00.000Z');
      const independent = await harness.goals.findById('child_second');
      harness.db.exec(`
        CREATE TABLE goal_update_log (id INTEGER PRIMARY KEY AUTOINCREMENT, sql TEXT);
        CREATE TRIGGER log_goal_update AFTER UPDATE ON goals
        BEGIN
          INSERT INTO goal_update_log (sql) VALUES ('goal updated');
        END;
      `);

      const renamed = await harness.milestones.update(milestone.id, {
        title: 'Nome apenas',
        status: 'ACTIVE',
      });
      expect(renamed.title).toBe('Nome apenas');
      expect(harness.db.prepare('SELECT COUNT(*) AS total FROM goal_update_log').get().total).toBe(0);

      const preserved = await harness.goals.findById('child_second');
      expect(preserved?.status).toBe('COMPLETED');
      expect(preserved?.completedAt).toBe(independent?.completedAt);

      const untouchedParent = await harness.milestones.findById(milestone.id);
      expect(untouchedParent?.status).toBe('ACTIVE');
      expect(untouchedParent?.completedAt).toBeUndefined();
    } finally {
      harness.close();
    }
  });
});

describe('Goal title patches and explicit completion arguments', () => {
  let dir: string;

  afterEach(() => {
    if (dir) nodeFs.rmSync(dir, { recursive: true, force: true });
    dir = '';
  });

  function newFile(): string {
    dir = nodeFs.mkdtempSync(nodePath.join(nodeOs.tmpdir(), 'marrow-goal-patch-'));
    return nodePath.join(dir, 'marrow.db');
  }

  it('does not let a delayed title-only patch overwrite a concurrent completion', async () => {
    const path = newFile();
    let reachedTitleUpdate!: () => void;
    const titleUpdateStarted = new Promise<void>(resolve => { reachedTitleUpdate = resolve; });
    const first = createSqliteHarness(path, () => COMPLETION_INSTANT, {
      beforeExecute: async (sql) => {
        if (sql.includes('SET') && sql.includes('title =') && sql.includes('WHERE id =')) {
          reachedTitleUpdate();
          await delay(60);
        }
      },
    });
    const second = createSqliteHarness(path, () => COMPLETION_INSTANT);
    try {
      await first.goals.createGoal({
        id: 'title_race',
        title: 'Título original',
        categoryId: 'cat_dev',
        type: 'CYCLE',
        targetDurationSec: 2400,
      });

      const renaming = first.goals.updateGoal('title_race', { title: 'Título renomeado' });
      await Promise.race([titleUpdateStarted, delay(15)]);
      await second.goals.updateStatus('title_race', 'COMPLETED');
      const renamed = await renaming;

      expect(renamed.title).toBe('Título renomeado');
      expect(renamed.status).toBe('COMPLETED');
      expect(renamed.completedAt).toBe(COMPLETION_ISO);
      expect(renamed.completedLocalDate).toBe(NEAR_MIDNIGHT_LOCAL_DATE);
      const persisted = await first.goals.findById('title_race');
      expect(persisted?.title).toBe('Título renomeado');
      expect(persisted?.status).toBe('COMPLETED');
      expect(persisted?.completedAt).toBe(COMPLETION_ISO);
      expect(persisted?.completedLocalDate).toBe(NEAR_MIDNIGHT_LOCAL_DATE);
    } finally {
      first.close();
      second.close();
    }
  });

  it('preserves retained legacy marks on an unrelated goal edit', async () => {
    const path = newFile();
    const harness = createSqliteHarness(path, () => COMPLETION_INSTANT);
    try {
      await harness.goals.createGoal({
        id: 'legacy_mark',
        title: 'Marca legada',
        categoryId: 'cat_dev',
        type: 'CYCLE',
        targetDurationSec: 2400,
      });
      harness.db.prepare(
        "UPDATE goals SET status = 'ACTIVE', completed_at = '2026-11-30T23:00:00.000Z', completed_local_date = NULL WHERE id = 'legacy_mark'"
      ).run();

      const renamed = await harness.goals.updateGoal('legacy_mark', { title: 'Marca preservada' });

      expect(renamed.title).toBe('Marca preservada');
      expect(renamed.status).toBe('ACTIVE');
      expect(renamed.completedAt).toBe('2026-11-30T23:00:00.000Z');
      const row = harness.db.prepare("SELECT status, completed_at, completed_local_date FROM goals WHERE id = 'legacy_mark'").get();
      expect(row.status).toBe('ACTIVE');
      expect(row.completed_at).toBe('2026-11-30T23:00:00.000Z');
      expect(row.completed_local_date).toBeNull();
    } finally {
      harness.close();
    }
  });

  const goalFactories: Array<[string, () => { goals: IGoalRepository; close(): void }]> = [
    ['memory', () => ({
      goals: new InMemoryGoalRepository(new InMemorySessionRepository(), () => COMPLETION_INSTANT),
      close: () => {},
    })],
    ['sqlite real', () => {
      const harness = createSqliteHarness(':memory:', () => COMPLETION_INSTANT);
      return { goals: harness.goals, close: () => harness.close() };
    }],
  ];

  describe.each(goalFactories)('explicit completion argument (%s)', (_name, createHarness) => {
    it('preserves a date-only argument as the given civil day and stores a real instant', async () => {
      const harness = createHarness();
      try {
        await harness.goals.createGoal({
          id: 'date_only', title: 'Data apenas', categoryId: 'cat_dev',
          type: 'FIXED_DAILY', targetDurationSec: 1800,
        });

        const completed = await harness.goals.updateStatus('date_only', 'COMPLETED', '2026-11-30');

        expect(completed.completedLocalDate).toBe('2026-11-30');
        expect(completed.completedAt).not.toBe('2026-11-30');
        expect(new Date(completed.completedAt!).toISOString()).toBe(completed.completedAt);
        expect((await harness.goals.findById('date_only'))?.completedLocalDate).toBe('2026-11-30');
      } finally {
        harness.close();
      }
    });

    it.each([
      ['offset instant', '2026-11-30T22:30:00-03:00'],
      ['UTC instant', COMPLETION_ISO],
    ])('normalizes a valid %s to UTC and its local day', async (_label, value) => {
      const harness = createHarness();
      try {
        await harness.goals.createGoal({
          id: 'instant_arg', title: 'Instante normalizado', categoryId: 'cat_dev',
          type: 'FIXED_DAILY', targetDurationSec: 1800,
        });

        const completed = await harness.goals.updateStatus('instant_arg', 'COMPLETED', value);

        expect(completed.completedAt).toBe(COMPLETION_ISO);
        expect(completed.completedLocalDate).toBe('2026-11-30');
      } finally {
        harness.close();
      }
    });

    it.each([
      '2026-11-30Tgarbage',
      '2026-11-30T12:00:00',
      '0000-01-01T00:00:00Z',
      '9999-12-31T23:59:59-11:00',
      '2026-02-30',
      'not-a-date',
    ])(
      'rejects malformed explicit value %s before writing',
      async (value) => {
        const harness = createHarness();
        try {
          await harness.goals.createGoal({
            id: 'malformed_arg', title: 'Instante inválido', categoryId: 'cat_dev',
            type: 'FIXED_DAILY', targetDurationSec: 1800,
          });

          await expect(harness.goals.updateStatus('malformed_arg', 'COMPLETED', value)).rejects.toThrow(/instante/i);
          const persisted = await harness.goals.findById('malformed_arg');
          expect(persisted?.status).toBe('ACTIVE');
          expect(persisted?.completedAt).toBeUndefined();
          expect(persisted?.completedLocalDate).toBeUndefined();
        } finally {
          harness.close();
        }
      }
    );
  });
});