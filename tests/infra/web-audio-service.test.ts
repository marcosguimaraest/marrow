import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebAudioService } from '../../src/infra/web-audio-service';

describe('WebAudioService mute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mutes every sound before opening an audio context and allows sound after unmuting', () => {
    const oscillator = { frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    const gain = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() };
    const createOscillator = vi.fn(() => oscillator);
    const AudioContext = vi.fn(function () { return { state: 'running', currentTime: 0, createOscillator, createGain: () => gain }; });
    vi.stubGlobal('AudioContext', AudioContext);
    const service = new WebAudioService();
    expect(service.isMuted()).toBe(false);
    expect(service.toggleMuted()).toBe(true);
    service.playHonk();
    service.playTimerComplete();
    service.playPauseAlert();
    expect(AudioContext).not.toHaveBeenCalled();
    expect(service.toggleMuted()).toBe(false);
    service.playHonk();
    service.playTimerComplete();
    service.playPauseAlert();
    expect(AudioContext).toHaveBeenCalledTimes(1);
    expect(createOscillator).toHaveBeenCalledTimes(6);
    service.toggleMuted();
    service.playHonk();
    expect(createOscillator).toHaveBeenCalledTimes(6);
  });

  it('handles an unavailable or restricted audio context without throwing', () => {
    vi.stubGlobal('AudioContext', vi.fn(function () { throw new Error('restricted'); }));
    const service = new WebAudioService();
    expect(() => service.playHonk()).not.toThrow();
    expect(() => service.playTimerComplete()).not.toThrow();
    expect(() => service.playPauseAlert()).not.toThrow();
  });
});
