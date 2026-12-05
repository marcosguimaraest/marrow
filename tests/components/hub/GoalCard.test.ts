// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount, type ComponentProps } from 'svelte';
import type { GoalColorTheme } from '../../../src/domain/goal';
import GoalCard from '../../../src/components/hub/GoalCard.svelte';
import { goalFixture } from '../../../src/components/hub/hub.fixtures';

const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach(fn => fn()));

function render(props: ComponentProps<typeof GoalCard>) {
  const target = document.createElement('div');
  const component = mount(GoalCard, { target, props });
  cleanup.push(() => { void unmount(component); });
  return target;
}

describe('GoalCard', () => {
  it('renders the rich idle card and its category, type and parent milestone pills', () => {
    const target = render({ item: goalFixture(), categoryName: 'CÓDIGO & DEV', milestoneTitle: 'Lançamento' });
    expect(target.textContent).toContain('Construir o Marrow');
    expect(target.textContent).toContain('Um bloco de trabalho deliberado.');
    expect(target.textContent).toContain('CÓDIGO & DEV');
    expect(target.textContent).toContain('CICLO');
    expect(target.textContent).toContain('Lançamento');
    expect(target.textContent).toContain('NÃO INICIADA');
    expect(target.textContent).toContain('0%');
    expect(target.querySelector('[data-progress-layer]')).toBeNull();
    expect(target.querySelector('[aria-pressed]')?.getAttribute('aria-pressed')).toBe('false');
  });

  it.each([
    ['FOREST', 'bg-forest-dark', 'text-surface-bright'],
    ['AMBER', 'bg-amber-gold', 'text-ink-black'],
    ['TERRACOTTA', 'bg-terracotta', 'text-surface-bright'],
    ['INK', 'bg-ink-black', 'text-surface-bright'],
  ] as const)('preserves the solid %s palette and adaptive text at intermediate progress', (colorTheme, background, text) => {
    const target = render({
      item: goalFixture({ colorTheme: colorTheme as GoalColorTheme }, {
        percentage: 35, accumulatedSec: 1260, statusText: 'EM ANDAMENTO', formattedProgress: '21m / 1h',
      }), categoryName: 'DEV', isSelected: true,
    });
    const layer = target.querySelector<HTMLElement>('[data-progress-layer]')!;
    expect(layer.style.clipPath.replaceAll('0px', '0')).toBe('inset(0 65% 0 0)');
    expect(layer.classList.contains(background)).toBe(true);
    expect(layer.classList.contains(text)).toBe(true);
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(target.querySelector('[data-card-face="base"]')?.textContent).toContain('ALVO');
    expect(target.querySelector('[aria-pressed]')?.getAttribute('aria-pressed')).toBe('true');
    expect(target.textContent).toContain('21m / 1h');
  });

  it.each([[-20, 0], [180, 100]])('clamps progress %s to %s', (input, expected) => {
    const target = render({ item: goalFixture({}, { percentage: input, accumulatedSec: 60 }), categoryName: 'DEV' });
    expect(target.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe(String(expected));
    if (expected > 0) expect(target.querySelector<HTMLElement>('[data-progress-layer]')?.style.clipPath.replaceAll('0px', '0')).toBe('inset(0 0% 0 0)');
    else expect(target.querySelector('[data-progress-layer]')).toBeNull();
  });

  it('shows completion and only the actual time reported by the domain', () => {
    const target = render({ item: goalFixture({}, {
      percentage: 100, isCompleted: true, statusText: 'CONCLUÍDA', formattedProgress: '42m',
    }), categoryName: 'DEV' });
    expect(target.querySelector('article')?.classList.contains('bg-forest-dark')).toBe(true);
    expect(target.textContent).toContain('CONCLUÍDA');
    expect(target.textContent).toContain('✓');
    expect(target.textContent).toContain('42m');
    expect(target.textContent).not.toContain('/ 1h');
    expect(target.querySelector('[data-progress-layer]')).toBeNull();
  });

  it('emits selection for click, Enter and Space, consuming the keyboard shortcut', () => {
    const onSelect = vi.fn();
    const target = render({ item: goalFixture(), categoryName: 'DEV', onSelect });
    const select = target.querySelector<HTMLElement>('[aria-pressed]')!;
    select.click();
    for (const key of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      select.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    expect(onSelect.mock.calls).toEqual([['goal-code'], ['goal-code'], ['goal-code']]);
  });

  it('opens the same context callback with right click or the accessible menu button, without selecting', () => {
    const item = goalFixture();
    const onContextMenu = vi.fn();
    const onSelect = vi.fn();
    const target = render({ item, categoryName: 'DEV', onSelect, onContextMenu });
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    target.querySelector('[aria-pressed]')!.dispatchEvent(event);
    expect(onContextMenu).toHaveBeenLastCalledWith(event, item.goal);
    expect(event.defaultPrevented).toBe(true);
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu da meta"]')!.click();
    expect(onContextMenu).toHaveBeenCalledTimes(2);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
