import { describe, it, expect, beforeEach } from 'vitest';
import type { Session } from '../domain/session';
import { InMemorySessionRepository } from './in-memory-session-repository';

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
