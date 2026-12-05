// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount, type ComponentProps } from 'svelte';
import MilestoneCard from '../../../src/components/hub/MilestoneCard.svelte';
import { categoryFixtures, goalFixture, milestoneFixture } from '../../../src/components/hub/hub.fixtures';

const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach(fn => fn()));

function render(props: ComponentProps<typeof MilestoneCard>) {
  const target = document.createElement('div');
  const component = mount(MilestoneCard, { target, props });
  cleanup.push(() => { void unmount(component); });
  return target;
}

describe('MilestoneCard', () => {
  it('renders a bicolor themed header, deadline, counts and accumulated focus', () => {
    const target = render({ item: milestoneFixture({ colorTheme: 'TERRACOTTA' }, [], {
      totalGoalsCount: 5, completedGoalsCount: 2, percentage: 40, formattedAccumulated: '14h 20m',
    }), categoryName: 'CÓDIGO & DEV' });
    expect(target.querySelector('[data-milestone-header]')?.classList.contains('bg-terracotta')).toBe(true);
    expect(target.textContent).toContain('Lançar a nova versão');
    expect(target.textContent).toContain('CÓDIGO & DEV');
    expect(target.textContent).toContain('ATIVO');
    expect(target.querySelector('time')?.dateTime).toBe('2026-11-20');
    expect(target.textContent).toContain('2 / 5 metas');
    expect(target.textContent).toContain('14h 20m');
    expect(target.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('40');
    expect(target.querySelector('[data-goal-id]')).toBeNull();
  });

  it('emits expansion without taking ownership of its controlled expanded prop', () => {
    const onToggleExpand = vi.fn();
    const target = render({ item: milestoneFixture(), categoryName: 'DEV', onToggleExpand });
    target.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    expect(onToggleExpand).toHaveBeenCalledWith('milestone-launch');
    expect(target.querySelector('[aria-expanded]')?.getAttribute('aria-expanded')).toBe('false');
  });

  it('renders expanded GoalCards and isolates child selection, menus and the link action from expansion', () => {
    const child = goalFixture({ milestoneId: 'milestone-launch' });
    const onToggleExpand = vi.fn();
    const onSelectGoal = vi.fn();
    const onContextMenuGoal = vi.fn();
    const onNewGoal = vi.fn();
    const target = render({
      item: milestoneFixture({}, [child]), categoryName: 'DEV', categories: categoryFixtures,
      isExpanded: true, selectedGoalId: child.goal.id, onToggleExpand, onSelectGoal, onContextMenuGoal, onNewGoal,
    });
    expect(target.querySelector('[data-goal-id]')?.textContent).toContain('CÓDIGO & DEV');
    const select = target.querySelector<HTMLElement>('[data-goal-id] [aria-pressed]')!;
    expect(select.getAttribute('aria-pressed')).toBe('true');
    const linkedGoals = target.querySelector<HTMLElement>('[data-linked-goal-scroll]')!;
    expect(linkedGoals.classList.contains('overflow-y-auto')).toBe(true);
    expect(target.querySelector('[data-milestone-header]')?.closest('[data-linked-goal-scroll]')).toBeNull();
    expect(target.querySelector('[data-link-goal]')?.closest('[data-linked-goal-scroll]')).toBeNull();
    expect(linkedGoals.querySelectorAll('[data-goal-id]')).toHaveLength(1);
    select.click();
    select.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu da meta"]')!.click();
    target.querySelector<HTMLButtonElement>('button[data-link-goal]')!.click();
    expect(onSelectGoal).toHaveBeenCalledTimes(2);
    expect(onContextMenuGoal).toHaveBeenCalledWith(expect.any(MouseEvent), child.goal);
    expect(onNewGoal).toHaveBeenCalledWith('milestone-launch');
    expect(onToggleExpand).not.toHaveBeenCalled();
  });

  it('shows a useful empty hierarchy and routes milestone context actions independently', () => {
    const item = milestoneFixture();
    const onContextMenu = vi.fn();
    const onToggleExpand = vi.fn();
    const target = render({ item, categoryName: 'GERAL', isExpanded: true, onContextMenu, onToggleExpand });
    expect(target.textContent).toContain('Nenhuma meta vinculada');
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    target.querySelector('[aria-expanded]')!.dispatchEvent(event);
    expect(onContextMenu).toHaveBeenLastCalledWith(event, item.milestone);
    expect(event.defaultPrevented).toBe(true);
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu do marco"]')!.click();
    expect(onContextMenu).toHaveBeenCalledTimes(2);
    expect(onToggleExpand).not.toHaveBeenCalled();
  });

  it('shows a completed milestone at 100% even when supplied progress is stale', () => {
    const target = render({ item: milestoneFixture({ status: 'COMPLETED', colorTheme: 'AMBER' }, [], { percentage: 20 }), categoryName: 'DEV' });
    expect(target.textContent).toContain('CONCLUÍDO');
    expect(target.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('100');
    expect(target.querySelector('[data-milestone-header]')?.classList.contains('bg-amber-gold')).toBe(true);
  });

  it('gives repeated preview cards unique expansion controls', () => {
    const first = render({ item: milestoneFixture(), categoryName: 'DEV', isExpanded: true });
    const second = render({ item: milestoneFixture(), categoryName: 'DEV', isExpanded: true });
    const firstId = first.querySelector('[aria-controls]')!.getAttribute('aria-controls')!;
    const secondId = second.querySelector('[aria-controls]')!.getAttribute('aria-controls')!;
    expect(firstId).not.toBe(secondId);
    expect(first.querySelector('[id]')?.id).toBe(firstId);
    expect(second.querySelector('[id]')?.id).toBe(secondId);
  });
});
