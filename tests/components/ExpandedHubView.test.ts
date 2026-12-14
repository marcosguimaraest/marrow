// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import ExpandedHubView from '../../src/components/ExpandedHubView.svelte';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import { InMemoryCategoryRepository } from '../../src/infra/in-memory-category-repository';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { WebAudioService } from '../../src/infra/web-audio-service';
import { SessionService } from '../../src/services/session-service';
import { createSessionStore } from '../../src/stores/session-store';
import { createCategoryStore } from '../../src/stores/category-store';
import { createGoalStore } from '../../src/stores/goal-store';
import { createMilestoneStore } from '../../src/stores/milestone-store';
import { createDailyStatsStore } from '../../src/stores/daily-stats-store';
import { createTaskbarWidgetPreferencesStore } from '../../src/stores/taskbar-widget-preferences-store';
import { InMemoryTaskbarWidgetPreferences } from '../../src/infra/local-storage-taskbar-widget-preferences';
import { getLocalDateString } from '../../src/domain/date-utils';

const binding = vi.hoisted(() => ({ current: null as unknown as ReturnType<typeof createHarness> }));
vi.mock('../../src/stores', () => ({
  get sessionStore() { return binding.current.sessionStore; },
  get categoryStore() { return binding.current.categoryStore; },
  get goalStore() { return binding.current.goalStore; },
  get milestoneStore() { return binding.current.milestoneStore; },
  get dailyStatsStore() { return binding.current.dailyStatsStore; },
  get audioService() { return binding.current.audioService; },
  get taskbarWidgetPreferencesStore() { return binding.current.taskbarWidgetPreferencesStore; },
}));

function createHarness() {
  const sessions = new InMemorySessionRepository();
  const categories = new InMemoryCategoryRepository();
  const goals = new InMemoryGoalRepository(sessions);
  const milestones = new InMemoryMilestoneRepository(goals, sessions);
  const audioService = new WebAudioService();
  const dailyStatsStore = createDailyStatsStore(sessions, categories);
  const categoryStore = createCategoryStore(categories, () => dailyStatsStore.refresh());
  const goalStore = createGoalStore(goals, undefined, () => milestoneStore.refresh());
  const milestoneStore = createMilestoneStore(milestones, undefined, () => goalStore.refresh());
  const refresh = async () => { await dailyStatsStore.refresh(); await goalStore.refresh(); await milestoneStore.refresh(); };
  const service = new SessionService({ repository: sessions, audioService, notificationService: { notify: vi.fn() }, onSessionCompleted: refresh });
  const sessionStore = createSessionStore(service, refresh);
  const taskbarWidgetPreferencesStore = createTaskbarWidgetPreferencesStore(new InMemoryTaskbarWidgetPreferences());
  return { sessions, categories, goals, milestones, audioService, dailyStatsStore, categoryStore, goalStore, milestoneStore, sessionStore, service, taskbarWidgetPreferencesStore };
}

describe('ExpandedHubView assembly with real stores and repositories', () => {
  let harness: ReturnType<typeof createHarness>;
  let target: HTMLDivElement;
  let component: ReturnType<typeof mount> | undefined;
  let milestoneId: string;

  async function settle() { for (let i = 0; i < 20; i++) await tick(); }
  async function render() { component = mount(ExpandedHubView, { target }); await settle(); }
  function button(label: string) {
    const result = Array.from(target.querySelectorAll<HTMLButtonElement>('button')).find(element => {
      const face = element.cloneNode(true) as HTMLButtonElement;
      face.querySelectorAll('.material-symbols-outlined').forEach(icon => icon.remove());
      return face.textContent?.trim() === label || element.getAttribute('aria-label') === label || element.getAttribute('title') === label || element.dataset.tab === label;
    });
    expect(result, `button ${label}`).toBeDefined();
    return result!;
  }
  async function click(label: string) { button(label).click(); await settle(); }
  function space(element: EventTarget = target, init: KeyboardEventInit = {}) {
    element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true, ...init }));
  }
  function planningDrawer() {
    return target.querySelector<HTMLElement>('aside[aria-label="Painel de Metas e Marcos"]');
  }
  function drawerIsOpen() {
    const drawer = planningDrawer();
    return !!drawer && drawer.getAttribute('aria-hidden') === 'false' && !drawer.inert;
  }
  function expectDrawerClosed() {
    expect(planningDrawer()?.getAttribute('aria-hidden')).toBe('true');
    expect(planningDrawer()?.inert).toBe(true);
  }
  async function selectTarget() {
    await click('CICLOS');
    const card = target.querySelector<HTMLElement>('[data-goal-id="target"] [role="button"]')!;
    expect(card).not.toBeNull();
    card.click();
    await settle();
  }

  beforeEach(async () => {
    vi.useFakeTimers();
    harness = createHarness();
    binding.current = harness;
    target = document.createElement('div');
    document.body.append(target);
    const milestone = await harness.milestones.create({ title: 'Lançar Marrow', categoryId: 'cat_study' });
    milestoneId = milestone.id;
    await harness.goals.createGoal({ id: 'target', title: 'Estudar arquitetura', categoryId: 'cat_study', type: 'CYCLE', targetDurationSec: 3600, milestoneId });
    await harness.sessions.save({ id: 'past', mission: 'Leitura anterior', territory: 'ESTUDO_LEITURA', plannedDurationSec: 600, actualFocusSec: 600, pauseDurationSec: 0, shieldEnabled: true, status: 'COMPLETED', date: getLocalDateString(), startedAt: new Date().toISOString(), categoryId: 'cat_study', goalId: 'target' });
  });

  afterEach(async () => {
    if (component) await unmount(component);
    component = undefined;
    if (harness.service.activeSession) await harness.service.interruptSession();
    target.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('assembles peripherals, white center stage, real daily energy and accurate version', async () => {
    await render();
    expect(target.querySelector('[aria-label="Painel Central de Foco"]')).not.toBeNull();
    expect(target.textContent).toContain('05h 50m');
    expect(target.textContent).toContain('v0.1.0');
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('45:00');
  });

  it('counts a fixed daily goal completed yesterday consistently with the drawer today', async () => {
    const previousDate = new Date(); previousDate.setDate(previousDate.getDate() - 1);
    previousDate.setHours(12, 0, 0, 0); // Civil noon of the previous local day, in host time.
    await harness.goals.updateStatus('goal_seed_1', 'COMPLETED', previousDate.toISOString());
    await render();
    const recurring = get(harness.goalStore).goalsWithProgress.find(item => item.goal.id === 'goal_seed_1')!;
    expect(recurring.goal.status).toBe('COMPLETED');
    expect(recurring.progress.isCompleted).toBe(false);
    const toggle = target.querySelector<HTMLButtonElement>('[aria-controls="hub-planning-drawer"]')!;
    expect(toggle.textContent).toContain('METAS & MARCOS (5)');
    toggle.click(); await settle();
    expect(target.querySelector('[aria-label="Planejamento"] header')?.textContent).toContain('5 ATIVAS');
    expect(target.querySelector('[aria-label="Alocação do ciclo em relação ao saldo de hoje"]')?.getAttribute('aria-valuetext')).toContain('2h 30m alocadas no ciclo');
    await click('Abrir menu da meta: Refatoração Arquitetura DataStore');
    await click('CONCLUIR META');
    const completedGoal = await harness.goals.findById('goal_seed_1');
    expect(completedGoal?.completedAt).toBeDefined();
    expect(completedGoal?.completedLocalDate).toBe(getLocalDateString());
    expect(target.querySelector('[aria-label="Planejamento"] header')?.textContent).toContain('4 ATIVAS');
    toggle.click(); await settle();
    expect(toggle.textContent).toContain('METAS & MARCOS (4)');
  });

  it.each(['click', 'space'])('starts a target through %s with its remaining duration and category despite an unrelated category selection', async trigger => {
    await render();
    await selectTarget();
    expect(get(harness.goalStore).selectedGoalId).toBe('target');
    harness.categoryStore.selectCategory('cat_dev');
    await settle();
    expect(target.textContent).toContain('Lançar Marrow');
    expect(target.textContent).toContain('0 de 1 metas concluídas');
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('50:00');
    target.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(preset => expect(preset.disabled).toBe(true));
    await click('AJUSTES');
    expect(target.querySelector<HTMLInputElement>('[id$="-focus-duration"]')?.disabled).toBe(true);
    await click('Fechar painel');
    expect(drawerIsOpen()).toBe(true);
    if (trigger === 'click') await click('INICIAR FOCO (50 MIN)'); else { space(); await settle(); }
    expect(harness.service.activeSession).toMatchObject({ goalId: 'target', categoryId: 'cat_study', plannedDurationSec: 3000 });
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('50:00');
    expectDrawerClosed();
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('starts a free block on the hub, collapsing an open drawer after the session persists', async () => {
    await render(); await click('AJUSTES');
    await click('Selecionar categoria: ESTUDO & LEITURA');
    const mission = target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Ler o capítulo'; mission.dispatchEvent(new Event('input', { bubbles: true }));
    await click('Fechar painel');
    await click('CICLOS');
    expect(drawerIsOpen()).toBe(true);
    await click('INICIAR FOCO');
    expect(harness.service.activeSession).toMatchObject({ mission: 'Ler o capítulo', categoryId: 'cat_study', plannedDurationSec: 2700, shieldEnabled: true });
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('45:00');
    expectDrawerClosed();
    expect(button('PAUSA TEMPORIZADA')).toBeDefined();
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('keeps an already closed drawer closed when a linked target starts on the hub', async () => {
    await render(); await selectTarget();
    target.querySelector<HTMLButtonElement>('[aria-controls="hub-planning-drawer"]')!.click();
    await settle();
    expectDrawerClosed();
    await click('INICIAR FOCO (50 MIN)');
    expect(harness.service.activeSession).toMatchObject({ goalId: 'target', plannedDurationSec: 3000 });
    expectDrawerClosed();
    expect(button('PAUSA TEMPORIZADA')).toBeDefined();
  });

  it('resumes an interrupted history session on the hub and closes the history panel', async () => {
    await harness.sessions.save({ ...(await harness.sessions.findById('past'))!, id: 'interrupted', mission: 'Continuar leitura', status: 'INTERRUPTED', actualFocusSec: 120, plannedDurationSec: 900, goalId: undefined });
    await render(); await click('HISTÓRICO');
    expect(target.querySelector('[role="dialog"]')?.textContent).toContain('HISTÓRICO DE HOJE');
    await click('Retomar: Continuar leitura');
    expect(target.querySelector('[role="dialog"]')).toBeNull();
    expect(harness.service.activeSession?.id).toBe('interrupted');
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('13:00');
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('keeps the drawer and configuration when a start fails, then collapses it on retry', async () => {
    await render(); await click('AJUSTES');
    await click('Selecionar categoria: ESTUDO & LEITURA');
    const mission = target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Escrever proposta'; mission.dispatchEvent(new Event('input', { bubbles: true }));
    await click('Fechar painel');
    await click('CICLOS');
    expect(drawerIsOpen()).toBe(true);
    let rejectSave!: (error: Error) => void;
    vi.spyOn(harness.sessions, 'save').mockImplementationOnce(() => new Promise((_, reject) => { rejectSave = reject; }));
    button('INICIAR FOCO').click();
    await settle();
    expect(button('INICIAR FOCO').disabled).toBe(true);
    rejectSave(new Error('disk busy')); await settle();
    expect(target.querySelector('[role="alert"]')?.textContent).toContain('disk busy');
    expect(drawerIsOpen()).toBe(true);
    expect(harness.service.activeSession).toBeNull();
    await click('AJUSTES');
    expect(target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')?.value).toBe('Escrever proposta');
    await click('Fechar painel');
    await click('INICIAR FOCO');
    expect(harness.service.activeSession?.mission).toBe('Escrever proposta');
    expectDrawerClosed();
  });

  it('creates only one session when the start action is activated repeatedly while pending', async () => {
    await render();
    const start = button('INICIAR FOCO');
    start.click(); start.click(); start.click();
    await settle();
    expect(harness.service.activeSession).not.toBeNull();
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('starts a timed pause in the Hub and waits for manual resumption after its alert', async () => {
    const alert = vi.spyOn(harness.audioService, 'playPauseAlert');
    await render(); await click('INICIAR FOCO');
    const id = harness.service.activeSession!.id;
    await click('PAUSA TEMPORIZADA');
    await click('+5m Café');
    expect(target.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(button('Retomar foco'));
    expect(harness.sessionStore.getSnapshot()).toMatchObject({
      activeSession: { id }, isPaused: true, pauseRemainingSec: 300, focusRemainingSec: 2700,
    });
    vi.advanceTimersByTime(300_000); await settle();
    expect(alert).toHaveBeenCalledOnce();
    expect(harness.sessionStore.getSnapshot()).toMatchObject({ isPaused: true, pauseRemainingSec: 0, focusRemainingSec: 2700 });
    await click('Retomar foco');
    expect(harness.sessionStore.getSnapshot()).toMatchObject({ activeSession: { id }, isPaused: false });
  });

  it('closes timed pause at zero even while the completed session record is being saved', async () => {
    await harness.sessions.save({ ...(await harness.sessions.findById('past'))!, id: 'interrupted', mission: 'Retomar leitura', status: 'INTERRUPTED', actualFocusSec: 590 });
    await render(); await click('HISTÓRICO'); await click('Retomar: Retomar leitura');
    await click('PAUSA TEMPORIZADA');
    const update = harness.sessions.update.bind(harness.sessions);
    let finishSave!: () => void;
    vi.spyOn(harness.sessions, 'update').mockImplementationOnce(async session => {
      await new Promise<void>(resolve => { finishSave = resolve; });
      await update(session);
    });
    vi.advanceTimersByTime(10_000); await settle();
    expect(finishSave).toBeTypeOf('function');
    try {
      expect(harness.sessionStore.getSnapshot()).toMatchObject({ activeSession: { id: 'interrupted' }, focusRemainingSec: 0 });
      expect(target.querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(button('Pausar foco'));
    } finally {
      finishSave();
      await settle();
    }
    expect((await harness.sessions.findById('interrupted'))?.status).toBe('COMPLETED');
  });

  it('starts, pauses and resumes focus from the clock face without leaving the hub', async () => {
    await render();
    expect(target.querySelector<HTMLButtonElement>('button[aria-label="Iniciar foco"]')).not.toBeNull();
    await click('Iniciar foco');
    expect(harness.service.activeSession).not.toBeNull();
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('45:00');
    await click('Pausar foco');
    expect(harness.service.isPaused).toBe(true);
    expect(harness.service.pauseMode).toBe('arbitrary');
    expect(target.textContent).toContain('EM PAUSA');
    await click('Retomar foco');
    expect(harness.service.isPaused).toBe(false);
    expect(target.textContent).toContain('FOCO ATIVO');
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('freezes the countdown through paused ticks and resumes once from the frozen value', async () => {
    await render(); await click('Iniciar foco');
    const started = harness.sessionStore.getSnapshot().focusRemainingSec;
    expect(started).toBe(2700);
    vi.advanceTimersByTime(3000); await settle();
    expect(harness.sessionStore.getSnapshot().focusRemainingSec).toBe(started - 3);
    const frozen = harness.sessionStore.getSnapshot().focusRemainingSec;
    await click('Pausar foco');
    vi.advanceTimersByTime(5000); await settle();
    expect(harness.sessionStore.getSnapshot().focusRemainingSec).toBe(frozen);
    expect(harness.sessionStore.getSnapshot().pauseElapsedSec).toBe(5);
    await click('Retomar foco');
    vi.advanceTimersByTime(1000); await settle();
    expect(harness.sessionStore.getSnapshot().focusRemainingSec).toBe(frozen - 1);
    expect(harness.service.activeSession).not.toBeNull();
  });

  it('reports a failed clock command, keeps focus running and allows a retry', async () => {
    await render(); await click('Iniciar foco');
    vi.spyOn(harness.sessionStore, 'pauseSession').mockImplementationOnce(() => { throw new Error('pause unavailable'); });
    await click('Pausar foco');
    expect(target.querySelector('[role="alert"]')?.textContent).toContain('pause unavailable');
    expect(harness.service.isPaused).toBe(false);
    expect(button('Pausar foco').disabled).toBe(false);
    await click('Pausar foco');
    expect(harness.service.isPaused).toBe(true);
  });

  it('lets the native clock button own Space so the global shortcut adds no second transition', async () => {
    await render();
    const clock = button('Iniciar foco');
    clock.focus();
    space(clock); await settle();
    expect(harness.service.activeSession).toBeNull();
    clock.click(); await settle();
    expect(harness.service.activeSession).not.toBeNull();
    expect((await harness.sessions.findAll())).toHaveLength(2);
    const pause = button('Pausar foco');
    space(pause); await settle();
    expect(harness.service.isPaused).toBe(false);
    pause.click(); await settle();
    expect(harness.service.isPaused).toBe(true);
    const resume = button('Retomar foco');
    space(resume); await settle();
    expect(harness.service.isPaused).toBe(true);
    resume.click(); await settle();
    expect(harness.service.isPaused).toBe(false);
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('keeps the user drawer choice across clock pause and resume after a start collapses it', async () => {
    await render(); await click('CICLOS');
    expect(drawerIsOpen()).toBe(true);
    await click('Iniciar foco');
    expectDrawerClosed();
    target.querySelector<HTMLButtonElement>('[aria-controls="hub-planning-drawer"]')!.click();
    await settle();
    expect(drawerIsOpen()).toBe(true);
    await click('Pausar foco');
    expect(drawerIsOpen()).toBe(true);
    await click('Retomar foco');
    expect(drawerIsOpen()).toBe(true);
  });

  it('reactively updates a target duration and unlink restores free category and 45 minutes', async () => {
    await render(); await selectTarget();
    await harness.sessions.save({ ...(await harness.sessions.findById('past'))!, actualFocusSec: 1200 });
    await harness.goalStore.refresh(); await settle();
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('40:00');
    await click('Desvincular Meta');
    expect(get(harness.goalStore).selectedGoalId).toBeNull();
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('45:00');
    target.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(preset => expect(preset.disabled).toBe(false));
  });

  it('shows the fixture cycle balance across yesterday and today and keeps it after unlinking the milestone', async () => {
    const previousDate = new Date(); previousDate.setDate(previousDate.getDate() - 1);
    const yesterday = getLocalDateString(previousDate);
    const today = getLocalDateString();
    await harness.sessions.save({
      ...(await harness.sessions.findById('past'))!,
      id: 'past',
      date: yesterday,
      startedAt: `${yesterday}T12:00:00.000Z`,
      actualFocusSec: 600,
      goalId: 'target',
    });
    await harness.sessions.save({
      id: 'cycle-fixture-today',
      mission: 'Foco de hoje no ciclo',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 480,
      actualFocusSec: 480,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: `${today}T12:00:00.000Z`,
      completedAt: `${today}T12:08:00.000Z`,
      date: today,
      categoryId: 'cat_study',
      goalId: 'target',
    });
    await harness.goals.updateGoal('target', { targetDurationSec: 2400 });

    await render(); await click('CICLOS');
    const card = target.querySelector<HTMLElement>('[data-goal-id="target"]')!;
    expect(card.textContent).toContain('18m / 40m');
    card.querySelector<HTMLElement>('[role="button"]')!.click(); await settle();
    expect(button('INICIAR FOCO (22 MIN)')).toBeDefined();
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('22:00');

    await click('Abrir menu da meta: Estudar arquitetura'); await click('EDITAR META');
    const milestoneSelect = target.querySelector<HTMLSelectElement>('#goal-ms-select')!;
    expect(milestoneSelect.value).toBe(milestoneId);
    milestoneSelect.value = '';
    milestoneSelect.dispatchEvent(new Event('change', { bubbles: true })); await settle();
    await click('Salvar Alterações');

    expect((await harness.goals.findById('target'))?.milestoneId).toBeUndefined();
    const unlinkedCard = target.querySelector<HTMLElement>('[data-goal-id="target"]')!;
    expect(unlinkedCard.textContent).toContain('18m / 40m');
    expect(button('INICIAR FOCO (22 MIN)')).toBeDefined();
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('22:00');
  });

  it('clears a selected target when refreshed progress reaches completion', async () => {
    await render(); await selectTarget();
    await harness.sessions.save({ ...(await harness.sessions.findById('past'))!, actualFocusSec: 3600 });
    await harness.goalStore.refresh(); await settle();
    expect(get(harness.goalStore).selectedGoalId).toBeNull();
  });

  it('reopens a completed historical daily goal from its milestone without adding it to today', async () => {
    const previousDate = new Date(); previousDate.setDate(previousDate.getDate() - 1);
    const yesterday = getLocalDateString(previousDate);
    await harness.goals.createGoal({ id: 'historical', title: 'Revisão anterior', categoryId: 'cat_study', type: 'DAILY', date: yesterday, targetDurationSec: 1800, milestoneId });
    await harness.goals.updateStatus('historical', 'COMPLETED', `${yesterday}T12:00:00.000Z`);
    await render(); await click('CICLOS'); await click('MARCOS'); await click('Expandir marco: Lançar Marrow');
    const card = target.querySelector<HTMLElement>(`[data-milestone-id="${milestoneId}"]`)!;
    expect(card.textContent).toContain('1 / 2 metas');
    expect(get(harness.goalStore).goalsWithProgress.some(item => item.goal.id === 'historical')).toBe(false);
    await click('Abrir menu da meta: Revisão anterior'); await click('REABRIR META');
    expect((await harness.goals.findById('historical'))?.status).toBe('ACTIVE');
    expect(get(harness.goalStore).goalsWithProgress.some(item => item.goal.id === 'historical')).toBe(false);
    expect(card.textContent).toContain('0 / 2 metas');
    expect(card.querySelector('[data-goal-id="historical"]')?.textContent).toContain('NÃO INICIADA');
  });

  it('ignores global Space during an active block and preserves pause, resume and finish', async () => {
    await render();
    space(); await settle();
    const id = harness.service.activeSession!.id;
    space(); await settle();
    expect(harness.service.activeSession!.id).toBe(id);
    expect((await harness.sessions.findAll())).toHaveLength(2);
    await click('Pausar foco');
    expect(harness.service.isPaused).toBe(true);
    expect(harness.service.pauseMode).toBe('arbitrary');
    expect(target.textContent).toContain('EM PAUSA');
    await click('Retomar foco');
    expect(harness.service.isPaused).toBe(false);
    await click('CONCLUIR BLOCO');
    expect(harness.service.activeSession).toBeNull();
    expect((await harness.sessions.findById(id))?.status).toBe('COMPLETED');
  });

  it('ignores repeated, modified and bubbling keys from interactive ancestors', async () => {
    await render();
    space(target, { repeat: true }); space(target, { ctrlKey: true }); space(target, { altKey: true }); space(target, { metaKey: true }); space(target, { shiftKey: true });
    for (const markup of ['<input>', '<textarea></textarea>', '<select><option>x</option></select>', '<button><span>x</span></button>', '<a href="#"><span>x</span></a>', '<div contenteditable="true"><span>x</span></div>', '<div role="button"><span>x</span></div>', '<div role="dialog"><span>x</span></div>', '<div role="menu"><span>x</span></div>']) {
      const host = document.createElement('div'); host.innerHTML = markup; target.append(host);
      space(host.querySelector('span') ?? host.firstElementChild!);
      host.remove();
    }
    await settle();
    expect(harness.service.activeSession).toBeNull();
    space(); await settle();
    expect(harness.service.activeSession).not.toBeNull();
  });

  it('suppresses the global shortcut while setup or a create modal is open, including background events', async () => {
    await render(); await click('AJUSTES');
    space(); await settle(); expect(harness.service.activeSession).toBeNull();
    const mission = target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Escrever proposta'; mission.dispatchEvent(new Event('input', { bubbles: true })); space(mission);
    await click('Fechar painel'); await click('CICLOS'); await click('+ NOVA META');
    space(); await settle(); expect(harness.service.activeSession).toBeNull();
    button('Fechar').click(); await settle();
    space(); await settle(); expect(harness.service.activeSession?.mission).toBe('Escrever proposta');
  });

  it('preserves goal and milestone edit modal initialization across repeated openings and saves', async () => {
    await render(); await click('CICLOS');
    await click('Abrir menu da meta: Estudar arquitetura'); await click('EDITAR META');
    const input = target.querySelector<HTMLInputElement>('#goal-title-input')!;
    expect(input.value).toBe('Estudar arquitetura');
    input.value = 'Estudar contratos'; input.dispatchEvent(new Event('input', { bubbles: true }));
    space(); await click('Salvar Alterações');
    expect((await harness.goals.findById('target'))?.title).toBe('Estudar contratos');
    await click('Abrir menu da meta: Estudar contratos'); await click('EDITAR META');
    expect(target.querySelector<HTMLInputElement>('#goal-title-input')!.value).toBe('Estudar contratos');
    await click('Fechar');
    await click('MARCOS'); await click('Abrir menu do marco: Lançar Marrow'); await click('EDITAR MARCO');
    expect(target.querySelector<HTMLInputElement>('#ms-title-input')!.value).toBe('Lançar Marrow');
    await click('Fechar'); await click('+ NOVO MARCO');
    expect(target.querySelector<HTMLInputElement>('#ms-title-input')!.value).toBe('');
    expect(harness.service.activeSession).toBeNull();
  });

  it('shows loading failures, retries initialization, and guards concurrent start attempts with a visible retryable error', async () => {
    const init = vi.spyOn(harness.categoryStore, 'init').mockRejectedValueOnce(new Error('database unavailable'));
    await render();
    expect(target.querySelector('[role="alert"]')?.textContent).toContain('database unavailable');
    space(); await settle(); expect(harness.service.activeSession).toBeNull();
    await click('TENTAR NOVAMENTE'); expect(init).toHaveBeenCalledTimes(2);
    let rejectSave!: (error: Error) => void;
    vi.spyOn(harness.sessions, 'save').mockImplementationOnce(() => new Promise((_, reject) => { rejectSave = reject; }));
    space(); space(); await settle();
    expect(button('INICIAR FOCO').disabled).toBe(true);
    rejectSave(new Error('disk busy')); await settle();
    expect(target.querySelector('[role="alert"]')?.textContent).toContain('disk busy');
    expect(button('INICIAR FOCO').disabled).toBe(false);
    await click('INICIAR FOCO');
    expect(harness.service.activeSession).not.toBeNull();
    expect((await harness.sessions.findAll())).toHaveLength(2);
  });

  it('connects dashboard statistics, history resume, cycle filtering, setup controls and real audio mute', async () => {
    await harness.sessions.save({ ...(await harness.sessions.findById('past'))!, id: 'interrupted', mission: 'Continuar leitura', status: 'INTERRUPTED', actualFocusSec: 120, plannedDurationSec: 900, goalId: undefined });
    await render();
    await click('DASHBOARD');
    expect(target.querySelector('[role="dialog"]')?.textContent).toContain('FOCO DO DIA');
    expect(target.querySelector('[role="dialog"]')?.textContent).toContain('12m');
    await click('Fechar painel'); await click('HISTÓRICO');
    await click('Retomar: Continuar leitura');
    expect(harness.service.activeSession?.id).toBe('interrupted');
    await click('AJUSTES');
    expect(target.querySelector('[id$="-focus-mission"]')).not.toBeNull();
    await click('Fechar painel');
    target.querySelector<HTMLButtonElement>('[title="Silenciar som"]')!.click(); await settle();
    expect(harness.audioService.isMuted()).toBe(true);
    await unmount(component!); component = undefined; await render();
    expect(target.querySelector('[title="Ativar som"]')).not.toBeNull();
    await click('CICLOS'); expect(get(harness.goalStore).activeFilter).toBe('CYCLE');
    expect(target.querySelector('[aria-label="Painel de Metas e Marcos"]')?.getAttribute('aria-hidden')).toBe('false');
  });

  it('starts a free custom block with the configured mission, category and shield, then confirms interruption', async () => {
    await render(); await click('AJUSTES');
    await click('Selecionar categoria: ESTUDO & LEITURA');
    const mission = target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Ler o capítulo'; mission.dispatchEvent(new Event('input', { bubbles: true }));
    const duration = target.querySelector<HTMLInputElement>('[id$="-focus-duration"]')!;
    duration.value = '65'; duration.dispatchEvent(new Event('change', { bubbles: true }));
    const shield = target.querySelector<HTMLInputElement>('[id$="-focus-shield"]')!;
    shield.checked = false; shield.dispatchEvent(new Event('change', { bubbles: true }));
    await click('Fechar painel'); await click('INICIAR FOCO');
    expect(harness.service.activeSession).toMatchObject({ mission: 'Ler o capítulo', categoryId: 'cat_study', plannedDurationSec: 3900, shieldEnabled: false });
    await click('AJUSTES');
    const nextDuration = target.querySelector<HTMLInputElement>('[id$="-focus-duration"]')!;
    nextDuration.value = '25'; nextDuration.dispatchEvent(new Event('change', { bubbles: true }));
    const nextShield = target.querySelector<HTMLInputElement>('[id$="-focus-shield"]')!;
    nextShield.checked = true; nextShield.dispatchEvent(new Event('change', { bubbles: true }));
    await click('Fechar painel');
    expect(target.textContent).not.toContain('ESCUDO ATIVO');
    expect(target.querySelectorAll('.mode-btn[aria-pressed="true"]')).toHaveLength(0);
    target.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(preset => expect(preset.disabled).toBe(true));
    expect(target.querySelector('[data-testid="timer-display"]')?.textContent).toContain('65:00');
    await click('INTERROMPER'); space(); await settle();
    expect(harness.service.activeSession).not.toBeNull();
    const id = harness.service.activeSession!.id;
    const reason = target.querySelector<HTMLInputElement>('#interrupt-reason-input')!;
    expect(document.activeElement).toBe(reason);
    reason.value = 'Reunião urgente';
    reason.dispatchEvent(new Event('input', { bubbles: true }));
    await click('Interromper Sessão');
    expect(harness.service.activeSession).toBeNull();
    expect(await harness.sessions.findById(id)).toMatchObject({ status: 'INTERRUPTED', notes: 'Reunião urgente' });
  });

  it('lets AJUSTES set and reset each taskbar pulse color independently', async () => {
    await render(); await click('AJUSTES');
    const running = target.querySelector<HTMLInputElement>('[data-running-color]')!;
    const idle = target.querySelector<HTMLInputElement>('[data-idle-color]')!;
    expect(running.value).toBe('#13542e');
    expect(idle.value).toBe('#c04b12');
    running.value = '#112233'; running.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(harness.taskbarWidgetPreferencesStore.getSnapshot().runningColor).toBe('#112233');
    expect(harness.taskbarWidgetPreferencesStore.getSnapshot().idleColor).toBe('#c04b12');
    idle.value = '#445566'; idle.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(harness.taskbarWidgetPreferencesStore.getSnapshot().idleColor).toBe('#445566');
    button('RESTAURAR FOCO').click(); await settle();
    expect(harness.taskbarWidgetPreferencesStore.getSnapshot().runningColor).toBe('#13542e');
    expect(harness.taskbarWidgetPreferencesStore.getSnapshot().idleColor).toBe('#445566');
    button('RESTAURAR PRONTO').click(); await settle();
    expect(harness.taskbarWidgetPreferencesStore.getSnapshot().idleColor).toBe('#c04b12');
  });

  it('protects default and linked categories, then creates, edits and deactivates an unlinked category', async () => {
    const category = await harness.categories.createCategory({ name: 'Pesquisa', icon: 'science' });
    await harness.goals.updateGoal('target', { categoryId: category.id });
    await render(); await click('AJUSTES');
    await click('Desativar categoria: CÓDIGO & DEV');
    expect(target.textContent).toContain('CATEGORIA PADRÃO');
    space(); await click('Entendido');
    await click('Desativar categoria: PESQUISA');
    expect(target.textContent).toContain('BLOQUEIO DE CATEGORIA');
    expect(target.textContent).toContain('Estudar arquitetura');
    await click('Entendido'); await click('NOVA CATEGORIA');
    const name = target.querySelector<HTMLInputElement>('#cat-name-input') ?? target.querySelector<HTMLInputElement>('input[placeholder*="Ex."]')!;
    const createCategory = vi.spyOn(harness.categories, 'createCategory');
    const categoryCount = (await harness.categories.findAll()).length;
    async function clickCategoryStageAction(pattern: RegExp) {
      const dialog = target.querySelector<HTMLElement>('[role="dialog"][aria-label="NOVA CATEGORIA"]')!;
      const action = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(button => pattern.test(`${button.textContent} ${button.getAttribute('aria-label') ?? ''}`));
      expect(action, `category stage action ${pattern}`).toBeDefined();
      action!.click();
      await settle();
    }
    name.value = 'Arquivo'; name.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    await clickCategoryStageAction(/ESCOLHER ÍCONE/i);
    const scienceIcon = target.querySelector<HTMLButtonElement>('[data-category-icon="science"]');
    expect(scienceIcon, 'the existing science icon is selectable').toBeDefined();
    scienceIcon!.click(); await settle();
    await clickCategoryStageAction(/VOLTAR/i);
    expect(target.querySelector<HTMLInputElement>('#cat-name-input')?.value).toBe('Arquivo');
    expect(createCategory).not.toHaveBeenCalled();
    expect((await harness.categories.findAll()).length).toBe(categoryCount);
    await clickCategoryStageAction(/ESCOLHER ÍCONE/i);
    expect(target.querySelector('[data-category-icon="science"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(createCategory).not.toHaveBeenCalled();
    await clickCategoryStageAction(/SALVAR CATEGORIA/i);
    const created = (await harness.categories.findAll()).find(item => item.name === 'ARQUIVO')!;
    expect(created).toBeDefined();
    expect(created.icon).toBe('science');
    expect(createCategory).toHaveBeenCalledOnce();
    await click('Editar categoria: ARQUIVO');
    const edit = target.querySelector<HTMLInputElement>('#cat-name-input') ?? target.querySelector<HTMLInputElement>('input[placeholder*="Ex."]')!;
    expect(edit.value).toBe('ARQUIVO');
    edit.value = 'Notas'; edit.dispatchEvent(new Event('input', { bubbles: true }));
    await click('Escolher ícone');
    expect(target.querySelector('[data-category-icon="science"]')?.getAttribute('aria-pressed')).toBe('true');
    await click('code');
    await click('Salvar Alterações');
    expect((await harness.categories.findById(created.id))?.name).toBe('NOTAS');
    expect((await harness.categories.findById(created.id))?.icon).toBe('code');
    await click('Desativar categoria: NOTAS'); await click('Desativar Categoria');
    expect((await harness.categories.findById(created.id))?.isActive).toBe(false);
    expect(harness.service.activeSession).toBeNull();
  });

  it.each([
    { title: 'NOVA CATEGORIA', action: 'NOVA CATEGORIA' },
    { title: 'DESATIVAR CATEGORIA', action: 'Desativar categoria: PESQUISA' },
  ])('hands keyboard focus to $title, contains it and restores the setup action', async ({ title, action }) => {
    await harness.categories.createCategory({ name: 'Pesquisa', icon: 'science' });
    await render(); await click('AJUSTES');
    const setup = target.querySelector<HTMLElement>('[role="dialog"]')!;
    const mission = target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Continuar contexto'; mission.dispatchEvent(new Event('input', { bubbles: true }));
    const trigger = button(action); trigger.focus(); await click(action);
    expect(setup.parentElement!.inert).toBe(true);
    expect(setup.parentElement!.getAttribute('aria-hidden')).toBe('true');
    const dialog = target.querySelector<HTMLElement>(`[role="dialog"][aria-label="${title}"]`)!;
    expect(dialog).not.toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);
    if (title === 'NOVA CATEGORIA') expect(document.activeElement).toBe(target.querySelector('#cat-name-input'));
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button, input, select, textarea')).filter(control => !control.matches(':disabled'));
    const first = controls[0], last = controls.at(-1)!;
    first.focus();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
    last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(first);
    setup.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle(); expect(setup.isConnected).toBe(true);
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    expect(target.querySelector(`[role="dialog"][aria-label="${title}"]`)).toBeNull();
    expect(setup.parentElement!.inert).toBe(false);
    expect(setup.parentElement!.getAttribute('aria-hidden')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    expect(mission.value).toBe('Continuar contexto');
    expect(setup.isConnected).toBe(true);
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle(); expect(setup.isConnected).toBe(false);
  });

  it('returns focus to the new-category action when confirmed deactivation removes its trigger', async () => {
    await harness.categories.createCategory({ name: 'Pesquisa', icon: 'science' });
    await render(); await click('AJUSTES');
    const trigger = button('Desativar categoria: PESQUISA'); trigger.focus();
    await click('Desativar categoria: PESQUISA'); await click('Desativar Categoria');
    expect(trigger.isConnected).toBe(false);
    expect(document.activeElement).toBe(button('NOVA CATEGORIA'));
    expect(target.querySelector<HTMLElement>('[role="dialog"]')?.parentElement?.inert).toBe(false);
  });

  it('connects goal and milestone context status, linking and deactivation actions; Escape closes the menu', async () => {
    await render(); await selectTarget();
    await click('Abrir menu da meta: Estudar arquitetura');
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await settle();
    expect(target.querySelector('[role="menu"]')).toBeNull();
    await click('Abrir menu da meta: Estudar arquitetura'); await click('CONCLUIR META');
    expect(get(harness.goalStore).selectedGoalId).toBeNull();
    expect((await harness.goals.findById('target'))?.status).toBe('COMPLETED');
    await click('Abrir menu da meta: Estudar arquitetura'); await click('REABRIR META');
    expect((await harness.goals.findById('target'))?.status).toBe('ACTIVE');
    await click('MARCOS'); await click('Abrir menu do marco: Lançar Marrow'); await click('VINCULAR META');
    expect(target.querySelector<HTMLSelectElement>('#goal-ms-select')!.value).toBe(milestoneId);
    await click('Fechar');
    await click('Abrir menu do marco: Lançar Marrow'); await click('CONCLUIR MARCO');
    expect((await harness.goals.findById('target'))?.status).toBe('COMPLETED');
    await click('CONCLUÍDOS'); await click('Abrir menu do marco: Lançar Marrow'); await click('REABRIR MARCO');
    await click('ATIVOS'); await click('Abrir menu do marco: Lançar Marrow'); await click('DESATIVAR MARCO'); await click('Desativar Marco');
    expect((await harness.milestones.findById(milestoneId))?.isActive).toBe(false);
    expect((await harness.goals.findById('target'))?.isActive).not.toBe(false);
    await click('METAS'); await click('Abrir menu da meta: Estudar arquitetura'); await click('DESATIVAR META'); await click('Desativar Meta');
    expect((await harness.goals.findById('target'))?.isActive).toBe(false);
  });
});
