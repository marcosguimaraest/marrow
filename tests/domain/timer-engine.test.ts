import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TimerEngine } from '../../src/domain/timer-engine';

describe('TimerEngine (TDD)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should initialize with IDLE status and zero elapsed time', () => {
    const timer = new TimerEngine({ durationSec: 2700 }); // 45 min
    expect(timer.status).toBe('IDLE');
    expect(timer.remainingSec).toBe(2700);
    expect(timer.elapsedSec).toBe(0);
    expect(timer.isRunning).toBe(false);
    expect(timer.isPaused).toBe(false);
  });

  it('should transition to RUNNING and tick every second', () => {
    const onTick = vi.fn();
    const timer = new TimerEngine({ durationSec: 10, onTick });

    timer.start();
    expect(timer.status).toBe('RUNNING');
    expect(timer.isRunning).toBe(true);

    vi.advanceTimersByTime(3000); // 3 seconds
    expect(onTick).toHaveBeenCalledTimes(3);
    expect(timer.remainingSec).toBe(7);
    expect(timer.elapsedSec).toBe(3);
  });

  it('should pause and freeze countdown', () => {
    const onTick = vi.fn();
    const timer = new TimerEngine({ durationSec: 10, onTick });

    timer.start();
    vi.advanceTimersByTime(2000); // 2s elapsed
    expect(timer.remainingSec).toBe(8);

    timer.pause();
    expect(timer.status).toBe('PAUSED');
    expect(timer.isPaused).toBe(true);
    expect(timer.isRunning).toBe(false);

    vi.advanceTimersByTime(5000); // 5s pass while paused
    expect(onTick).toHaveBeenCalledTimes(2);
    expect(timer.remainingSec).toBe(8); // still 8
  });

  it('should resume countdown after pause', () => {
    const timer = new TimerEngine({ durationSec: 10 });
    timer.start();
    vi.advanceTimersByTime(2000);
    timer.pause();
    vi.advanceTimersByTime(3000);
    timer.resume();

    expect(timer.status).toBe('RUNNING');
    vi.advanceTimersByTime(1000);
    expect(timer.remainingSec).toBe(7);
    expect(timer.elapsedSec).toBe(3);
  });

  it('should trigger onComplete and transition to COMPLETED when time expires', () => {
    const onComplete = vi.fn();
    const timer = new TimerEngine({ durationSec: 3, onComplete });

    timer.start();
    vi.advanceTimersByTime(3000);

    expect(timer.status).toBe('COMPLETED');
    expect(timer.remainingSec).toBe(0);
    expect(timer.elapsedSec).toBe(3);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(timer.isRunning).toBe(false);
  });

  it('should reset properly to initial state', () => {
    const timer = new TimerEngine({ durationSec: 60 });
    timer.start();
    vi.advanceTimersByTime(15000);
    timer.reset();

    expect(timer.status).toBe('IDLE');
    expect(timer.remainingSec).toBe(60);
    expect(timer.elapsedSec).toBe(0);
    expect(timer.isRunning).toBe(false);
  });

  it('should allow setting a new duration dynamically', () => {
    const timer = new TimerEngine({ durationSec: 60 });
    timer.setDuration(1800); // 30 min
    expect(timer.totalSec).toBe(1800);
    expect(timer.remainingSec).toBe(1800);
  });

  it('should not leak or duplicate intervals when start() is called repeatedly', () => {
    const onTick = vi.fn();
    const timer = new TimerEngine({ durationSec: 10, onTick });

    timer.start();
    timer.start(); // Redundant start calls
    timer.start();

    vi.advanceTimersByTime(2000);
    expect(onTick).toHaveBeenCalledTimes(2); // Exactly 2 ticks, not 6
  });

  it('should immediately stop any running interval on destroy()', () => {
    const onTick = vi.fn();
    const timer = new TimerEngine({ durationSec: 10, onTick });

    timer.start();
    vi.advanceTimersByTime(2000);
    expect(onTick).toHaveBeenCalledTimes(2);

    timer.destroy();
    vi.advanceTimersByTime(5000);
    expect(onTick).toHaveBeenCalledTimes(2); // No further ticks
    expect(timer.isRunning).toBe(false);
  });
});
