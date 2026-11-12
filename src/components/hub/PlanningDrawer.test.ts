// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount, type ComponentProps } from 'svelte';
import PlanningDrawer from './PlanningDrawer.svelte';
import { categoryFixtures, goalFixture, milestoneFixture } from './hub.fixtures';

const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach(fn => fn()));

function render(props: ComponentProps<typeof PlanningDrawer> = {}) {
  const target = document.createElement('div');
  const component = mount(PlanningDrawer, { target, props });
  cleanup.push(() => { void unmount(component); });
  return target;
}

const goals = [
  goalFixture({ id: 'fixed', title: 'Ler todo dia', type: 'FIXED_DAILY' }),
  goalFixture({ id: 'daily', title: 'Entregar hoje', type: 'DAILY' }),
  goalFixture({ id: 'cycle', title: 'Entregar no ciclo', type: 'CYCLE' }),
  goalFixture({ id: 'hidden', title: 'Meta desativada', isActive: false }),
];

describe('PlanningDrawer', () => {
  it('renders counted tabs, goal filters, rich cards and the creation callback', () => {
    const onSelectTab = vi.fn();
    const onSelectFilter = vi.fn();
    const onNewGoal = vi.fn();
    const target = render({ goals, milestones: [milestoneFixture()], categories: categoryFixtures, onSelectTab, onSelectFilter, onNewGoal });
    expect(target.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toMatch(/METAS\s*3/);
    expect(target.querySelector('[role="tab"][aria-selected="false"]')?.textContent).toMatch(/MARCOS\s*1/);
    expect(target.querySelectorAll('[data-goal-id]')).toHaveLength(3);
    target.querySelector<HTMLButtonElement>('[data-tab="MARCOS"]')!.click();
    target.querySelector<HTMLButtonElement>('[data-goal-filter="FIXED"]')!.click();
    target.querySelector<HTMLButtonElement>('[data-create]')!.click();
    expect(onSelectTab).toHaveBeenCalledWith('MARCOS');
    expect(onSelectFilter).toHaveBeenCalledWith('FIXED');
    expect(onNewGoal).toHaveBeenCalledOnce();
    expect(target.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain('METAS');
  });

  it.each([['FIXED', 'fixed'], ['DAILY', 'daily'], ['CYCLE', 'cycle']] as const)('filters the full goal list for %s', (goalFilter, id) => {
    const target = render({ goals, goalFilter });
    expect(target.querySelectorAll('[data-goal-id]')).toHaveLength(1);
    expect(target.querySelector('[data-goal-id]')?.getAttribute('data-goal-id')).toBe(id);
    expect(target.querySelector(`[data-goal-filter="${goalFilter}"]`)?.getAttribute('aria-pressed')).toBe('true');
  });

  it('forwards card selection and context menus with category and milestone data', () => {
    const item = goalFixture({ milestoneId: 'milestone-launch' });
    const onSelectGoal = vi.fn();
    const onContextMenuGoal = vi.fn();
    const target = render({ goals: [item], milestones: [milestoneFixture()], categories: categoryFixtures, selectedGoalId: item.goal.id, onSelectGoal, onContextMenuGoal });
    expect(target.textContent).toContain('Lançar a nova versão');
    expect(target.textContent).toContain('CÓDIGO & DEV');
    target.querySelector<HTMLElement>('[data-goal-id] [aria-pressed]')!.click();
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu da meta"]')!.click();
    expect(onSelectGoal).toHaveBeenCalledWith(item.goal.id);
    expect(onContextMenuGoal).toHaveBeenCalledWith(expect.any(MouseEvent), item.goal);
  });

  it('uses milestone filters and the new milestone action on the MARCOS tab', () => {
    const onSelectMilestoneFilter = vi.fn();
    const onNewMilestone = vi.fn();
    const milestones = [milestoneFixture(), milestoneFixture({ id: 'archived', title: 'Projeto arquivado', status: 'ARCHIVED' }), milestoneFixture({ id: 'abandoned', status: 'ABANDONED' })];
    const target = render({ activeTab: 'MARCOS', milestoneFilter: 'ARCHIVED', milestones, onSelectMilestoneFilter, onNewMilestone });
    expect(target.querySelectorAll('[data-milestone-id]')).toHaveLength(2);
    expect(target.textContent).toContain('NOVO MARCO');
    expect(target.querySelector('[data-goal-filter]')).toBeNull();
    target.querySelector<HTMLButtonElement>('[data-milestone-filter="COMPLETED"]')!.click();
    target.querySelector<HTMLButtonElement>('[data-create]')!.click();
    expect(onSelectMilestoneFilter).toHaveBeenCalledWith('COMPLETED');
    expect(onNewMilestone).toHaveBeenCalledOnce();
  });

  it('forwards expanded milestone actions and linked goal actions through real cards', () => {
    const child = goalFixture();
    const item = milestoneFixture({}, [child]);
    const onToggleExpandMilestone = vi.fn();
    const onNewGoalForMilestone = vi.fn();
    const onContextMenuMilestone = vi.fn();
    const target = render({ activeTab: 'MARCOS', milestones: [item], expandedMilestoneIds: new Set([item.milestone.id]), onToggleExpandMilestone, onNewGoalForMilestone, onContextMenuMilestone });
    target.querySelector<HTMLButtonElement>('button[data-link-goal]')!.click();
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu do marco"]')!.click();
    expect(onNewGoalForMilestone).toHaveBeenCalledWith(item.milestone.id);
    expect(onContextMenuMilestone).toHaveBeenCalledWith(expect.any(MouseEvent), item.milestone);
    expect(onToggleExpandMilestone).not.toHaveBeenCalled();
    target.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    expect(onToggleExpandMilestone).toHaveBeenCalledWith(item.milestone.id);
  });

  it('distinguishes cycle allocation from today’s daily budget without inventing a cycle capacity', () => {
    const target = render({ cycleAllocatedSec: 36000, availableEnergySec: 5400 });
    expect(target.textContent).toContain('ALOCADO NO CICLO');
    expect(target.textContent).toContain('10h');
    expect(target.textContent).toContain('DISPONÍVEL HOJE');
    expect(target.textContent).toContain('1h 30m');
    expect(target.textContent).toContain('orçamento diário');
    const bar = target.querySelector('[role="progressbar"][aria-label="Alocação do ciclo em relação ao saldo de hoje"]');
    expect(bar?.getAttribute('aria-valuenow')).toBe('100');
    expect(bar?.getAttribute('aria-valuetext')).toContain('10h alocadas no ciclo');
    expect(bar?.getAttribute('aria-valuetext')).toContain('1h 30m disponíveis hoje');
  });

  it.each([[900, 3600, 25], [0, 0, 0], [3600, 0, 100], [-60, -60, 0]])('clamps the comparison bar for %s allocated seconds and %s available seconds', (cycleAllocatedSec, availableEnergySec, expected) => {
    const target = render({ cycleAllocatedSec, availableEnergySec });
    const bar = target.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe(String(expected));
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.querySelector<HTMLElement>('[data-energy-fill]')?.style.width).toBe(`${expected}%`);
  });

  it('uses unique tab and panel relationships when previews mount more than one drawer', () => {
    const first = render();
    const second = render();
    const firstPanel = first.querySelector('[role="tabpanel"]')!;
    const secondPanel = second.querySelector('[role="tabpanel"]')!;
    expect(firstPanel.id).toBeTruthy();
    expect(firstPanel.id).not.toBe(secondPanel.id);
    for (const target of [first, second]) {
      const panel = target.querySelector('[role="tabpanel"]')!;
      expect(target.querySelector('[aria-selected="true"]')?.getAttribute('aria-controls')).toBe(panel.id);
      expect(panel.getAttribute('aria-labelledby')).toBe(target.querySelector('[aria-selected="true"]')?.id);
    }
  });

  it('provides useful empty states and safe defaults for both tabs', () => {
    expect(render().textContent).toContain('Nenhuma meta neste filtro');
    expect(render({ activeTab: 'MARCOS' }).textContent).toContain('Nenhum marco neste filtro');
  });
});
