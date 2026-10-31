export type TimerEngineStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETED';

export interface TimerEngineOptions {
  durationSec: number;
  onTick?: (remainingSec: number, elapsedSec: number) => void;
  onComplete?: () => void;
}

export class TimerEngine {
  private _status: TimerEngineStatus = 'IDLE';
  private _totalSec: number;
  private _remainingSec: number;
  private _elapsedSec: number = 0;
  private _intervalId: ReturnType<typeof setInterval> | null = null;
  private _onTick?: (remainingSec: number, elapsedSec: number) => void;
  private _onComplete?: () => void;

  constructor(options: TimerEngineOptions) {
    this._totalSec = options.durationSec;
    this._remainingSec = options.durationSec;
    this._onTick = options.onTick;
    this._onComplete = options.onComplete;
  }

  get status(): TimerEngineStatus {
    return this._status;
  }

  get totalSec(): number {
    return this._totalSec;
  }

  get remainingSec(): number {
    return this._remainingSec;
  }

  get elapsedSec(): number {
    return this._elapsedSec;
  }

  get isRunning(): boolean {
    return this._status === 'RUNNING';
  }

  get isPaused(): boolean {
    return this._status === 'PAUSED';
  }

  public setDuration(newDurationSec: number): void {
    if (this._status === 'RUNNING') {
      this.pause();
    }
    this._totalSec = newDurationSec;
    this._remainingSec = newDurationSec;
    this._elapsedSec = 0;
  }

  public start(): void {
    if (this._status === 'RUNNING') return;
    this._status = 'RUNNING';
    this.startInterval();
  }

  public pause(): void {
    if (this._status !== 'RUNNING') return;
    this._status = 'PAUSED';
    this.clearInterval();
  }

  public resume(): void {
    if (this._status !== 'PAUSED') return;
    this._status = 'RUNNING';
    this.startInterval();
  }

  public reset(): void {
    this.clearInterval();
    this._status = 'IDLE';
    this._remainingSec = this._totalSec;
    this._elapsedSec = 0;
  }

  public destroy(): void {
    this.clearInterval();
    this._status = 'IDLE';
    this._onTick = undefined;
    this._onComplete = undefined;
  }

  private startInterval(): void {
    this.clearInterval();
    this._intervalId = setInterval(() => {
      this.tick();
    }, 1000);
  }

  private tick(): void {
    if (this._remainingSec > 1) {
      this._remainingSec -= 1;
      this._elapsedSec += 1;
      this._onTick?.(this._remainingSec, this._elapsedSec);
    } else {
      this._remainingSec = 0;
      this._elapsedSec += 1;
      this.clearInterval();
      this._status = 'COMPLETED';
      this._onTick?.(this._remainingSec, this._elapsedSec);
      this._onComplete?.();
    }
  }

  private clearInterval(): void {
    if (this._intervalId !== null) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }
}
