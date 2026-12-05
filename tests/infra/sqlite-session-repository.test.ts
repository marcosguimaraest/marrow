// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import { SqliteSessionRepository } from '../../src/infra/sqlite-session-repository';
import { CREATE_SESSIONS_TABLE_SQL } from '../../src/infra/sqlite-schema';
import type { Session } from '../../src/domain/session';

function installLocalStorage(): Map<string, string> {
  const backing = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => { backing.set(key, String(value)); },
    removeItem: (key: string) => { backing.delete(key); },
    clear: () => { backing.clear(); },
    key: (index: number) => Array.from(backing.keys())[index] ?? null,
    get length() { return backing.size; },
  };
  return backing;
}

describe('SqliteSessionRepository - Date Reconciliation (TDD)', () => {
  const nodeProcess = (globalThis as any).process;
  const ORIGINAL_TZ = nodeProcess.env.TZ;
  let repository: SqliteSessionRepository;

  beforeAll(() => {
    nodeProcess.env.TZ = 'America/Sao_Paulo';
  });

  afterAll(() => {
    if (ORIGINAL_TZ === undefined) delete nodeProcess.env.TZ;
    else nodeProcess.env.TZ = ORIGINAL_TZ;
  });

  beforeEach(() => {
    repository = new SqliteSessionRepository();
  });

  it('should reconcile legacy sessions where date was saved in UTC instead of local date (memory fallback)', async () => {
    // Session started at 21:30 local time (UTC-3) on Oct 20th.
    // In UTC, its startedAt is 2026-10-21T00:30:00.000Z.
    // Due to the previous bug, date was saved as '2026-10-21'.
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([{
      id: 'legacy-sess-1',
      mission: 'Sessão Noturna',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 2700,
      actualFocusSec: 2700,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T00:30:00.000Z',
      date: '2026-10-21', // Wrong date recorded by UTC
    } satisfies Session]));

    try {
      // The first normal read performs the one-time reconciliation.
      const oct20Sessions = await repository.findTodaySessions('2026-10-20');
      expect(oct20Sessions.some((s) => s.id === 'legacy-sess-1')).toBe(true);

      // Fetching for Oct 21 should NOT include it anymore
      const oct21Sessions = await repository.findTodaySessions('2026-10-21');
      expect(oct21Sessions.some((s) => s.id === 'legacy-sess-1')).toBe(false);
    } finally {
      delete (globalThis as any).localStorage;
    }
  });

  it('should reconcile legacy sessions once through a stateful SQLite adapter', async () => {
    const rows = [
      {
        id: 'sqlite-sess-1',
        started_at: '2026-10-21T00:30:00.000Z',
        date: '2026-10-21',
      },
      {
        id: 'sqlite-sess-2',
        started_at: '2026-10-21T15:00:00.000Z',
        date: '2026-10-21',
      },
    ];
    const migrations = new Set<string>();
    const executedUpdates: { sql: string; params: any[] }[] = [];
    const mockDb = {
      select: async (sql: string, params: any[] = []) => {
        if (sql.includes('marrow_migrations')) {
          return migrations.has(params[0]) ? [{ key: params[0] }] : [];
        }
        return rows;
      },
      execute: async (sql: string, params: any[] = []) => {
        if (sql.includes('INSERT OR IGNORE INTO marrow_migrations')) {
          migrations.add(params[0]);
          return;
        }
        if (sql.startsWith('UPDATE sessions')) {
          executedUpdates.push({ sql, params });
          const row = rows.find((candidate) => candidate.id === params[1]);
          if (row) row.date = params[0];
        }
      },
    };

    const count = await repository.reconcileDates(mockDb);
    expect(count).toBe(1);
    expect(executedUpdates).toHaveLength(1);
    expect(executedUpdates[0].params).toEqual(['2026-10-20', 'sqlite-sess-1']);

    // A second startup must not rewrite the already-migrated rows.
    expect(await repository.reconcileDates(mockDb)).toBe(0);
    expect(executedUpdates).toHaveLength(1);
  });

  it('should find sessions by goal ids through the SQLite adapter, bound and without duplicates', async () => {
    const { DatabaseSync } = (globalThis as any).process.getBuiltinModule('node:sqlite');
    const raw = new DatabaseSync(':memory:');
    const bind = (sql: string) => sql.replace(/\$(\d+)/g, '?');
    const db = {
      execute: async (sql: string, params: unknown[] = []) => {
        if (params.length) raw.prepare(bind(sql)).run(...(params as never[]));
        else raw.exec(sql);
      },
      select: async (sql: string, params: unknown[] = []) =>
        raw.prepare(bind(sql)).all(...(params as never[])),
    };
    const repositoryWithDb = new SqliteSessionRepository(async () => db);
    const base: Session = {
      id: 'sqlite-goal-early',
      mission: 'Sessão ligada cedo',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 600,
      actualFocusSec: 600,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-19T12:00:00.000Z',
      date: '2026-10-19',
      goalId: 'goal-1',
    };
    await repositoryWithDb.save(base);
    await repositoryWithDb.save({ ...base, id: 'sqlite-goal-late', startedAt: '2026-10-20T12:00:00.000Z', date: '2026-10-20' });
    await repositoryWithDb.save({ ...base, id: 'sqlite-other-goal', goalId: 'goal-2' });
    await repositoryWithDb.save({ ...base, id: 'sqlite-unlinked', goalId: undefined });

    try {
      const sessions = await repositoryWithDb.findByGoalIds(['goal-1', 'goal-1', 'missing']);
      expect(sessions.map(session => session.id)).toEqual(['sqlite-goal-early', 'sqlite-goal-late']);
      expect(await repositoryWithDb.findByGoalIds([])).toEqual([]);
    } finally {
      raw.close();
    }
  });

  it('should find all sessions across multiple dates', async () => {
    const session1: Session = {
      id: 'sess-1',
      mission: 'Sessão 1',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
      actualFocusSec: 1800,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-18T10:00:00.000Z',
      date: '2026-10-18',
    };
    const session2: Session = {
      ...session1,
      id: 'sess-2',
      startedAt: '2026-10-19T10:00:00.000Z',
      date: '2026-10-19',
    };

    await repository.save(session1);
    await repository.save(session2);

    const all = await repository.findAll();
    expect(all).toHaveLength(2);
    expect(all.map((s) => s.id)).toEqual(['sess-1', 'sess-2']);
  });
});

/**
 * Finding 4: a session correctly partitioned on its local civil day must keep
 * that partition when the repository is reopened after the host timezone
 * changes. Only legacy rows that still carry the old UTC date signature can be
 * reconciled, and that reconciliation must happen exactly once.
 */
describe('SqliteSessionRepository - local date partitions across restarts', () => {
  const nodeProcess = (globalThis as any).process;
  const ORIGINAL_TZ = nodeProcess.env.TZ;
  const { mkdtempSync, rmSync } = nodeProcess.getBuiltinModule('node:fs');
  const { tmpdir } = nodeProcess.getBuiltinModule('node:os');
  const { join } = nodeProcess.getBuiltinModule('node:path');

  let tempDir: string;

  function setTimeZone(timeZone: string): void {
    nodeProcess.env.TZ = timeZone;
  }

  function restoreTimeZone(): void {
    if (ORIGINAL_TZ === undefined) delete nodeProcess.env.TZ;
    else nodeProcess.env.TZ = ORIGINAL_TZ;
  }

  function openFileDatabase(path: string) {
    const { DatabaseSync } = nodeProcess.getBuiltinModule('node:sqlite');
    const raw = new DatabaseSync(path);
    const bind = (sql: string) => sql.replace(/\$(\d+)/g, '?');
    return {
      db: {
        execute: async (sql: string, params: unknown[] = []) => {
          if (params.length) raw.prepare(bind(sql)).run(...(params as never[]));
          else raw.exec(sql);
        },
        select: async (sql: string, params: unknown[] = []) =>
          raw.prepare(bind(sql)).all(...(params as never[])) as unknown[],
      },
      close: () => raw.close(),
    };
  }

  function correctLocalSession(id: string): Session {
    // 23:30 on 2026-11-30 in America/Sao_Paulo is already 2026-12-01 in UTC.
    return {
      id,
      mission: 'Sessão noturna corretamente particionada',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 600,
      actualFocusSec: 600,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-12-01T02:30:00.000Z',
      completedAt: '2026-12-01T02:40:00.000Z',
      date: '2026-11-30',
      goalId: 'goal_daily_partition',
      categoryId: 'cat_dev',
    };
  }

  function legacyUtcSession(id: string): Session {
    // 21:30 on 2026-10-20 in America/Sao_Paulo is 2026-10-21 in UTC.
    return {
      id,
      mission: 'Sessão legada salva em UTC',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 2700,
      actualFocusSec: 2700,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T00:30:00.000Z',
      date: '2026-10-21',
      categoryId: 'cat_dev',
    };
  }

  function unlinkedDaytimeSession(id: string): Session {
    // 10:00 on 2026-11-30 in Sao Paulo is 13:00 UTC: the local and UTC civil
    // days coincide, so the old reconciliation would re-date it after travel.
    return {
      id,
      mission: 'Sessão nova sem meta',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 600,
      actualFocusSec: 300,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-11-30T13:00:00.000Z',
      completedAt: '2026-11-30T13:05:00.000Z',
      date: '2026-11-30',
      categoryId: 'cat_dev',
    };
  }

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'marrow-sessions-'));
  });

  afterEach(() => {
    restoreTimeZone();
    delete (globalThis as any).localStorage;
    try {
      rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Windows keeps SQLite files locked until the native handle is collected.
    }
  });

  it('keeps a correctly stored local partition in real SQLite after reopening in another timezone', async () => {
    const dbPath = join(tempDir, 'marrow.db');

    setTimeZone('America/Sao_Paulo');
    const first = openFileDatabase(dbPath);
    const firstRepository = new SqliteSessionRepository(async () => first.db);
    await firstRepository.save(correctLocalSession('tz-safe-sqlite'));
    first.close();

    setTimeZone('UTC');
    const second = openFileDatabase(dbPath);
    const secondRepository = new SqliteSessionRepository(async () => second.db);
    const loaded = await secondRepository.findById('tz-safe-sqlite');

    expect(loaded?.date).toBe('2026-11-30');
    expect(loaded?.actualFocusSec).toBe(600);
    expect((await secondRepository.findTodaySessions('2026-11-30')).map((session) => session.id))
      .toEqual(['tz-safe-sqlite']);
    expect(await secondRepository.findTodaySessions('2026-12-01')).toEqual([]);
    second.close();
  });

  it('keeps a daytime local partition when a later restart moves east across the date line', async () => {
    const dbPath = join(tempDir, 'daytime.db');

    setTimeZone('America/Sao_Paulo');
    const first = openFileDatabase(dbPath);
    const firstRepository = new SqliteSessionRepository(async () => first.db);
    // 10:00 on 2026-11-30 in Sao Paulo is 13:00 UTC: the local and UTC civil
    // days coincide, the ambiguous shape that the old startup reconciliation
    // would rewrite after moving to a UTC+13 zone.
    await firstRepository.save({
      ...correctLocalSession('daytime-safe-sqlite'),
      startedAt: '2026-11-30T13:00:00.000Z',
      completedAt: '2026-11-30T13:10:00.000Z',
    });
    first.close();

    setTimeZone('Pacific/Auckland');
    const second = openFileDatabase(dbPath);
    const secondRepository = new SqliteSessionRepository(async () => second.db);
    expect((await secondRepository.findById('daytime-safe-sqlite'))?.date).toBe('2026-11-30');
    second.close();
  });

  it('reconciles a legacy UTC-partitioned SQLite session exactly once', async () => {
    const dbPath = join(tempDir, 'legacy.db');
    const seed = openFileDatabase(dbPath);
    await seed.db.execute(CREATE_SESSIONS_TABLE_SQL);
    await seed.db.execute(
      `INSERT INTO sessions (
        id, mission, territory, planned_duration_sec, actual_focus_sec,
        pause_duration_sec, shield_enabled, status, started_at, date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      ['legacy-utc-sqlite', 'Legado', 'TRABALHO_PROFUNDO', 2700, 2700, 0, 1, 'COMPLETED', '2026-10-21T00:30:00.000Z', '2026-10-21']
    );
    seed.close();

    setTimeZone('America/Sao_Paulo');
    const first = openFileDatabase(dbPath);
    const firstRepository = new SqliteSessionRepository(async () => first.db);
    expect((await firstRepository.findById('legacy-utc-sqlite'))?.date).toBe('2026-10-20');
    first.close();

    setTimeZone('UTC');
    const second = openFileDatabase(dbPath);
    const secondRepository = new SqliteSessionRepository(async () => second.db);
    const loaded = await secondRepository.findById('legacy-utc-sqlite');
    expect(loaded?.date).toBe('2026-10-20');
    expect(loaded?.actualFocusSec).toBe(2700);
    second.close();
  });

  it('keeps a correctly stored local partition in the memory fallback across a restart and timezone change', async () => {
    installLocalStorage();
    setTimeZone('America/Sao_Paulo');
    const firstRepository = new SqliteSessionRepository();
    await firstRepository.save(correctLocalSession('tz-safe-memory'));
    expect(await firstRepository.reconcileDates()).toBe(0);

    setTimeZone('UTC');
    const secondRepository = new SqliteSessionRepository();
    expect(await secondRepository.reconcileDates()).toBe(0);
    expect((await secondRepository.findById('tz-safe-memory'))?.date).toBe('2026-11-30');
    expect((await secondRepository.findById('tz-safe-memory'))?.actualFocusSec).toBe(600);
  });

  it('reconciles a legacy UTC-partitioned fallback session exactly once', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('legacy-utc-memory')]));

    setTimeZone('America/Sao_Paulo');
    const firstRepository = new SqliteSessionRepository();
    expect(await firstRepository.reconcileDates()).toBe(1);
    expect((await firstRepository.findById('legacy-utc-memory'))?.date).toBe('2026-10-20');

    setTimeZone('UTC');
    const secondRepository = new SqliteSessionRepository();
    expect(await secondRepository.reconcileDates()).toBe(0);
    const loaded = await secondRepository.findById('legacy-utc-memory');
    expect(loaded?.date).toBe('2026-10-20');
    expect(loaded?.actualFocusSec).toBe(2700);
  });

  it('leaves a goal-linked local partition untouched on the first upgrade run after travel', async () => {
    const dbPath = join(tempDir, 'goal-linked-first-upgrade.db');
    const seed = openFileDatabase(dbPath);
    await seed.db.execute(CREATE_SESSIONS_TABLE_SQL);
    await seed.db.execute('ALTER TABLE sessions ADD COLUMN goal_id TEXT');
    // 13:00 UTC on 2026-11-30 is 10:00 on 2026-11-30 in Sao Paulo, so the
    // correct local partition coincides with the UTC day: the ambiguous shape.
    await seed.db.execute(
      `INSERT INTO sessions (
        id, mission, territory, planned_duration_sec, actual_focus_sec,
        pause_duration_sec, shield_enabled, status, started_at, date, goal_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        'goal-linked-first-upgrade',
        'Sessão com meta',
        'TRABALHO_PROFUNDO',
        600,
        600,
        0,
        1,
        'COMPLETED',
        '2026-11-30T13:00:00.000Z',
        '2026-11-30',
        'goal_daily_partition',
      ]
    );
    await seed.db.execute(
      `INSERT INTO sessions (
        id, mission, territory, planned_duration_sec, actual_focus_sec,
        pause_duration_sec, shield_enabled, status, started_at, date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      ['legacy-no-goal-first-upgrade', 'Legado sem meta', 'TRABALHO_PROFUNDO', 2700, 2700, 0, 1, 'COMPLETED', '2026-10-21T13:00:00.000Z', '2026-10-21']
    );
    seed.close();

    // The migration has never run yet; the first launch happens in Auckland.
    setTimeZone('Pacific/Auckland');
    const first = openFileDatabase(dbPath);
    const firstRepository = new SqliteSessionRepository(async () => first.db);
    const linked = await firstRepository.findById('goal-linked-first-upgrade');
    expect(linked?.date).toBe('2026-11-30');
    expect(linked?.actualFocusSec).toBe(600);
    // Genuine legacy rows without goal linkage are still repaired once.
    expect((await firstRepository.findById('legacy-no-goal-first-upgrade'))?.date).toBe('2026-10-22');
    first.close();

    setTimeZone('UTC');
    const second = openFileDatabase(dbPath);
    const secondRepository = new SqliteSessionRepository(async () => second.db);
    expect((await secondRepository.findById('goal-linked-first-upgrade'))?.date).toBe('2026-11-30');
    second.close();
  });

  it('runs the localStorage date migration on the first normal read without an explicit reconcileDates call', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('lazy-read-legacy')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    const loaded = await repository.findById('lazy-read-legacy');
    expect(loaded?.date).toBe('2026-10-20');
    expect(loaded?.actualFocusSec).toBe(2700);

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted.find((session: Session) => session.id === 'lazy-read-legacy')?.date).toBe('2026-10-20');
    expect(storage.get('marrow_sessions_date_partition_migration_v1')).toBe('1');

    // A new instance in another timezone must not rewrite the repaired partition.
    setTimeZone('UTC');
    const reopened = new SqliteSessionRepository();
    expect((await reopened.findById('lazy-read-legacy'))?.date).toBe('2026-10-20');
  });

  it('migrates persisted legacy sessions before the first fallback write instead of overwriting them', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('lazy-write-legacy')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    await repository.save({
      ...legacyUtcSession('lazy-write-new'),
      id: 'lazy-write-new',
      startedAt: '2026-11-30T13:00:00.000Z',
      date: '2026-11-30',
      actualFocusSec: 120,
    });

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    const legacy = persisted.find((session: Session) => session.id === 'lazy-write-legacy');
    expect(legacy?.date).toBe('2026-10-20');
    expect(legacy?.actualFocusSec).toBe(2700);
    expect(persisted.some((session: Session) => session.id === 'lazy-write-new')).toBe(true);
    expect(storage.get('marrow_sessions_date_partition_migration_v1')).toBe('1');
  });

  it('does not reassign a goal-linked session when the lazy fallback migration first runs after travel', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([{
      ...correctLocalSession('goal-linked-lazy'),
      startedAt: '2026-11-30T13:00:00.000Z',
      completedAt: '2026-11-30T13:10:00.000Z',
    }]));

    setTimeZone('Pacific/Auckland');
    const repository = new SqliteSessionRepository();
    const loaded = await repository.findById('goal-linked-lazy');
    expect(loaded?.date).toBe('2026-11-30');
    expect(loaded?.actualFocusSec).toBe(600);

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted.find((session: Session) => session.id === 'goal-linked-lazy')?.date).toBe('2026-11-30');
  });

  it('does not recursively reinitialize or repeat the fallback migration', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('lazy-idempotent')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    expect((await repository.findAll()).map((session) => session.id)).toEqual(['lazy-idempotent']);
    expect((await repository.findAll()).map((session) => session.id)).toEqual(['lazy-idempotent']);

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted).toHaveLength(1);
    expect(persisted[0].date).toBe('2026-10-20');
  });

  it('hydrates persisted sessions before the first save when the migration marker is already set', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_date_partition_migration_v1', '1');
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('kept-before-save')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    await repository.save(unlinkedDaytimeSession('new-after-marker'));

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted.map((session: Session) => session.id).sort())
      .toEqual(['kept-before-save', 'new-after-marker']);
    expect((await repository.findAll()).map((session) => session.id).sort())
      .toEqual(['kept-before-save', 'new-after-marker']);
  });

  it('hydrates persisted sessions before the first update when the migration marker is already set', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_date_partition_migration_v1', '1');
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('kept-before-update')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    await repository.update({ ...unlinkedDaytimeSession('updated-after-marker'), actualFocusSec: 90 });

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted.map((session: Session) => session.id).sort())
      .toEqual(['kept-before-update', 'updated-after-marker']);
    expect((await repository.findAll()).map((session) => session.id).sort())
      .toEqual(['kept-before-update', 'updated-after-marker']);
  });

  it('keeps unrelated records when repository instances interleave writes', async () => {
    const storage = installLocalStorage();
    setTimeZone('America/Sao_Paulo');
    const first = new SqliteSessionRepository();
    const second = new SqliteSessionRepository();

    await first.save(unlinkedDaytimeSession('interleave-a'));
    await second.save(unlinkedDaytimeSession('interleave-b'));
    await first.update({ ...unlinkedDaytimeSession('interleave-a'), actualFocusSec: 450 });

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted.map((session: Session) => session.id).sort())
      .toEqual(['interleave-a', 'interleave-b']);
    expect(persisted.find((session: Session) => session.id === 'interleave-a')?.actualFocusSec).toBe(450);

    const reopened = new SqliteSessionRepository();
    expect((await reopened.findAll()).map((session) => session.id).sort())
      .toEqual(['interleave-a', 'interleave-b']);
  });

  it('records the migration on empty storage before the first write so a new unlinked session is never re-dated', async () => {
    const storage = installLocalStorage();
    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    await repository.save(unlinkedDaytimeSession('first-write-sao-paulo'));

    expect(storage.get('marrow_sessions_date_partition_migration_v1')).toBe('1');

    setTimeZone('Pacific/Auckland');
    const reopened = new SqliteSessionRepository();
    expect((await reopened.findById('first-write-sao-paulo'))?.date).toBe('2026-11-30');
    expect((await reopened.findAll()).map((session) => session.id)).toEqual(['first-write-sao-paulo']);
  });

  it('preserves the reconciled date on the first update of a legacy session while applying focus and notes', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_backup', JSON.stringify([legacyUtcSession('legacy-first-update')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    // The caller still holds the pre-migration copy (date 2026-10-21).
    await repository.update({
      ...legacyUtcSession('legacy-first-update'),
      actualFocusSec: 1500,
      notes: 'retomada após pausa',
    });

    const loaded = await repository.findById('legacy-first-update');
    expect(loaded?.date).toBe('2026-10-20');
    expect(loaded?.actualFocusSec).toBe(1500);
    expect(loaded?.notes).toBe('retomada após pausa');

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    const stored = persisted.find((session: Session) => session.id === 'legacy-first-update');
    expect(stored?.date).toBe('2026-10-20');
    expect(stored?.actualFocusSec).toBe(1500);
    expect(stored?.notes).toBe('retomada após pausa');
  });

  it('deduplicates persisted records by id when a write merges with storage', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_date_partition_migration_v1', '1');
    const duplicateOld = unlinkedDaytimeSession('duplicate-record');
    const duplicateNew = { ...duplicateOld, actualFocusSec: 900 };
    storage.set('marrow_sessions_backup', JSON.stringify([duplicateOld, duplicateNew]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    await repository.save(unlinkedDaytimeSession('after-duplicate'));

    const persisted = JSON.parse(storage.get('marrow_sessions_backup') ?? '[]');
    expect(persisted.map((session: Session) => session.id).sort())
      .toEqual(['after-duplicate', 'duplicate-record']);
    expect(persisted.find((session: Session) => session.id === 'duplicate-record')?.actualFocusSec).toBe(900);
  });

  it('reflects a record removed from storage instead of resurrecting it in a fresh instance', async () => {
    const storage = installLocalStorage();
    storage.set('marrow_sessions_date_partition_migration_v1', '1');
    storage.set('marrow_sessions_backup', JSON.stringify([unlinkedDaytimeSession('deleted-record')]));

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    expect(await repository.findById('deleted-record')).not.toBeNull();

    storage.delete('marrow_sessions_backup');
    const reopened = new SqliteSessionRepository();
    expect(await reopened.findById('deleted-record')).toBeNull();
  });

  it('completes fallback writes when localStorage rejects the write', async () => {
    (globalThis as any).localStorage = {
      getItem: () => null,
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      get length() { return 0; },
    };

    setTimeZone('America/Sao_Paulo');
    const repository = new SqliteSessionRepository();
    await expect(repository.save(unlinkedDaytimeSession('failed-write'))).resolves.toBeUndefined();
    expect((await repository.findById('failed-write'))?.id).toBe('failed-write');
  });
});
