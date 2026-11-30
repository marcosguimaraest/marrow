// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteSessionRepository } from './sqlite-session-repository';
import type { Session } from '../domain/session';

describe('SqliteSessionRepository - Date Reconciliation (TDD)', () => {
  let repository: SqliteSessionRepository;

  beforeEach(() => {
    repository = new SqliteSessionRepository();
  });

  it('should reconcile legacy sessions where date was saved in UTC instead of local date (memory fallback)', async () => {
    // Session started at 21:30 local time (UTC-3) on Oct 20th.
    // In UTC, its startedAt is 2026-10-21T00:30:00.000Z.
    // Due to the previous bug, date was saved as '2026-10-21'.
    const legacySession: Session = {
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
    };

    await repository.save(legacySession);

    // Run reconciliation
    const reconciledCount = await repository.reconcileDates();
    expect(reconciledCount).toBe(1);

    // After reconciliation, fetching sessions for Oct 20 should include this session
    const oct20Sessions = await repository.findTodaySessions('2026-10-20');
    expect(oct20Sessions.some((s) => s.id === 'legacy-sess-1')).toBe(true);

    // Fetching for Oct 21 should NOT include it anymore
    const oct21Sessions = await repository.findTodaySessions('2026-10-21');
    expect(oct21Sessions.some((s) => s.id === 'legacy-sess-1')).toBe(false);
  });

  it('should reconcile sessions with a mock SQLite database instance', async () => {
    const executedUpdates: { sql: string; params: any[] }[] = [];
    const mockDb = {
      select: async () => [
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
      ],
      execute: async (sql: string, params: any[]) => {
        executedUpdates.push({ sql, params });
      },
    };

    const count = await repository.reconcileDates(mockDb);
    expect(count).toBe(1);
    expect(executedUpdates).toHaveLength(1);
    expect(executedUpdates[0].params).toEqual(['2026-10-20', 'sqlite-sess-1']);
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
