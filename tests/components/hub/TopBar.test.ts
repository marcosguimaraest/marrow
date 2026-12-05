// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import TopBar from '../../../src/components/hub/TopBar.svelte';

describe('TopBar (Pure Presentational)', () => {
  it('honors a controlled status and locks all presets for a selected target', () => {
    const target = document.createElement('div');
    const onSelectDuration = vi.fn();
    const comp = mount(TopBar, { target, props: { statusLabel: 'EM PAUSA', durationLocked: true, onSelectDuration } });
    expect(target.textContent).toContain('EM PAUSA');
    target.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(button => {
      expect(button.disabled).toBe(true);
      button.click();
    });
    expect(onSelectDuration).not.toHaveBeenCalled();
    unmount(comp);
  });
  it('renders brand identity and available energy', () => {
    const target = document.createElement('div');
    const comp = mount(TopBar, {
      target,
      props: {
        availableTimeFormatted: '05h 30m RESTANTES',
        selectedDurationMin: 45,
      },
    });

    expect(target.textContent).toContain('MARROW');
    expect(target.textContent).toContain('PRONTO');
    expect(target.textContent).toContain('05h 30m RESTANTES');
    expect(target.textContent).toContain('45 MIN');
    unmount(comp);
  });

  it('triggers onSelectDuration when clicking a duration button', () => {
    const target = document.createElement('div');
    const onSelectDuration = vi.fn();
    const comp = mount(TopBar, {
      target,
      props: {
        selectedDurationMin: 45,
        onSelectDuration,
      },
    });

    const buttons = target.querySelectorAll('.mode-btn');
    expect(buttons.length).toBe(3);

    // Click 90 MIN (index 2)
    (buttons[2] as HTMLButtonElement).click();
    expect(onSelectDuration).toHaveBeenCalledWith(90);

    // Click 25 MIN (index 0)
    (buttons[0] as HTMLButtonElement).click();
    expect(onSelectDuration).toHaveBeenCalledWith(25);

    unmount(comp);
  });

  it('triggers onToggleAudio when clicking audio toggle', () => {
    const target = document.createElement('div');
    const onToggleAudio = vi.fn();
    const comp = mount(TopBar, {
      target,
      props: {
        isMuted: false,
        onToggleAudio,
      },
    });

    const audioBtn = target.querySelector('button[title="Silenciar som"]') as HTMLButtonElement;
    expect(audioBtn).not.toBeNull();
    audioBtn.click();
    expect(onToggleAudio).toHaveBeenCalledTimes(1);

    unmount(comp);
  });
});
