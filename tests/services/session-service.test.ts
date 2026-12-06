import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import type { IAudioService } from '../../src/domain/audio-service';
import type { INotificationService } from '../../src/domain/notification-service';
import { SessionService } from '../../src/services/session-service';

describe('SessionService (TDD)', () => {
  let repository: InMemorySessionRepository;
  let audioService: IAudioService;
  let notificationService: INotificationService;
  let onSessionCompleted: ReturnType<typeof vi.fn>;
  let sessionService: SessionService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-20T14:15:00.000Z'));
    repository = new InMemorySessionRepository();
    audioService = {
      playHonk: vi.fn(),
      playTimerComplete: vi.fn(),
      playPauseAlert: vi.fn(),
    };
    notificationService = {
      notify: vi.fn().mockResolvedValue(undefined),
    };
    onSessionCompleted = vi.fn().mockResolvedValue(undefined);

    sessionService = new SessionService({
      repository,
      audioService,
      notificationService,
      onSessionCompleted,
      getCurrentDate: () => '2026-10-20',
      getCurrentISO: () => new Date().toISOString(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should start a new session, save to repository, and trigger HONK audio', async () => {
    const session = await sessionService.startSession({
      mission: 'Refatorar módulo de autenticação',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 2700,
      shieldEnabled: true,
    });

    expect(session.id).toBeDefined();
    expect(session.status).toBe('RUNNING');
    expect(session.plannedDurationSec).toBe(2700);
    expect(audioService.playHonk).toHaveBeenCalledTimes(1);

    const saved = await repository.findById(session.id);
    expect(saved).not.toBeNull();
    expect(saved?.status).toBe('RUNNING');
  });

  it('should freeze focus and count pause time when pauseSession is called', async () => {
    await sessionService.startSession({
      mission: 'Estudar arquitetura',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 60,
    });

    // Run focus for 10 seconds
    vi.advanceTimersByTime(10000);

    // Enter defined technical pause (15m)
    sessionService.pauseSession({ mode: 'defined', durationMin: 15 });
    expect(sessionService.isPaused).toBe(true);
    expect(sessionService.activeSession?.actualFocusSec).toBe(10);

    // Advance 5 seconds while in pause
    vi.advanceTimersByTime(5000);
    expect(sessionService.activeSession?.actualFocusSec).toBe(10); // Still 10!
    expect(sessionService.pauseElapsedSec).toBe(5);

    // Resume session
    sessionService.resumeSession();
    expect(sessionService.isPaused).toBe(false);

    // Advance 2 seconds
    vi.advanceTimersByTime(2000);
    expect(sessionService.activeSession?.actualFocusSec).toBe(12);
  });

  it('tracks the current pause elapsed independently from cumulative pause time', async () => {
    await sessionService.startSession({
      mission: 'Pausas técnicas',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 3600,
    });
    expect(sessionService.currentPauseElapsedSec).toBe(0);

    sessionService.pauseSession({ mode: 'defined', durationMin: 1 });
    vi.advanceTimersByTime(5000);
    expect(sessionService.currentPauseElapsedSec).toBe(5);
    expect(sessionService.pauseElapsedSec).toBe(5);

    sessionService.resumeSession();
    vi.advanceTimersByTime(2000);
    expect(sessionService.currentPauseElapsedSec).toBe(5);

    // A second pause starts the current counter over while the cumulative
    // pause time keeps growing for the ledger.
    sessionService.pauseSession({ mode: 'arbitrary' });
    expect(sessionService.currentPauseElapsedSec).toBe(0);
    vi.advanceTimersByTime(3000);
    expect(sessionService.currentPauseElapsedSec).toBe(3);
    expect(sessionService.pauseElapsedSec).toBe(8);
  });

  it('keeps counting the current pause elapsed after a timed pause expires', async () => {
    await sessionService.startSession({
      mission: 'Pausa longa',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 3600,
    });

    sessionService.pauseSession({ mode: 'defined', durationMin: 1 });
    vi.advanceTimersByTime(60000);
    expect(sessionService.pauseRemainingSec).toBe(0);
    expect(sessionService.currentPauseElapsedSec).toBe(60);

    vi.advanceTimersByTime(30000);
    expect(sessionService.pauseRemainingSec).toBe(0);
    expect(sessionService.currentPauseElapsedSec).toBe(90);
    expect(audioService.playPauseAlert).toHaveBeenCalledOnce();
  });

  it('should allow sealing a stamp early at any moment', async () => {
    const session = await sessionService.startSession({
      mission: 'Criar componente brutalist',
      territory: 'CRIACAO_BRUTA',
      plannedDurationSec: 2700,
    });

    // Run for 15 minutes (900 seconds)
    vi.advanceTimersByTime(900000);

    const sealed = await sessionService.sealStampEarly();
    expect(sealed?.status).toBe('COMPLETED');
    expect(sealed?.actualFocusSec).toBe(900);
    expect(audioService.playTimerComplete).toHaveBeenCalledTimes(1);

    const inRepo = await repository.findById(session.id);
    expect(inRepo?.status).toBe('COMPLETED');
    expect(inRepo?.actualFocusSec).toBe(900);
  });

  it('should interrupt session and allow resuming it if it occurred today', async () => {
    const session = await sessionService.startSession({
      mission: 'Escrever documentação',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1000,
    });

    vi.advanceTimersByTime(300000); // 300s
    await sessionService.interruptSession('Reunião de emergência');

    expect(sessionService.activeSession).toBeNull();
    const interrupted = await repository.findById(session.id);
    expect(interrupted?.status).toBe('INTERRUPTED');
    expect(interrupted?.notes).toBe('Reunião de emergência');
    expect(interrupted?.actualFocusSec).toBe(300);

    // Resume interrupted session of today
    const resumed = await sessionService.resumeInterruptedSession(session.id);
    expect(resumed.status).toBe('RUNNING');
    expect(resumed.actualFocusSec).toBe(300);
    expect(sessionService.activeSession?.id).toBe(session.id);
  });

  it('should reject resuming interrupted session from a previous day', async () => {
    const oldSession = {
      id: 'old-session',
      mission: 'Tarefa antiga',
      territory: 'TRABALHO_PROFUNDO' as const,
      plannedDurationSec: 2700,
      actualFocusSec: 1000,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'INTERRUPTED' as const,
      startedAt: '2026-10-18T10:00:00.000Z',
      date: '2026-10-18', // 2 days ago
    };
    await repository.save(oldSession);

    await expect(
      sessionService.resumeInterruptedSession('old-session')
    ).rejects.toThrow('Apenas sessões do dia atual podem ser retomadas');
  });

  it('should notify Windows, play chime, persist COMPLETED in repository, and trigger onSessionCompleted when timer completes naturally', async () => {
    const session = await sessionService.startSession({
      mission: 'Revisão rápida',
      territory: 'OFFLINE_TOTAL',
      plannedDurationSec: 5,
    });

    await vi.advanceTimersByTimeAsync(5000);

    expect(notificationService.notify).toHaveBeenCalledWith(
      'Marrow - Bloco Concluído!',
      'O seu bloco de foco em "Revisão rápida" terminou com sucesso.'
    );
    expect(audioService.playTimerComplete).toHaveBeenCalledTimes(1);
    expect(sessionService.isCompleted).toBe(true);
    expect(sessionService.activeSession).toBeNull();

    const saved = await repository.findById(session.id);
    expect(saved?.status).toBe('COMPLETED');
    expect(saved?.actualFocusSec).toBe(5);
    expect(saved?.completedAt).toBe('2026-10-20T14:15:05.000Z');

    expect(onSessionCompleted).toHaveBeenCalledTimes(1);
    expect(onSessionCompleted).toHaveBeenCalledWith(expect.objectContaining({
      id: session.id,
      status: 'COMPLETED',
      actualFocusSec: 5,
    }));
  });

  it('should use local date by default even when local time is past 21:00', async () => {
    const defaultService = new SessionService({
      repository,
      audioService,
      notificationService,
    });

    // Set system time to 22:30 on Oct 21
    const lateTime = new Date(2026, 9, 21, 22, 30, 0);
    vi.setSystemTime(lateTime);

    const session = await defaultService.startSession({
      mission: 'Trabalho Noturno',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
    });

    expect(session.date).toBe('2026-10-21');

    await defaultService.interruptSession('Pausa para chá');

    // Resuming on the same night (23:15) should succeed
    vi.setSystemTime(new Date(2026, 9, 21, 23, 15, 0));
    const resumed = await defaultService.resumeInterruptedSession(session.id);
    expect(resumed.status).toBe('RUNNING');
  });

  it('should cleanly stop previous timer and pause intervals if startSession is called while another session is running', async () => {
    // Start session 1
    const s1 = await sessionService.startSession({
      mission: 'Primeira Sessão',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1000,
    });

    vi.advanceTimersByTime(5000); // 5s elapsed
    expect(sessionService.activeSession?.id).toBe(s1.id);
    expect(sessionService.activeSession?.actualFocusSec).toBe(5);

    let tickCount = 0;
    sessionService.subscribe(() => {
      tickCount++;
    });

    // Start session 2 without manually closing session 1
    const s2 = await sessionService.startSession({
      mission: 'Segunda Sessão',
      territory: 'CRIACAO_BRUTA',
      plannedDurationSec: 500,
    });

    expect(sessionService.activeSession?.id).toBe(s2.id);
    expect(sessionService.activeSession?.mission).toBe('Segunda Sessão');
    expect(sessionService.activeSession?.actualFocusSec).toBe(0);

    tickCount = 0;
    vi.advanceTimersByTime(3000); // 3s elapsed

    // If session 1 timer was not killed, tickCount would be double (6 notifications instead of 3)
    expect(tickCount).toBe(3);
    expect(sessionService.activeSession?.actualFocusSec).toBe(3);
    expect(sessionService.focusRemainingSec).toBe(497);
  });
});
