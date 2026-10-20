import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InMemorySessionRepository } from '../infra/in-memory-session-repository';
import { SessionService } from '../services/session-service';
import { createSessionStore } from './session-store';

describe('SessionStore (TDD)', () => {
  let repository: InMemorySessionRepository;
  let service: SessionService;

  beforeEach(() => {
    repository = new InMemorySessionRepository();
    service = new SessionService({
      repository,
      audioService: {
        playHonk: vi.fn(),
        playTimerComplete: vi.fn(),
        playPauseAlert: vi.fn(),
      },
      notificationService: {
        notify: vi.fn().mockResolvedValue(undefined),
      },
      getCurrentDate: () => '2026-10-20',
      getCurrentISO: () => '2026-10-20T14:15:00.000Z',
    });
  });

  it('should create reactive store reflecting active session state', async () => {
    const store = createSessionStore(service);
    let state = store.getSnapshot();
    expect(state.activeSession).toBeNull();
    expect(state.isPaused).toBe(false);

    await store.startSession({
      mission: 'Test Mission',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 2700,
    });

    state = store.getSnapshot();
    expect(state.activeSession?.mission).toBe('Test Mission');
    expect(state.focusRemainingSec).toBe(2700);
  });
});
