// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import KineticClockCluster from '../../../src/components/hub/KineticClockCluster.svelte';
import clockSource from '../../../src/components/hub/KineticClockCluster.svelte?raw';

let component: ReturnType<typeof mount> | undefined;
let target: HTMLDivElement;

function render(props: Record<string, unknown> = {}) {
  target = document.createElement('div');
  document.body.append(target);
  component = mount(KineticClockCluster, { target, props });
  return target;
}

afterEach(async () => {
  if (component) await unmount(component);
  component = undefined;
  target?.remove();
});

function button() {
  return target.querySelector<HTMLButtonElement>('button');
}

function ring() {
  return target.querySelector<SVGCircleElement>('[data-testid="clock-outer-ring"]')!;
}

describe('KineticClockCluster (Pure Presentational)', () => {
  it('renders time display, mode label and calibration circles', () => {
    const el = render({ formattedTime: '25:00', modeLabel: 'POMODORO 25' });

    const display = el.querySelector('[data-testid="timer-display"]');
    expect(display?.textContent?.trim()).toBe('25:00');
    expect(el.textContent).toContain('POMODORO 25');

    expect(el.querySelectorAll('circle').length).toBeGreaterThanOrEqual(3);
    expect(el.querySelectorAll('svg line')).toHaveLength(4);
  });

  it('stays passive and still when no activation callback is provided', () => {
    const el = render({ formattedTime: '45:00' });

    expect(el.querySelector('button')).toBeNull();
    expect(ring().classList.contains('clock-ring--active')).toBe(false);
    expect(ring().classList.contains('clock-ring--paused')).toBe(false);
    expect(ring().getAttribute('style')).toBeNull();
  });

  it('uses a native button named Iniciar foco in the ready state', () => {
    const onActivate = vi.fn();
    const el = render({ state: 'ready', onActivate });

    const control = el.querySelector('button')!;
    expect(control.type).toBe('button');
    expect(control.getAttribute('aria-label')).toBe('Iniciar foco');
    expect(control.disabled).toBe(false);
    control.click();
    expect(onActivate).toHaveBeenCalledOnce();
  });

  it('names the same control Pausar foco and spins the outer ring while focusing', () => {
    const onActivate = vi.fn();
    const el = render({ state: 'focusing', sessionId: 'session-1', onActivate });

    const control = el.querySelector('button')!;
    expect(control.getAttribute('aria-label')).toBe('Pausar foco');
    expect(ring().classList.contains('clock-ring--active')).toBe(true);
    expect(ring().classList.contains('clock-ring--paused')).toBe(false);
    expect(ring().getAttribute('style')).toBeNull();
    control.click();
    expect(onActivate).toHaveBeenCalledOnce();
  });

  it('names the control Retomar foco and pauses the ring while paused', () => {
    const onActivate = vi.fn();
    const el = render({ state: 'paused', sessionId: 'session-1', onActivate });

    expect(el.querySelector('button')!.getAttribute('aria-label')).toBe('Retomar foco');
    expect(ring().classList.contains('clock-ring--paused')).toBe(true);
    expect(ring().classList.contains('clock-ring--active')).toBe(false);
    expect(ring().getAttribute('style')).toBeNull();
  });

  it('keeps native disabled while the hub is unavailable or uninitialized', () => {
    const onActivate = vi.fn();
    const el = render({ state: 'ready', disabled: true, onActivate });

    const control = el.querySelector('button')!;
    expect(control.disabled).toBe(true);
    expect(control.getAttribute('aria-disabled')).toBeNull();
    control.click();
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('guards activation yet keeps focus while an awaited command is busy', () => {
    const onActivate = vi.fn();
    const el = render({ state: 'focusing', sessionId: 'session-1', busy: true, onActivate });

    const control = el.querySelector('button')!;
    // aria-disabled instead of native disabled: the button still takes focus.
    expect(control.disabled).toBe(false);
    expect(control.getAttribute('aria-disabled')).toBe('true');
    expect(control.getAttribute('aria-label')).toBe('Pausar foco');
    expect(control.querySelector('.clock-cue')?.textContent).toBe('CLIQUE PARA PAUSAR');

    control.focus();
    expect(document.activeElement).toBe(control);

    control.click();
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('keeps digits and crosshairs fixed outside the animated ring', () => {
    const el = render({ state: 'focusing', sessionId: 'session-1', onActivate: vi.fn(), formattedTime: '31:20' });

    expect(ring().tagName.toLowerCase()).toBe('circle');
    expect(el.querySelector('[data-testid="timer-display"]')?.textContent?.trim()).toBe('31:20');
    expect(ring().contains(el.querySelector('[data-testid="timer-display"]'))).toBe(false);
  });

  it('describes the control with the readable countdown and mode', () => {
    const el = render({ state: 'focusing', sessionId: 'session-1', onActivate: vi.fn(), formattedTime: '12:34', modeLabel: 'FOCO ATIVO' });

    const descriptionId = el.querySelector('button')!.getAttribute('aria-describedby')!;
    expect(document.getElementById(descriptionId)?.textContent).toContain('12:34');
    expect(document.getElementById(descriptionId)?.textContent).toContain('FOCO ATIVO');
  });

  it('drives the spin through a shared component class that pauses and respects reduced motion', () => {
    render({ state: 'focusing', sessionId: 'session-1', onActivate: vi.fn() });

    // The animation lives in CSS so Svelte scopes animation-name with the
    // keyframes; the element only carries the state class, never inline names.
    expect(ring().classList.contains('clock-ring--active')).toBe(true);
    expect(ring().getAttribute('style')).toBeNull();

    expect(clockSource).toMatch(/\.clock-ring--active,\s*\.clock-ring--paused\s*\{[\s\S]*animation-name:\s*clock-ring-spin/);
    expect(clockSource).toMatch(/animation-duration:\s*60s/);
    expect(clockSource).toMatch(/animation-timing-function:\s*linear/);
    expect(clockSource).toMatch(/animation-iteration-count:\s*infinite/);
    expect(clockSource).toMatch(/\.clock-ring--paused\s*\{\s*animation-play-state:\s*paused/);

    expect(clockSource).toMatch(/@keyframes clock-ring-spin[\s\S]*rotate\(360deg\)/);
    expect(clockSource).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
  });
});
