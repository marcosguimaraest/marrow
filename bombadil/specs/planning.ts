import { always } from '@antithesishq/bombadil';
import { extract, type Action } from '@antithesishq/bombadil/browser';
import { PLANNING_IDS as ids, PLANNING_LABELS as names } from '../../src/dev/bombadil-planning-ids.ts';
import { click, dialog, drawerSettled, findButton, hitPoint, key, label, scenario, type Snapshot, type Step, typeText } from './browser.ts';

export { browserHasNoUnexpectedErrors, harnessInstalls } from './browser.ts';

const categoryName = 'Categoria de pesquisa';
const goalName = 'Meta criada no planejamento';
const milestoneName = 'Marco criado no planejamento';
const editSuffix = ' revisado';
const setupTitle = 'AJUSTES DO BLOCO';
const editGoalTitle = 'EDITAR META';
const editMilestoneTitle = 'EDITAR MARCO';
const newGoalTitle = 'NOVA META';
const newMilestoneTitle = 'NOVO MARCO';
const goalCardSelector = (id: string) => '[data-goal-id="' + id + '"]';
const milestoneCardSelector = (id: string) => '[data-milestone-id="' + id + '"]';

function wheelToward(target: Element | null, owner: Element | null): Action | null {
  if (!target || !owner || !owner.contains(target)) return null;
  const origin = hitPoint(owner);
  if (!origin) return null;
  const box = owner.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const distance = Math.ceil(rect.top - box.top - 20);
  return distance > 0 ? { ScrollDown: { origin, distance } } : { ScrollUp: { origin, distance: -distance } };
}

const surface = extract(({ document, window, lastAction }) => {
  const snapshot = (window as unknown as { __MARROW_BOMBADIL__?: { read: () => Snapshot } }).__MARROW_BOMBADIL__?.read();
  if (!snapshot) return null;
  const q = (selector: string) => document.querySelector(selector);
  const byName = (name: string, root: ParentNode = document) => findButton(root, name);
  const at = (selector: string) => click(q(selector));
  const setup = dialog(document, setupTitle);
  const menu = q('[role="menu"][aria-label="Ações do planejamento"]');
  const dialogTitle = [...document.querySelectorAll('[role="dialog"]')].map((element) => (
    element.getAttribute('aria-label')
    ?? document.getElementById(element.getAttribute('aria-labelledby') ?? '')?.textContent?.trim()
  )).at(-1) ?? null;
  const form = dialogTitle && dialog(document, dialogTitle);
  const formButton = (name: string) => form ? byName(name, form) : null;
  const menuButton = (name: string) => menu ? click(byName(name, menu)) : null;
  const input = (id: string) => document.querySelector<HTMLInputElement | HTMLSelectElement>(id);
  const field = (id: string) => input(id)?.value ?? null;
  const activeField = document.activeElement?.id ?? '';
  const todayType = form ? [...form.querySelectorAll('button')].find((button) => label(button).startsWith('SÓ HOJE')) ?? null : null;
  const goalDescription = '#goal-desc-input';
  const msDescription = '#ms-desc-input';
  const card = (id: string) => q(goalCardSelector(id));
  const milestoneCards = snapshot.milestones.map(({ milestone }) => milestone);
  const main = q(milestoneCardSelector(ids.milestone));
  const createdMilestone = milestoneCards.find((milestone) => milestone.title.startsWith(milestoneName));
  const createdMilestoneCard = createdMilestone ? q(milestoneCardSelector(createdMilestone.id)) : null;
  const createdGoal = snapshot.goals.find(({ goal }) => goal.title.startsWith(goalName))?.goal;
  const createdCategory = snapshot.categories.find((item) => item.name.startsWith(categoryName.toUpperCase()));
  const list = q('[role="tabpanel"]');
  const panelBody = setup?.querySelector('[data-panel-scroll]') ?? null;
  const setupButton = (name: string) => setup ? byName(name, setup) : null;
  const categoryButton = (prefix: string, name: string) => setupButton(prefix + ': ' + name);
  const protectedCategory = categoryButton('Desativar categoria', names.protectedCategory);
  const ledgerCategory = categoryButton('Desativar categoria', names.ledgerCategory);
  const categoryEdit = createdCategory ? categoryButton('Editar categoria', createdCategory.name) : null;
  const defaultCategory = categoryButton('Desativar categoria', 'JOURNAL');
  const goalMenu = (goal: Element | null) => goal?.querySelector('button[aria-label^="Abrir menu da meta:"]') ?? null;
  const milestoneMenu = (milestone: Element | null) => milestone?.querySelector('button[aria-label^="Abrir menu do marco:"]') ?? null;
  const deactivateAction = dialogTitle === 'DESATIVAR CATEGORIA' ? 'Desativar Categoria'
    : dialogTitle === 'DESATIVAR META' ? 'Desativar Meta' : 'Desativar Marco';
  const goalProgress = (goal: Element | null) => goal?.querySelector('[data-card-face="base"] [role="progressbar"]')?.getAttribute('aria-valuenow') ?? null;
  const kind = field('#ms-category-select') !== null ? input('#ms-category-select') as HTMLSelectElement : null;

  return {
    lastAction,
    control: new URL(window.location.href).searchParams.get('control'),
    snapshot,
    dialog: dialogTitle,
    menu: Boolean(menu),
    tab: q('[role="tab"][aria-selected="true"]')?.getAttribute('data-tab') ?? null,
    time: window.performance.now(),
    drawerSettled: drawerSettled(document),
    fieldFocus: activeField,
    newCategoryFocus: Boolean(document.activeElement?.matches('[data-new-category]')),
    categoryInput: field('#cat-name-input'),
    categoryIcon: q('[data-category-icon][aria-pressed="true"]')?.getAttribute('data-category-icon') ?? null,
    goalTitle: field('#goal-title-input'),
    goalDescription: field(goalDescription),
    goalCategory: field('#goal-category-select'),
    goalMilestone: field('#goal-ms-select'),
    goalTypePressed: todayType?.getAttribute('aria-pressed') === 'true',
    goalDurationPressed: formButton('1h')?.getAttribute('aria-pressed') === 'true',
    goalColorPressed: formButton('Âmbar')?.getAttribute('aria-pressed') === 'true',
    milestoneTitle: field('#ms-title-input'),
    milestoneDescription: field(msDescription),
    milestoneCategory: kind?.selectedIndex === 0 ? '' : kind?.value ?? null,
    milestoneDate: field('#ms-target-date'),
    milestoneStatus: q('[data-testid="milestone-lifecycle"] button[aria-pressed="true"]')?.textContent?.trim() ?? null,
    categoryValidation: formButton('Escolher ícone')?.matches(':disabled') ?? false,
    goalValidation: formButton('Salvar Meta')?.matches(':disabled') ?? false,
    milestoneValidation: formButton('Salvar Milestone')?.matches(':disabled') ?? false,
    launch: q('button[aria-label^="INICIAR FOCO"]')?.getAttribute('aria-label') ?? null,
    timer: q('[data-testid="timer-display"]')?.textContent?.trim() ?? null,
    commitment: q('[aria-label="Compromisso alvo"]')?.textContent?.includes(names.fixedGoal) ?? false,
    fixedGoalProgress: goalProgress(list?.querySelector(':scope > ' + goalCardSelector(ids.fixedGoal)) ?? null),
    cycleGoalProgress: goalProgress(list?.querySelector(':scope > ' + goalCardSelector(ids.cycleGoal)) ?? null),
    linkedFixedProgress: goalProgress(main?.querySelector(goalCardSelector(ids.fixedGoal)) ?? null),
    mainProgress: main?.querySelector('[data-milestone-header]')?.parentElement?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') ?? null,
    createdGoalId: createdGoal?.id ?? null,
    createdCategoryId: createdCategory?.id ?? null,
    createdMilestoneId: createdMilestone?.id ?? null,
    actions: {
      settings: click(byName('AJUSTES')),
      newCategory: at('[data-new-category]'),
      iconStage: click(formButton('Escolher ícone')),
      categoryBack: click(formButton('Voltar')),
      icon: at('[data-category-icon="biotech"]'),
      saveCategory: click(formButton('Salvar Categoria')),
      saveEdit: click(formButton('Salvar Alterações')),
      editCategory: click(categoryEdit),
      revealCategoryEdit: wheelToward(categoryEdit, panelBody),
      deactivateDefault: click(defaultCategory),
      revealDefaultCategory: wheelToward(defaultCategory, panelBody),
      deactivateProtected: click(protectedCategory),
      revealProtected: wheelToward(protectedCategory, panelBody),
      selectLedger: click(categoryButton('Selecionar categoria', names.ledgerCategory)),
      deactivateLedger: click(ledgerCategory),
      revealLedger: wheelToward(ledgerCategory, panelBody),
      accept: click(formButton('Entendido')),
      cancel: click(formButton('Cancelar')),
      deactivate: click(formButton(deactivateAction)),
      drawer: at('button[aria-controls="hub-planning-drawer"]'),
      goals: at('[data-tab="METAS"]'),
      milestones: at('[data-tab="MARCOS"]'),
      fixed: at('[data-goal-filter="FIXED"]'),
      cycle: at('[data-goal-filter="CYCLE"]'),
      allMilestones: at('[data-milestone-filter="ALL"]'),
      create: at('[data-create]'),
      goalDescription: at(goalDescription),
      goalToday: click(todayType),
      goalDuration: click(formButton('1h')),
      goalColor: click(formButton('Âmbar')),
      saveGoal: click(formButton('Salvar Meta')),
      saveMilestone: click(formButton('Salvar Milestone')),
      milestoneAbandon: click(formButton('ABANDONADO')),
      createdMenu: click(goalMenu(createdGoal ? card(createdGoal.id) : null)),
      revealCreatedGoal: wheelToward(goalMenu(createdGoal ? card(createdGoal.id) : null), list),
      cycleMenu: click(goalMenu(card(ids.cycleGoal))),
      revealCycle: wheelToward(goalMenu(card(ids.cycleGoal)), list),
      fixedMenu: click(goalMenu(card(ids.fixedGoal))),
      revealFixed: wheelToward(goalMenu(card(ids.fixedGoal)), list),
      selectFixed: click(card(ids.fixedGoal)?.querySelector('[role="button"][aria-pressed]') ?? null),
      unlinkTarget: click(byName('Desvincular Meta')),
      editGoal: menuButton(editGoalTitle),
      completeGoal: menuButton('CONCLUIR META'),
      reopenGoal: menuButton('REABRIR META'),
      deactivateGoal: menuButton('DESATIVAR META'),
      mainMenu: click(milestoneMenu(main)),
      revealMain: wheelToward(milestoneMenu(main), list),
      createdMilestoneMenu: click(milestoneMenu(createdMilestoneCard)),
      revealCreatedMilestone: wheelToward(milestoneMenu(createdMilestoneCard), list),
      linkNewGoal: menuButton('VINCULAR META'),
      editMilestone: menuButton(editMilestoneTitle),
      completeMilestone: menuButton('CONCLUIR MARCO'),
      archiveMilestone: menuButton('ARQUIVAR MARCO'),
      abandonMilestone: menuButton('ABANDONAR MARCO'),
      reopenMilestone: menuButton('REABRIR MARCO'),
      deactivateMilestone: menuButton('DESATIVAR MARCO'),
      expandMain: click(main?.querySelector('button[aria-expanded="false"]') ?? null),
    },
  };
}).named('planningSurface');

type Surface = NonNullable<typeof surface.current>;
type PlanningStep = Step<Surface>;
type ActionName = keyof Surface['actions'];
type InputName = 'categoryInput' | 'goalTitle' | 'goalDescription' | 'milestoneTitle' | 'milestoneDescription';
const offer = (action: ActionName) => (state: Surface) => [state.actions[action]];
const press = (code: number) => () => [key(code)];
const escape = press(27);
const tabKey = press(9);
const end = press(35);
const home = press(36);
const goal = (state: Surface, id: string) => state.snapshot.goals.find((item) => item.goal.id === id);
const category = (state: Surface, id: string) => state.snapshot.categories.find((item) => item.id === id);
const milestone = (state: Surface, id: string = ids.milestone) => state.snapshot.milestones.find((item) => item.milestone.id === id);
const saveForm = (state: Surface) => !state.dialog;

function actionStep(name: string, action: ActionName, settled: PlanningStep['settled'], check?: PlanningStep['check']): PlanningStep {
  return { name, offers: offer(action), settled, check };
}

function enterText(name: string, field: InputName, value: string, expected = value): PlanningStep {
  return { name, offers: () => [typeText(value)], settled: (state) => state[field] === expected };
}

function onDialog(name: string, action: ActionName, title: string, check?: PlanningStep['check']): PlanningStep {
  return actionStep(name, action, (state) => state.dialog === title, check);
}

function keyStep(name: string, offers: PlanningStep['offers'], settled: PlanningStep['settled'], check?: PlanningStep['check']): PlanningStep {
  return { name, offers, settled, check };
}

function reveal(name: string, target: ActionName, wheel: ActionName): PlanningStep {
  return {
    name,
    offers: (state) => state.actions[target] ? ['Wait'] : [state.actions[wheel]],
    settled: (state) => Boolean(state.actions[target]),
  };
}

function openMenu(name: string, target: ActionName): PlanningStep {
  return actionStep(name, target, (state) => state.menu);
}

function planningTab(name: string, tab: 'METAS' | 'MARCOS'): PlanningStep {
  return actionStep(name, tab === 'METAS' ? 'goals' : 'milestones', (state) => state.tab === tab);
}

function openDrawer(): PlanningStep {
  return actionStep('open-planning-drawer', 'drawer',
    (state, before) => state.time - before.time >= 100 && state.drawerSettled && Boolean(state.actions.create));
}

function milestoneProgress(state: Surface, focus: number, count: number, completed: number) {
  const parent = milestone(state);
  const percentage = parent?.milestone.status === 'COMPLETED' ? 100 : Math.round(100 * completed / Math.max(1, count));
  return parent?.progress.accumulatedSec === focus && parent.progress.totalGoalsCount === count
    && parent.progress.completedGoalsCount === completed && parent.progress.percentage === percentage
    && (state.tab !== 'MARCOS' || state.mainProgress === String(percentage));
}

function fixedProgress(state: Surface, percentage: number) {
  const current = goal(state, ids.fixedGoal);
  return current?.progress.accumulatedSec === 360 && current.progress.percentage === percentage
    && Number(state.fixedGoalProgress) === percentage;
}

const categorySteps: PlanningStep[] = [
  onDialog('open-category-settings', 'settings', setupTitle),
  onDialog('blank-category-disables-advance', 'newCategory', 'NOVA CATEGORIA', (state) => state.categoryValidation),
  enterText('type-category-name', 'categoryInput', categoryName),
  actionStep('advance-to-category-icons', 'iconStage', (state) => state.categoryIcon === 'folder'),
  actionStep('choose-category-icon', 'icon', (state) => state.categoryIcon === 'biotech'),
  actionStep('back-preserves-category-draft', 'categoryBack', (state) => state.categoryInput !== null,
    (state) => state.categoryInput === categoryName),
  actionStep('advance-preserves-category-icon', 'iconStage', (state) => state.categoryIcon !== null,
    (state) => state.categoryIcon === 'biotech'),
  actionStep('save-one-uppercase-category', 'saveCategory', (state) => state.dialog === setupTitle && Boolean(state.createdCategoryId),
    (state, before) => state.snapshot.categories.length === before.snapshot.categories.length + 1
      && category(state, state.createdCategoryId!)?.name === categoryName.toUpperCase()
      && category(state, state.createdCategoryId!)?.icon === 'biotech'),
  reveal('reveal-created-category-edit', 'editCategory', 'revealCategoryEdit'),
  onDialog('open-current-category-values', 'editCategory', 'EDITAR CATEGORIA',
    (state) => state.categoryInput === categoryName.toUpperCase()),
  keyStep('move-to-end-of-category-name', end, () => true),
  enterText('edit-category-name', 'categoryInput', editSuffix, categoryName.toUpperCase() + editSuffix),
  actionStep('category-edit-keeps-current-icon', 'iconStage', (state) => state.categoryIcon !== null,
    (state) => state.categoryIcon === 'biotech'),
  actionStep('save-category-edit-with-same-id', 'saveEdit', (state) => state.dialog === setupTitle,
    (state, before) => state.createdCategoryId === before.createdCategoryId
      && category(state, state.createdCategoryId!)?.name === (categoryName + editSuffix).toUpperCase()
      && category(state, state.createdCategoryId!)?.icon === 'biotech'),
  reveal('reveal-edited-category', 'editCategory', 'revealCategoryEdit'),
  onDialog('reopen-edited-category', 'editCategory', 'EDITAR CATEGORIA',
    (state) => state.categoryInput === (categoryName + editSuffix).toUpperCase()),
  keyStep('close-edited-category', escape, (state) => state.dialog === setupTitle),
  reveal('return-to-default-category', 'deactivateDefault', 'revealDefaultCategory'),
  onDialog('default-category-is-protected', 'deactivateDefault', 'CATEGORIA PADRÃO',
    (state) => Boolean(category(state, 'cat_journal')?.isDefault)),
  actionStep('acknowledge-default-protection', 'accept', (state) => state.dialog === setupTitle,
    (state) => Boolean(category(state, 'cat_journal')?.isDefault)),
  reveal('reveal-category-with-active-goal', 'deactivateProtected', 'revealProtected'),
  onDialog('active-goal-blocks-category-deactivation', 'deactivateProtected', 'BLOQUEIO DE CATEGORIA',
    (state) => goal(state, ids.protectedGoal)?.goal.categoryId === ids.protectedCategory),
  actionStep('acknowledge-linked-category-protection', 'accept', (state) => state.dialog === setupTitle,
    (state) => Boolean(category(state, ids.protectedCategory)?.isActive && goal(state, ids.protectedGoal))),
  reveal('reveal-unlinked-category', 'deactivateLedger', 'revealLedger'),
  actionStep('select-unlinked-category', 'selectLedger', (state) => state.snapshot.selectedCategoryId === ids.ledgerCategory),
  onDialog('open-unlinked-category-deactivation', 'deactivateLedger', 'DESATIVAR CATEGORIA'),
  actionStep('cancel-category-deactivation', 'cancel', (state) => state.dialog === setupTitle,
    (state) => Boolean(category(state, ids.ledgerCategory)?.isActive && state.snapshot.selectedCategoryId === ids.ledgerCategory)),
  onDialog('reopen-unlinked-category-deactivation', 'deactivateLedger', 'DESATIVAR CATEGORIA'),
  actionStep('deactivate-category-keeps-history-and-restores-focus', 'deactivate',
    (state) => state.dialog === setupTitle && !category(state, ids.ledgerCategory),
    (state) => state.snapshot.planningRecords?.ledgerCategory?.isActive === false
      && state.snapshot.selectedCategoryId === state.snapshot.categories[0]?.id && state.newCategoryFocus
      && state.snapshot.stats.categoryBreakdown.some((row) => row.categoryId === ids.ledgerCategory && row.focusSec === 150)
      && state.snapshot.sessions.some((row) => row.id === ids.ledgerSession && row.actualFocusSec === 150)),
];

function focusField(name: string, id: string, offers = tabKey): PlanningStep {
  return keyStep(name, offers, (state) => state.fieldFocus === id);
}

function newGoalFields(): PlanningStep[] {
  return [
    onDialog('blank-goal-disables-save', 'create', newGoalTitle, (state) => state.goalValidation),
    enterText('type-goal-title', 'goalTitle', goalName),
    actionStep('focus-goal-description', 'goalDescription', (state) => state.fieldFocus === 'goal-desc-input'),
    enterText('type-goal-description', 'goalDescription', 'Descrição da meta'),
    focusField('focus-goal-milestone-select', 'goal-ms-select'),
    focusField('focus-goal-category-select', 'goal-category-select'),
    keyStep('choose-goal-category', end, (state) => state.goalCategory === ids.ledgerCategory),
    actionStep('choose-goal-for-today', 'goalToday', (state) => state.goalTypePressed),
    actionStep('choose-one-hour-goal', 'goalDuration', (state) => state.goalDurationPressed),
    actionStep('choose-amber-goal', 'goalColor', (state) => state.goalColorPressed),
    actionStep('save-new-goal-fields', 'saveGoal', (state) => saveForm(state) && Boolean(state.createdGoalId),
      (state, before) => {
        const created = goal(state, state.createdGoalId!)?.goal;
        return created?.description === 'Descrição da meta' && created.categoryId === ids.ledgerCategory
          && created.type === 'DAILY' && created.date === state.snapshot.sessions[0]?.date
          && created.targetDurationSec === 3600 && created.colorTheme === 'AMBER'
          && state.snapshot.goals.length === before.snapshot.goals.length + 1;
      }),
  ];
}

function editCycle(prefix: string): PlanningStep[] {
  return [
    reveal(prefix + '-reveal-cycle', 'cycleMenu', 'revealCycle'),
    openMenu(prefix + '-open-cycle-menu', 'cycleMenu'),
    onDialog(prefix + '-edit-cycle', 'editGoal', editGoalTitle),
    focusField(prefix + '-tab-description', 'goal-desc-input'),
    focusField(prefix + '-tab-milestone', 'goal-ms-select'),
  ];
}

const goalSteps: PlanningStep[] = [
  openDrawer(),
  ...newGoalFields(),
  reveal('reveal-created-goal-to-edit', 'createdMenu', 'revealCreatedGoal'),
  openMenu('open-created-goal-menu', 'createdMenu'),
  onDialog('show-current-goal-fields', 'editGoal', editGoalTitle,
    (state) => state.goalTitle === goalName && state.goalDescription === 'Descrição da meta'
      && state.goalCategory === ids.ledgerCategory && state.goalTypePressed && state.goalDurationPressed && state.goalColorPressed),
  keyStep('move-to-end-of-goal-title', end, () => true),
  enterText('edit-goal-title', 'goalTitle', editSuffix, goalName + editSuffix),
  actionStep('save-goal-edit-with-same-id', 'saveEdit', saveForm,
    (state, before) => state.createdGoalId === before.createdGoalId
      && goal(state, state.createdGoalId!)?.goal.title === goalName + editSuffix),
  actionStep('filter-cycle-goals', 'cycle', (state) => state.snapshot.filters.goals === 'CYCLE'),
  ...editCycle('link'),
  keyStep('link-inherits-milestone-category', end, (state) => state.goalMilestone === ids.milestone,
    (state) => state.goalCategory === 'cat_study' && state.goalTitle === names.cycleGoal),
  actionStep('save-existing-goal-link-and-aggregate-focus', 'saveEdit', saveForm,
    (state) => goal(state, ids.cycleGoal)?.goal.milestoneId === ids.milestone
      && goal(state, ids.cycleGoal)?.goal.categoryId === 'cat_study' && Number(state.cycleGoalProgress) === 45
      && milestoneProgress(state, 2340, 3, 1)
      && milestone(state)?.linkedGoals.find((item) => item.goal.id === ids.cycleGoal)?.progress.accumulatedSec === 1080),
  ...editCycle('unlink'),
  keyStep('select-empty-goal-link', home, (state) => state.goalMilestone === ''),
  actionStep('unlink-preserves-goal-and-focus-history', 'saveEdit', saveForm,
    (state) => !goal(state, ids.cycleGoal)?.goal.milestoneId && goal(state, ids.cycleGoal)?.progress.accumulatedSec === 1080
      && milestoneProgress(state, 1260, 2, 1)
      && !milestone(state)?.linkedGoals.some((item) => item.goal.id === ids.cycleGoal)),
  actionStep('filter-fixed-daily-goals', 'fixed', (state) => state.snapshot.filters.goals === 'FIXED'),
  reveal('reveal-fixed-goal-with-today-progress', 'selectFixed', 'revealFixed'),
  actionStep('select-fixed-goal-target', 'selectFixed', (state) => state.commitment,
    (state) => state.snapshot.selectedGoalId === ids.fixedGoal && state.launch === 'INICIAR FOCO (24 MIN)'
      && fixedProgress(state, 20) && !goal(state, ids.historicalGoal) && milestoneProgress(state, 1260, 2, 1)),
  actionStep('unlink-target-restores-free-duration', 'unlinkTarget', (state) => !state.commitment,
    (state) => state.snapshot.selectedGoalId === null && state.timer === '45:00' && state.launch === 'INICIAR FOCO'),
  reveal('reveal-fixed-goal-after-unlinking-target', 'selectFixed', 'revealFixed'),
  actionStep('select-target-for-manual-completion', 'selectFixed', (state) => state.commitment),
  reveal('reveal-fixed-goal-completion-menu', 'fixedMenu', 'revealFixed'),
  openMenu('open-goal-completion-menu', 'fixedMenu'),
  actionStep('complete-goal-preserves-focus-and-clears-target', 'completeGoal',
    (state) => goal(state, ids.fixedGoal)?.goal.status === 'COMPLETED' && milestone(state)?.progress.completedGoalsCount === 2,
    (state) => fixedProgress(state, 100) && milestoneProgress(state, 1260, 2, 2)
      && !state.commitment && state.snapshot.selectedGoalId === null && state.timer === '45:00'),
  reveal('reveal-completed-goal-menu', 'fixedMenu', 'revealFixed'),
  openMenu('open-goal-reopen-menu', 'fixedMenu'),
  actionStep('reopen-goal-restores-computed-progress', 'reopenGoal',
    (state) => goal(state, ids.fixedGoal)?.goal.status === 'ACTIVE' && milestone(state)?.progress.completedGoalsCount === 1,
    (state) => fixedProgress(state, 20) && milestoneProgress(state, 1260, 2, 1)),
  reveal('reveal-reopened-goal-menu', 'fixedMenu', 'revealFixed'),
  openMenu('open-goal-deactivation-menu', 'fixedMenu'),
  onDialog('open-goal-deactivation-confirmation', 'deactivateGoal', 'DESATIVAR META'),
  actionStep('deactivate-goal-removes-aggregate-with-history-intact', 'deactivate',
    (state) => saveForm(state) && !goal(state, ids.fixedGoal) && milestone(state)?.progress.totalGoalsCount === 1,
    (state) => state.snapshot.planningRecords?.fixedGoal?.isActive === false && milestoneProgress(state, 180, 1, 1)
      && state.fixedGoalProgress === null && state.snapshot.persistedSessions.filter((row) => row.goalId === ids.fixedGoal).length === 2),
];

function appendToMilestoneTitle(): PlanningStep[] {
  return [
    keyStep('move-to-end-of-milestone-title', end, () => true),
    enterText('edit-milestone-title', 'milestoneTitle', editSuffix, milestoneName + editSuffix),
  ];
}

function enterDate(): PlanningStep[] {
  // The pinned Chromium uses month/day/year segments with the en-US date input.
  return [...'12312030'].map((digit, index) => keyStep('enter-milestone-date-digit-' + (index + 1),
    press(48 + Number(digit)), index === 7 ? (state) => state.milestoneDate === '2030-12-31' : () => true));
}

function milestoneMenuSteps(prefix: string): PlanningStep[] {
  return [
    reveal(prefix + '-reveal-milestone', 'mainMenu', 'revealMain'),
    openMenu(prefix + '-open-milestone-menu', 'mainMenu'),
  ];
}

function lifecycle(name: string, action: ActionName, status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ABANDONED'): PlanningStep {
  const completed = status === 'COMPLETED' ? 2 : 0;
  const percentage = status === 'COMPLETED' ? 100 : 20;
  return actionStep(name, action,
    (state) => saveForm(state) && milestone(state)?.milestone.status === status,
    (state) => milestoneProgress(state, 1260, 2, completed)
      && milestone(state)?.linkedGoals.every((item) => item.goal.status === status)
      && Number(state.linkedFixedProgress) === percentage
      && ((status === 'ARCHIVED' || status === 'ABANDONED') ? !goal(state, ids.fixedGoal)
        : goal(state, ids.fixedGoal)?.goal.status === status && goal(state, ids.fixedGoal)?.progress.percentage === percentage)
      && !goal(state, ids.historicalGoal));
}

const milestoneSteps: PlanningStep[] = [
  openDrawer(),
  planningTab('open-milestone-tab', 'MARCOS'),
  actionStep('show-all-milestone-lifecycle-states', 'allMilestones', (state) => state.snapshot.filters.milestones === 'ALL'),
  onDialog('blank-milestone-disables-save', 'create', newMilestoneTitle, (state) => state.milestoneValidation),
  enterText('type-milestone-title', 'milestoneTitle', milestoneName),
  focusField('create-focus-description', 'ms-desc-input'),
  enterText('type-milestone-description', 'milestoneDescription', 'Nota'),
  focusField('create-focus-category', 'ms-category-select'),
  keyStep('choose-milestone-category', end, (state) => state.milestoneCategory === ids.ledgerCategory),
  focusField('focus-milestone-date', 'ms-target-date'),
  ...enterDate(),
  actionStep('save-new-milestone-fields', 'saveMilestone', (state) => saveForm(state) && Boolean(state.createdMilestoneId),
    (state, before) => {
      const created = milestone(state, state.createdMilestoneId!)?.milestone;
      return created?.description === 'Nota' && created.categoryId === ids.ledgerCategory
        && created.targetDate === '2030-12-31' && created.status === 'ACTIVE'
        && state.snapshot.milestones.length === before.snapshot.milestones.length + 1;
    }),
  reveal('reveal-created-milestone-to-edit', 'createdMilestoneMenu', 'revealCreatedMilestone'),
  openMenu('open-created-milestone-menu', 'createdMilestoneMenu'),
  onDialog('show-current-milestone-fields', 'editMilestone', editMilestoneTitle,
    (state) => state.milestoneTitle === milestoneName && state.milestoneDescription === 'Nota'
      && state.milestoneCategory === ids.ledgerCategory && state.milestoneDate === '2030-12-31'),
  ...appendToMilestoneTitle(),
  focusField('edit-focus-milestone-description', 'ms-desc-input'),
  keyStep('move-to-end-of-milestone-description', end, () => true),
  ...['Not', 'No', 'N', ''].map((value, index) => keyStep('clear-milestone-description-character-' + (index + 1),
    press(8), (state) => state.milestoneDescription === value)),
  focusField('edit-focus-milestone-category', 'ms-category-select'),
  keyStep('clear-milestone-category', home, (state) => state.milestoneCategory === ''),
  focusField('edit-focus-milestone-date', 'ms-target-date'),
  keyStep('clear-milestone-date', press(8), (state) => state.milestoneDate === ''),
  actionStep('save-milestone-edit-with-same-id-and-cleared-fields', 'saveEdit', saveForm,
    (state, before) => {
      const updated = milestone(state, state.createdMilestoneId!)?.milestone;
      return state.createdMilestoneId === before.createdMilestoneId && updated?.title === milestoneName + editSuffix
        && !updated.description && !updated.categoryId && !updated.targetDate;
    }),
  ...milestoneMenuSteps('link-new-goal'),
  onDialog('milestone-prefills-goal-link-and-category', 'linkNewGoal', newGoalTitle,
    (state) => state.goalMilestone === ids.milestone && state.goalCategory === 'cat_study'
      && milestoneProgress(state, 1260, 2, 1)),
  keyStep('cancel-prelinked-goal-draft', escape, saveForm),
  actionStep('expand-milestone-shows-linked-goal-progress', 'expandMain',
    (state) => state.linkedFixedProgress !== null, (state) => Number(state.linkedFixedProgress) === 20),
  ...milestoneMenuSteps('complete'),
  lifecycle('complete-milestone-cascades-and-recalculates', 'completeMilestone', 'COMPLETED'),
  ...milestoneMenuSteps('archive'),
  lifecycle('archive-milestone-removes-children-from-daily-projection', 'archiveMilestone', 'ARCHIVED'),
  ...milestoneMenuSteps('abandon'),
  onDialog('open-milestone-lifecycle-editor', 'editMilestone', editMilestoneTitle,
    (state) => state.milestoneStatus === 'ARQUIVADO'),
  actionStep('choose-abandoned-lifecycle-in-editor', 'milestoneAbandon', (state) => state.milestoneStatus === 'ABANDONADO'),
  lifecycle('abandon-milestone-from-editor-refreshes-projections', 'saveEdit', 'ABANDONED'),
  ...milestoneMenuSteps('reopen'),
  lifecycle('reopen-milestone-restores-children-and-focus', 'reopenMilestone', 'ACTIVE'),
  ...milestoneMenuSteps('abandon-from-menu'),
  lifecycle('abandon-milestone-from-menu-refreshes-projections', 'abandonMilestone', 'ABANDONED'),
  ...milestoneMenuSteps('reopen-after-abandon'),
  lifecycle('reopen-after-abandon-keeps-earned-focus', 'reopenMilestone', 'ACTIVE'),
  ...milestoneMenuSteps('cancel-deactivation'),
  onDialog('open-milestone-deactivation-confirmation', 'deactivateMilestone', 'DESATIVAR MARCO'),
  actionStep('cancel-milestone-deactivation', 'cancel', saveForm,
    (state) => milestoneProgress(state, 1260, 2, 0) && milestone(state)?.milestone.isActive === true),
  ...milestoneMenuSteps('confirm-deactivation'),
  onDialog('reopen-milestone-deactivation-confirmation', 'deactivateMilestone', 'DESATIVAR MARCO'),
  actionStep('deactivate-milestone-preserves-linked-goals-and-history', 'deactivate',
    (state) => saveForm(state) && !milestone(state) && state.mainProgress === null,
    (state) => state.snapshot.planningRecords?.milestone?.isActive === false
      && goal(state, ids.fixedGoal)?.goal.isActive === true && goal(state, ids.fixedGoal)?.goal.milestoneId === ids.milestone
      && state.snapshot.planningRecords?.historicalGoal?.isActive === true
      && state.snapshot.planningRecords?.historicalGoal?.milestoneId === ids.milestone),
];

export const { targetedActions, settledTransitionsHold } = scenario('planning', (state) => {
  if (state.snapshot.fixture === 'planning-categories') return categorySteps;
  if (state.snapshot.fixture === 'planning-goals') return goalSteps;
  return milestoneSteps;
}, surface);

export const planningKeepsSeededFocusHistory = always(() => {
  const state = surface.current;
  if (!state) return true;
  const { persistedSessions, sessions, session, stats } = state.snapshot;
  const unique = new Set(persistedSessions.map(({ id }) => id));
  const sessionFocus = (id: string) => persistedSessions
    .filter((row) => row.goalId === id).reduce((sum, row) => sum + row.actualFocusSec, 0);
  return !session.activeSession && unique.size === 6 && persistedSessions.length === 6
    && sessions.length === 3 && stats.totalFocusSec === 990
    && sessionFocus(ids.fixedGoal) === 1080 && sessionFocus(ids.cycleGoal) === 1080
    && sessionFocus(ids.historicalGoal) === 180
    && persistedSessions.every((row) => row.status === 'COMPLETED');
});
