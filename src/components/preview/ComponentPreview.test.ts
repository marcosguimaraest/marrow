// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ComponentPreview from './ComponentPreview.svelte';
import { getGoalThemeClasses } from '../../domain/goal-theme';

vi.mock('../../stores', () => { throw new Error('The isolated preview must not import application stores'); });
vi.mock('@tauri-apps/api/core', () => { throw new Error('The isolated preview must not require native APIs'); });

let component: ReturnType<typeof mount>;
let target: HTMLDivElement;

function render() {
  target = document.createElement('div');
  document.body.append(target);
  component = mount(ComponentPreview, { target });
  flushSync();
  return target;
}

function click(selector: string, scope: ParentNode = target) {
  const button = scope.querySelector<HTMLElement>(selector);
  expect(button, selector).not.toBeNull();
  button!.click();
  flushSync();
}

function sample(name: string) { return target.querySelector<HTMLElement>(`[data-component="${name}"]`)!; }
function lastAction() { return target.querySelector('[aria-label="Última ação"]')!.textContent; }

afterEach(async () => { if (component) await unmount(component); target?.remove(); });

describe('ComponentPreview (isolated interactive mock state)', () => {
  it('labels every decomposed component, keeps the panel closed initially and uses unique IDs', () => {
    render();
    for (const name of ['TopBar', 'BottomBar', 'KineticClockCluster', 'BrandMonument', 'GoalCard', 'MilestoneCard', 'PlanningDrawer', 'SplitPlaneLayout', 'FocusSetup', 'FocusSummary', 'DailyOverview', 'HubPanel']) {
      expect(sample(name), name).not.toBeNull();
    }
    expect(target.querySelector('[role="dialog"]')).toBeNull();
    expect(target.querySelector('a[href$="#"]')?.textContent).toContain('Voltar ao Hub');
    const ids = Array.from(target.querySelectorAll('[id]'), element => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('cycles progress through 0, 60 and 100 and all four card themes', () => {
    render();
    const progress = () => sample('GoalCard').querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow');
    expect(progress()).toBe('0');
    expect(sample('GoalCard').querySelector('[data-progress-layer]')).toBeNull();
    click('[data-control="progress"]');
    expect(progress()).toBe('60');
    expect(sample('GoalCard').querySelector<HTMLElement>('[data-progress-layer]')!.style.clipPath.replaceAll('0px', '0')).toBe('inset(0 40% 0 0)');
    for (const theme of ['FOREST', 'AMBER', 'TERRACOTTA', 'INK'] as const) {
      expect(target.querySelector('[data-control="theme"]')!.textContent).toContain(theme);
      expect(sample('GoalCard').querySelector('[data-progress-layer]')!.className).toContain(getGoalThemeClasses(theme).cardBg);
      click('[data-control="theme"]');
    }
    click('[data-control="progress"]');
    expect(progress()).toBe('100');
    expect(sample('GoalCard').textContent).toContain('CONCLUÍDA');
    expect(sample('GoalCard').querySelector('[data-progress-layer]')).toBeNull();
    click('[data-control="progress"]');
    expect(progress()).toBe('0');
  });

  it('shares duration and mute changes across the isolated components', () => {
    render();
    click('.mode-btn:last-child', sample('TopBar'));
    expect(sample('KineticClockCluster').textContent).toContain('90:00');
    expect(sample('FocusSetup').querySelector<HTMLInputElement>('[id$="-focus-duration"]')!.value).toBe('90');
    click('button[title="Silenciar som"]', sample('TopBar'));
    expect(sample('TopBar').querySelector('button[title="Ativar som"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(sample('FocusSetup').querySelector('[data-audio-toggle]')!.textContent).toContain('ATIVAR SOM');
    click('[data-audio-test]', sample('FocusSetup'));
    expect(lastAction()).toContain('Testar áudio simulado');
  });

  it('updates drawer, tabs, filters, milestone expansion and goal selection through callbacks', () => {
    render();
    const stage = sample('SplitPlaneLayout');
    expect(stage.querySelector('aside')!.getAttribute('aria-hidden')).toBe('true');
    click('[data-control="drawer"]');
    expect(stage.querySelector('aside')!.getAttribute('aria-hidden')).toBe('false');
    click('button[aria-expanded]', sample('BrandMonument'));
    expect(stage.querySelector('aside')!.getAttribute('aria-hidden')).toBe('true');
    click('[data-goal-filter="FIXED"]', sample('PlanningDrawer'));
    expect(sample('PlanningDrawer').querySelectorAll('[data-goal-id]')).toHaveLength(1);
    click('[data-tab="MARCOS"]', sample('PlanningDrawer'));
    expect(sample('PlanningDrawer').querySelector('[data-tab="MARCOS"]')!.getAttribute('aria-selected')).toBe('true');
    click('button[aria-expanded]', sample('MilestoneCard'));
    expect(sample('MilestoneCard').querySelector('button[aria-expanded]')!.getAttribute('aria-expanded')).toBe('true');
    expect(sample('PlanningDrawer').querySelector('[data-milestone-id] button[aria-expanded]')!.getAttribute('aria-expanded')).toBe('true');
    click('[data-goal-id] [aria-pressed]', sample('MilestoneCard'));
    expect(sample('GoalCard').querySelector('[aria-pressed]')!.getAttribute('aria-pressed')).toBe('true');
    expect(sample('FocusSummary').textContent).toContain('TEMPO RESTANTE FIXO');
    click('button[aria-label^="Abrir menu da meta"]', sample('GoalCard'));
    expect(lastAction()).toContain('Menu da meta');
    click('[data-create]', sample('PlanningDrawer'));
    expect(lastAction()).toContain('Novo marco simulado');
    expect(target.querySelector('[role="dialog"]')).toBeNull();
  });

  it('runs fake start, pause, resume, finish and interrupted-history actions without services', () => {
    render();
    const mission = sample('FocusSetup').querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Inspecionar componentes';
    mission.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    click('button[aria-label="INICIAR FOCO"]', sample('BottomBar'));
    expect(sample('FocusSummary').textContent).toContain('Inspecionar componentes');
    expect(sample('FocusSummary').textContent).toContain('FOCO ATIVO');
    click('button', sample('FocusSummary'));
    expect(sample('FocusSummary').textContent).toContain('EM PAUSA');
    expect(sample('FocusSummary').textContent).toContain('05:00');
    click('button', sample('FocusSummary'));
    expect(sample('FocusSummary').textContent).toContain('FOCO ATIVO');
    const finish = Array.from(sample('FocusSummary').querySelectorAll('button')).find(button => button.textContent === 'CONCLUIR BLOCO')!;
    finish.click(); flushSync();
    expect(sample('FocusSummary').querySelector('[aria-label="Controles da sessão ativa"]')).toBeNull();
    click('button[aria-label^="Retomar:"]', sample('DailyOverview'));
    expect(sample('FocusSummary').textContent).toContain('Revisar a documentação');
    expect(lastAction()).toContain('Retomar histórico simulado');
  });

  it('opens the HubPanel demo on demand and closes with its button or Escape', () => {
    render();
    click('[data-open-panel]');
    expect(target.querySelector('[role="dialog"]')).not.toBeNull();
    click('[aria-label="Fechar painel"]');
    expect(target.querySelector('[role="dialog"]')).toBeNull();
    click('[data-open-panel]');
    target.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flushSync();
    expect(target.querySelector('[role="dialog"]')).toBeNull();
  });
});
