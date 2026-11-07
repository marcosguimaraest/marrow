// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { mount, unmount } from 'svelte';
import KineticClockCluster from './KineticClockCluster.svelte';

describe('KineticClockCluster (Pure Presentational)', () => {
  it('renders time display and mode label', () => {
    const target = document.createElement('div');
    const comp = mount(KineticClockCluster, {
      target,
      props: {
        formattedTime: '25:00',
        modeLabel: 'POMODORO 25',
      },
    });

    const display = target.querySelector('[data-testid="timer-display"]');
    expect(display?.textContent?.trim()).toBe('25:00');
    expect(target.textContent).toContain('POMODORO 25');

    // SVG elements rendered
    const circles = target.querySelectorAll('circle');
    expect(circles.length).toBeGreaterThanOrEqual(3);

    unmount(comp);
  });
});
