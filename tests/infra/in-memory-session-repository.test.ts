import { describe, it, expect, beforeEach } from 'vitest';
import type { Session } from '../../src/domain/session';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';

describe('InMemorySessionRepository (TDD)', () => {
  let repository: InMemorySessionRepository;

  beforeEach(() => {
    repository = new InMemorySessionRepository();
  });

  const mockSession: Session = {
    id: 'session-1',
    mission: 'Refatorar módulo de autenticação sem abrir rede social',
    territory: 'TRABALHO_PROFUNDO',
    plannedDurationSec: 2700,
    actualFocusSec: 1800,
    pauseDurationSec: 300,
    shieldEnabled: true,
    status: 'COMPLETED',
    startedAt: '2026-10-20T10:00:00.000Z',
    completedAt: '2026-10-20T10:35:00.000Z',
    date: '2026-10-20',
  };

  it('should save and find session by ID', async () => {
    await repository.save(mockSession);
    const found = await repository.findById('session-1');
    expect(found).toEqual(mockSession);
  });

  it('should return null when session ID does not exist', async () => {
    const found = await repository.findById('non-existent');
    expect(found).toBeNull();
  });

  it('should find all sessions matching given date', async () => {
    const sessionToday1 = { ...mockSession, id: 's-today-1', date: '2026-10-20' };
    const sessionToday2 = { ...mockSession, id: 's-today-2', date: '2026-10-20' };
    const sessionYesterday = { ...mockSession, id: 's-yesterday', date: '2026-10-19' };

    await repository.save(sessionToday1);
    await repository.save(sessionToday2);
    await repository.save(sessionYesterday);

    const todaySessions = await repository.findTodaySessions('2026-10-20');
    expect(todaySessions).toHaveLength(2);
    expect(todaySessions.map((s) => s.id)).toEqual(['s-today-1', 's-today-2']);
  });

  it('should find all sessions across multiple dates', async () => {
    const session1 = { ...mockSession, id: 's-1', date: '2026-10-18' };
    const session2 = { ...mockSession, id: 's-2', date: '2026-10-19' };
    const session3 = { ...mockSession, id: 's-3', date: '2026-10-20' };

    await repository.save(session1);
    await repository.save(session2);
    await repository.save(session3);

    const all = await repository.findAll();
    expect(all).toHaveLength(3);
    expect(all.map((s) => s.id)).toEqual(['s-1', 's-2', 's-3']);
  });

  it('should find sessions for the given goal ids only, in chronological order', async () => {
    const laterGoalSession = { ...mockSession, id: 'goal-later', date: '2026-10-20', startedAt: '2026-10-20T12:00:00.000Z', goalId: 'goal-1' };
    const earlierGoalSession = { ...mockSession, id: 'goal-earlier', date: '2026-10-19', startedAt: '2026-10-19T12:00:00.000Z', goalId: 'goal-1' };
    const otherGoalSession = { ...mockSession, id: 'goal-other', date: '2026-10-20', startedAt: '2026-10-20T09:00:00.000Z', goalId: 'goal-2' };
    const unlinkedSession = { ...mockSession, id: 'unlinked', date: '2026-10-20', startedAt: '2026-10-20T08:00:00.000Z', goalId: undefined };

    await repository.save(laterGoalSession);
    await repository.save(earlierGoalSession);
    await repository.save(otherGoalSession);
    await repository.save(unlinkedSession);

    const sessions = await repository.findByGoalIds(['goal-1', 'missing']);

    expect(sessions.map(session => session.id)).toEqual(['goal-earlier', 'goal-later']);
    expect(await repository.findByGoalIds([])).toEqual([]);
  });

  it('should update an existing session', async () => {
    const activeSession: Session = {
      ...mockSession,
      id: 'active-1',
      status: 'RUNNING',
      actualFocusSec: 0,
    };
    await repository.save(activeSession);

    const updatedSession: Session = {
      ...activeSession,
      status: 'COMPLETED',
      actualFocusSec: 2700,
      completedAt: '2026-10-20T10:45:00.000Z',
    };
    await repository.update(updatedSession);

    const retrieved = await repository.findById('active-1');
    expect(retrieved?.status).toBe('COMPLETED');
    expect(retrieved?.actualFocusSec).toBe(2700);
  });
});
