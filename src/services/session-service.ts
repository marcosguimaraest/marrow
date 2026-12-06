import type { Session, CreateSessionParams } from '../domain/session';
import type { ISessionRepository } from '../domain/session-repository';
import type { IAudioService } from '../domain/audio-service';
import type { INotificationService } from '../domain/notification-service';
import { TimerEngine } from '../domain/timer-engine';
import { getLocalDateString } from '../domain/date-utils';

export type PauseMode = 'defined' | 'arbitrary';

export interface PauseParams {
  mode: PauseMode;
  durationMin?: number;
}

export interface SessionServiceDependencies {
  repository: ISessionRepository;
  audioService: IAudioService;
  notificationService: INotificationService;
  onSessionCompleted?: (session: Session) => void | Promise<void>;
  getCurrentDate?: () => string;
  getCurrentISO?: () => string;
}

export class SessionService {
  private repository: ISessionRepository;
  private audioService: IAudioService;
  private notificationService: INotificationService;
  private onSessionCompleted?: (session: Session) => void | Promise<void>;
  private getCurrentDate: () => string;
  private getCurrentISO: () => string;

  private _activeSession: Session | null = null;
  private _focusTimer: TimerEngine | null = null;

  // Pause state
  private _isPaused: boolean = false;
  private _pauseMode: PauseMode = 'defined';
  private _pauseElapsedSec: number = 0;
  private _pauseRemainingSec: number = 0;
  // The widget reads elapsed time from the current pause's start even if
  // callbacks were delayed. The ledger and in-app countdown count ticks.
  private _pauseStartedAtMs: number | null = null;
  private _lastPauseElapsedSec: number = 0;
  private _pauseIntervalId: ReturnType<typeof setInterval> | null = null;

  private _isCompleted: boolean = false;

  private _listeners: Set<() => void> = new Set();

  constructor(deps: SessionServiceDependencies) {
    this.repository = deps.repository;
    this.audioService = deps.audioService;
    this.notificationService = deps.notificationService;
    this.onSessionCompleted = deps.onSessionCompleted;
    this.getCurrentDate =
      deps.getCurrentDate ?? (() => getLocalDateString());
    this.getCurrentISO = deps.getCurrentISO ?? (() => new Date().toISOString());
  }

  get activeSession(): Session | null {
    return this._activeSession ? { ...this._activeSession } : null;
  }

  get isPaused(): boolean {
    return this._isPaused;
  }

  get isCompleted(): boolean {
    return this._isCompleted;
  }

  get pauseMode(): PauseMode {
    return this._pauseMode;
  }

  get pauseElapsedSec(): number {
    return this._pauseElapsedSec;
  }

  get currentPauseElapsedSec(): number {
    if (this._pauseStartedAtMs === null) return this._lastPauseElapsedSec;
    const elapsedMs = Date.parse(this.getCurrentISO()) - this._pauseStartedAtMs;
    return elapsedMs > 0 ? Math.floor(elapsedMs / 1000) : 0;
  }

  get pauseRemainingSec(): number {
    return this._pauseRemainingSec;
  }

  get focusRemainingSec(): number {
    return this._focusTimer?.remainingSec ?? 0;
  }

  public subscribe(listener: () => void): () => void {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  private notifyChange(): void {
    this._listeners.forEach((l) => l());
  }

  public async startSession(params: CreateSessionParams): Promise<Session> {
    // Limpeza obrigatória de qualquer temporizador ou intervalo de pausa anterior
    if (this._focusTimer) {
      this._focusTimer.destroy();
      this._focusTimer = null;
    }
    this.clearPauseInterval();

    const session: Session = {
      id: crypto.randomUUID ? crypto.randomUUID() : `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      mission: params.mission,
      territory: params.territory,
      plannedDurationSec: params.plannedDurationSec,
      actualFocusSec: 0,
      pauseDurationSec: 0,
      shieldEnabled: params.shieldEnabled ?? true,
      status: 'RUNNING',
      startedAt: this.getCurrentISO(),
      date: this.getCurrentDate(),
      categoryId: params.categoryId,
      subactivityId: params.subactivityId,
      goalId: params.goalId,
    };

    await this.repository.save(session);
    this._activeSession = session;
    this._isPaused = false;
    this._isCompleted = false;
    this._pauseElapsedSec = 0;
    this._pauseRemainingSec = 0;
    this._lastPauseElapsedSec = 0;

    if (session.shieldEnabled) {
      this.audioService.playHonk();
    }

    this._focusTimer = new TimerEngine({
      durationSec: session.plannedDurationSec,
      onTick: (remaining, elapsed) => {
        if (this._activeSession) {
          this._activeSession.actualFocusSec = elapsed;
        }
        this.notifyChange();
      },
      onComplete: () => {
        this.handleTimerComplete();
      },
    });

    this._focusTimer.start();
    this.notifyChange();
    return { ...session };
  }

  public pauseSession(params: PauseParams): void {
    if (!this._activeSession || this._isPaused) return;

    this._isPaused = true;
    this._pauseMode = params.mode;
    this._pauseStartedAtMs = Date.parse(this.getCurrentISO());
    this._focusTimer?.pause();

    if (params.mode === 'defined') {
      const min = params.durationMin ?? 15;
      this._pauseRemainingSec = min * 60;
    } else {
      this._pauseRemainingSec = 0;
    }

    this._pauseIntervalId = setInterval(() => {
      this._pauseElapsedSec += 1;
      if (this._activeSession) {
        this._activeSession.pauseDurationSec += 1;
      }
      if (this._pauseMode === 'defined' && this._pauseRemainingSec > 0) {
        this._pauseRemainingSec -= 1;
        if (this._pauseRemainingSec === 0) {
          this.audioService.playPauseAlert();
        }
      }
      this.notifyChange();
    }, 1000);

    this.notifyChange();
  }

  public resumeSession(): void {
    if (!this._activeSession || !this._isPaused) return;

    this.clearPauseInterval();
    this._isPaused = false;
    this._focusTimer?.resume();
    this.notifyChange();
  }

  public async sealStampEarly(): Promise<Session | null> {
    if (!this._activeSession) return null;

    this.clearPauseInterval();
    this._focusTimer?.destroy();

    const sealedSession: Session = {
      ...this._activeSession,
      status: 'COMPLETED',
      completedAt: this.getCurrentISO(),
    };

    await this.repository.update(sealedSession);
    this.audioService.playTimerComplete();

    this._activeSession = null;
    this._focusTimer = null;
    this._isPaused = false;
    this._isCompleted = false;

    this.notifyChange();
    return sealedSession;
  }

  public async interruptSession(reason?: string): Promise<void> {
    if (!this._activeSession) return;

    this.clearPauseInterval();
    this._focusTimer?.destroy();

    const interruptedSession: Session = {
      ...this._activeSession,
      status: 'INTERRUPTED',
      notes: reason,
      completedAt: this.getCurrentISO(),
    };

    await this.repository.update(interruptedSession);
    this._activeSession = null;
    this._focusTimer = null;
    this._isPaused = false;
    this._isCompleted = false;

    this.notifyChange();
  }

  public async resumeInterruptedSession(sessionId: string): Promise<Session> {
    const session = await this.repository.findById(sessionId);
    if (!session) {
      throw new Error(`Sessão ${sessionId} não encontrada`);
    }

    if (session.date !== this.getCurrentDate()) {
      throw new Error('Apenas sessões do dia atual podem ser retomadas');
    }

    // Limpeza obrigatória de qualquer temporizador anterior
    if (this._focusTimer) {
      this._focusTimer.destroy();
      this._focusTimer = null;
    }
    this.clearPauseInterval();

    const remainingFocus = Math.max(
      10,
      session.plannedDurationSec - session.actualFocusSec
    );

    const resumedSession: Session = {
      ...session,
      status: 'RUNNING',
    };

    await this.repository.update(resumedSession);
    this._activeSession = resumedSession;
    this._isPaused = false;
    this._isCompleted = false;
    this._lastPauseElapsedSec = 0;

    this._focusTimer = new TimerEngine({
      durationSec: remainingFocus,
      onTick: (_rem, elapsed) => {
        if (this._activeSession) {
          this._activeSession.actualFocusSec = session.actualFocusSec + elapsed;
        }
        this.notifyChange();
      },
      onComplete: () => {
        this.handleTimerComplete();
      },
    });

    this._focusTimer.start();
    this.notifyChange();
    return { ...resumedSession };
  }

  private async handleTimerComplete(): Promise<void> {
    if (!this._activeSession) return;

    this.clearPauseInterval();
    this._focusTimer?.destroy();

    const completedSession: Session = {
      ...this._activeSession,
      actualFocusSec: this._activeSession.plannedDurationSec,
      status: 'COMPLETED',
      completedAt: this.getCurrentISO(),
    };

    await this.repository.update(completedSession);

    this.audioService.playTimerComplete();

    await this.notificationService.notify(
      'Marrow - Bloco Concluído!',
      `O seu bloco de foco em "${completedSession.mission}" terminou com sucesso.`
    );

    this._activeSession = null;
    this._focusTimer = null;
    this._isPaused = false;
    this._isCompleted = true;

    if (this.onSessionCompleted) {
      await this.onSessionCompleted(completedSession);
    }

    this.notifyChange();
  }

  private clearPauseInterval(): void {
    if (this._pauseIntervalId !== null) {
      clearInterval(this._pauseIntervalId);
      this._pauseIntervalId = null;
    }
    if (this._pauseStartedAtMs !== null) {
      this._lastPauseElapsedSec = this.currentPauseElapsedSec;
      this._pauseStartedAtMs = null;
    }
  }
}
