import { extract, type Action } from '@antithesishq/bombadil/browser';
import {
  click, dialog, drawerSettled, findButton, hitPoint, key, label, scenario, type Snapshot, type Step, typeText,
} from './browser.ts';

export { browserHasNoUnexpectedErrors, harnessInstalls } from './browser.ts';

const settings = 'AJUSTES DO BLOCO';
const history = 'HISTÓRICO DE HOJE';
const stats = 'ESTATÍSTICAS DO DIA';
const timedPause = 'PAUSA TEMPORIZADA';
const category = 'NOVA CATEGORIA';
const newGoal = 'NOVA META';
const newMilestone = 'NOVO MARCO';
const menuSelector = '[role="menu"][aria-label="Ações do planejamento"]';

function bounds(element: Element | null) {
  if (!element) return null;
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return [left, top, right, bottom];
}

function scrollArea(element: Element | null, fixed: Array<Element | null>, last: Element | null) {
  if (!element) return null;
  const origin = hitPoint(element);
  const top = element.scrollTop;
  const max = element.scrollHeight - element.clientHeight;
  return {
    top,
    max,
    origin,
    lastReachable: Boolean(last && hitPoint(last)),
    fixed: fixed.map(bounds),
    down: origin && { ScrollDown: { origin, distance: max - top + 10 } } satisfies Action,
    up: origin && { ScrollUp: { origin, distance: top + 10 } } satisfies Action,
  };
}

const surface = extract(({ document, window, lastAction }) => {
  const snapshot = (window as unknown as { __MARROW_BOMBADIL__?: { read: () => Snapshot } }).__MARROW_BOMBADIL__?.read();
  if (!snapshot) return null;
  const q = (selector: string) => document.querySelector(selector);
  const button = (name: string, root: ParentNode = document) => findButton(root, name);
  const setup = dialog(document, settings);
  const panel = setup ?? dialog(document, history) ?? dialog(document, stats);
  const form = [category, newGoal, newMilestone, 'EDITAR META', 'EDITAR MARCO'].find((name) => dialog(document, name)) ?? null;
  const formElement = form && dialog(document, form);
  const formInput = formElement ? formElement.querySelector<HTMLInputElement>('#cat-name-input, #goal-title-input, #ms-title-input') : null;
  const mission = document.querySelector<HTMLInputElement>('input[id$="-focus-mission"]');
  const focus = document.activeElement;
  const toggle = q('button[aria-controls="hub-planning-drawer"]');
  const drawer = q('aside[aria-label="Painel de Metas e Marcos"]');
  const tab = q('[role="tab"][aria-selected="true"]');
  const list = q('[role="tabpanel"]');
  const menu = q(menuSelector);
  const frame = q('.hub-screen');
  const closePanel = panel && button('Fechar painel', panel);
  const panelBody = panel?.querySelector('[data-panel-scroll]') ?? null;
  const lastPanel = setup
    ? button('Editar categoria: Categoria de painel 23', setup)
    : panel?.querySelector('section[aria-label="Sessões de hoje"] > article:last-child')
      ?? panel?.querySelector('section[aria-label="Foco por categoria"] > div:last-child') ?? null;
  const milestoneCard = q('[data-milestone-id="bombadil-hub-milestone-0"]');
  const linked = milestoneCard?.querySelector('[data-linked-goal-scroll]') ?? null;
  const listRect = list?.getBoundingClientRect();
  const linkedRect = linked?.getBoundingClientRect();
  const linkedClip = listRect && linkedRect ? linkedRect.bottom - listRect.bottom + 4 : null;
  const parentWheelPoint = listRect && { x: listRect.left + 2, y: (listRect.top + listRect.bottom) / 2 };
  const parentWheelAvailable = parentWheelPoint && document.elementFromPoint(parentWheelPoint.x, parentWheelPoint.y) === list;
  const goalMenu = list?.querySelector(':scope > [data-goal-id] button[aria-label^="Abrir menu da meta:"]') ?? null;
  const milestoneMenu = milestoneCard?.querySelector('button[aria-label^="Abrir menu do marco:"]') ?? null;
  const formFocusables = formElement
    ? [...formElement.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')]
    : [];
  const nav = q('nav[aria-label="Menu Peripheral"]');
  const launch = q('button[aria-label^="INICIAR FOCO"]');
  const tabs = q('[role="tablist"]');
  const filterBar = q('[aria-label^="Filtrar"]');
  const planningHeader = drawer?.querySelector('header') ?? null;
  const allocation = q('[aria-label="Alocação de energia"]');
  const root = document.documentElement;
  const body = document.body;
  const width = window.innerWidth;
  const height = window.innerHeight;

  return {
    lastAction,
    control: new URL(window.location.href).searchParams.get('control'),
    time: window.performance.now(),
    fontsReady: document.fonts.status === 'loaded',
    drawerSettled: drawerSettled(document),
    active: snapshot.session.activeSession?.id ?? null,
    paused: snapshot.session.isPaused,
    recordCount: snapshot.persistedSessions.length,
    hub: Boolean(frame),
    timedPause: Boolean(dialog(document, timedPause)),
    expanded: toggle?.getAttribute('aria-expanded') === 'true',
    drawerInert: drawer?.hasAttribute('inert') ?? false,
    drawerHidden: drawer?.getAttribute('aria-hidden') === 'true',
    tab: tab?.getAttribute('data-tab') ?? null,
    focusedTab: focus?.getAttribute('data-tab') ?? null,
    tabPanelAgrees: Boolean(tab && tab.id === list?.getAttribute('aria-labelledby')
      && list?.id === tab.getAttribute('aria-controls')
      && (tab.getAttribute('data-tab') === 'METAS' ? list.querySelector('[data-goal-id]') : list.querySelector('[data-milestone-id]'))),
    goalFilter: q('[data-goal-filter][aria-pressed="true"]')?.getAttribute('data-goal-filter') ?? null,
    milestoneFilter: q('[data-milestone-filter][aria-pressed="true"]')?.getAttribute('data-milestone-filter') ?? null,
    panel: panel ? label(panel.querySelector('header h2')!) : null,
    panelInert: setup?.parentElement?.hasAttribute('inert') ?? false,
    panelHidden: setup?.parentElement?.getAttribute('aria-hidden') === 'true',
    form,
    formValue: formInput?.value ?? null,
    formFocus: Boolean(formInput && focus === formInput),
    formFirst: Boolean(focus && focus === formFocusables[0]),
    formLast: Boolean(focus && focus === formFocusables.at(-1)),
    formDisableAdvance: formElement ? Boolean(button('Escolher ícone', formElement)?.matches(':disabled')) : false,
    menu: Boolean(menu),
    firstMenuFocus: Boolean(menu && focus === menu.querySelector('[role="menuitem"]')),
    focusLabel: focus && label(focus),
    focusCreate: Boolean(focus?.matches('[data-create]')),
    focusNewCategory: Boolean(focus?.matches('[data-new-category]')),
    focusClosePanel: Boolean(closePanel && focus === closePanel),
    focusMission: Boolean(mission && focus === mission),
    mission: mission?.value ?? null,
    focusBody: focus === body,
    layout: {
      width, height,
      scroll: [window.scrollX, window.scrollY, root.scrollWidth - root.clientWidth,
        root.scrollHeight - root.clientHeight, body.scrollWidth - body.clientWidth, body.scrollHeight - body.clientHeight],
      frame: bounds(frame),
      header: bounds(q('.hub-screen > div')),
      stage: bounds(q('.split-plane')),
      footer: bounds(q('.hub-screen > footer')),
      dock: bounds(nav),
      launch: bounds(launch),
      actionsHittable: ['ESTATÍSTICAS', 'DASHBOARD', 'CICLOS', 'HISTÓRICO', 'AJUSTES']
        .map((name) => button(name)).every((element) => element && hitPoint(element)) && Boolean(launch && hitPoint(launch)),
    },
    list: scrollArea(list, [planningHeader, tabs, filterBar, allocation], list?.lastElementChild ?? null),
    linked: scrollArea(linked, [q('[data-milestone-header]'), q('[data-link-goal]')], linked?.lastElementChild ?? null),
    linkedClip,
    panelBody: scrollArea(panelBody, [panel?.querySelector('header') ?? null, closePanel], lastPanel),
    actions: {
      toggle: click(toggle),
      goals: click(q('[data-tab="METAS"]')),
      milestones: click(q('[data-tab="MARCOS"]')),
      fixed: click(q('[data-goal-filter="FIXED"]')),
      allGoals: click(q('[data-goal-filter="ALL"]')),
      allMilestones: click(q('[data-milestone-filter="ALL"]')),
      cycles: click(button('CICLOS')),
      settings: click(button('AJUSTES')),
      configure: click(button('CONFIGURAR BLOCO')),
      stats: click(button('ESTATÍSTICAS')),
      dashboard: click(button('DASHBOARD')),
      history: click(button('HISTÓRICO')),
      closePanel: click(closePanel),
      newCategory: click(q('[data-new-category]')),
      mission: click(mission),
      create: click(q('[data-create]')),
      goalMenu: click(goalMenu),
      milestoneMenu: click(milestoneMenu),
      menuGoalEdit: click(menu && button('EDITAR META', menu)),
      menuMilestoneEdit: click(menu && button('EDITAR MARCO', menu)),
      expandMilestone: click(milestoneCard?.querySelector('button[aria-expanded="false"]') ?? null),
      alignLinked: parentWheelPoint && parentWheelAvailable && linkedClip !== null && linkedClip > 1
        ? { ScrollDown: { origin: parentWheelPoint, distance: Math.ceil(linkedClip) } } as Action
        : null,
      outside: click(q('.hub-screen h1')),
    },
    goalMenuLabel: goalMenu && label(goalMenu),
    milestoneMenuLabel: milestoneMenu && label(milestoneMenu),
  };
}).named('hubSurface');

type Surface = NonNullable<typeof surface.current>;
type HubStep = Step<Surface>;
type ActionName = keyof Surface['actions'];
type ScrollOwner = 'list' | 'linked' | 'panelBody';
type Layout = Surface['layout'];
const offer = (...names: ActionName[]) => (state: Surface) => names.map((name) => state.actions[name]);
const press = (code: number) => () => [key(code)];
const escape = press(27);
const tabKey = press(9);
const space = press(32);
const unchangedSession = (state: Surface, before: Surface) => state.hub
  && state.active === null && state.recordCount === before.recordCount;

function closeEnough(a: (number[] | null)[], b: (number[] | null)[]) {
  return a.every((rect, index) => rect && b[index] && rect.every((edge, i) => Math.abs(edge - b[index]![i]) <= 1));
}

function contained(layout: Layout) {
  const { width, height, frame, header, stage, footer } = layout;
  return ((width === 1336 && height === 768) || (width === 1920 && height === 1080))
    && layout.scroll.every((value) => Math.abs(value) <= 1) && Boolean(frame && header && stage && footer
      && frame[0] >= -1 && frame[1] >= -1 && frame[2] <= width + 1 && frame[3] <= height + 1
      && header[3] <= stage[1] + 1 && stage[3] <= footer[1] + 1);
}

function drawerStep(name: string, expanded: boolean, control: ActionName = 'toggle'): HubStep {
  return {
    name, offers: offer(control),
    settled: (state, before) => state.time - before.time >= 100 && state.drawerSettled,
    check: (state, before) => state.expanded === expanded && state.drawerHidden === !expanded
      && state.drawerInert === !expanded && contained(state.layout) && state.layout.actionsHittable
      && closeEnough(
        [state.layout.frame, state.layout.header, state.layout.stage, state.layout.footer, state.layout.dock, state.layout.launch],
        [before.layout.frame, before.layout.header, before.layout.stage, before.layout.footer, before.layout.dock, before.layout.launch],
      )
      && (control !== 'cycles' || (state.tab === 'METAS' && state.goalFilter === 'CYCLE')),
  };
}

function selectTab(tab: 'METAS' | 'MARCOS', offers: HubStep['offers'], name: string): HubStep {
  return { name, offers, settled: (state) => state.tab === tab,
    check: (state) => state.focusedTab === tab && state.tabPanelAgrees };
}

function scrollToEdge(name: string, owner: ScrollOwner, direction: 'down' | 'up' = 'down'): HubStep {
  return {
    name, offers: (state) => [state[owner]?.[direction] ?? null],
    settled: (state) => Boolean(state[owner] && (direction === 'down' ? state[owner].max - state[owner].top <= 1 : state[owner].top <= 1)),
    check: (state, before) => {
      const previous = before[owner];
      const current = state[owner];
      return Boolean(previous && current && (direction === 'down'
        ? current.top > previous.top && current.lastReachable : current.top < previous.top)
        && contained(state.layout) && closeEnough(current.fixed, previous.fixed)
        && (owner !== 'linked' || state.list?.top === before.list?.top));
    },
  };
}

function openPanel(name: string, trigger: ActionName, title: string): HubStep {
  return { name, offers: offer(trigger), settled: (state) => state.panel === title,
    check: (state) => state.focusClosePanel && !state.panelInert };
}

function closePanel(name: string, focusLabel: string, offers: HubStep['offers']): HubStep {
  return { name, offers, settled: (state) => state.panel === null, check: (state) => state.focusLabel === focusLabel };
}

function openForm(name: string, title: string, trigger: ActionName, expected: 'empty' | 'populated'): HubStep {
  return { name, offers: offer(trigger), settled: (state) => state.form === title,
    check: (state) => state.formFocus && (expected === 'empty' ? state.formValue === '' : !!state.formValue) };
}

function closeForm(name: string, check: HubStep['check']): HubStep {
  return { name, offers: escape, settled: (state) => !state.form, check };
}

function draftReset(prefix: string, title: string): HubStep[] {
  return [
    openForm(`open-${prefix}-form`, title, 'create', 'empty'),
    { name: `draft-${prefix}`, offers: () => [typeText('Cancelar rascunho')], settled: (state) => state.formValue === 'Cancelar rascunho' },
    closeForm(`cancel-${prefix}-draft`, (state) => state.focusCreate),
    openForm(`reopen-${prefix}-with-defaults`, title, 'create', 'empty'),
    closeForm(`close-reopened-${prefix}`, (state) => state.focusCreate),
  ];
}

function openMenu(name: string, trigger: ActionName): HubStep {
  return { name, offers: offer(trigger), settled: (state) => state.menu, check: (state) => state.firstMenuFocus };
}

const steps: HubStep[] = [
  {
    name: 'closed-drawer-frame',
    settled: (state, before) => state.fontsReady && state.time - before.time >= 600
      && Boolean(state.actions.toggle && state.layout.actionsHittable),
    check: (state) => !state.expanded && state.drawerHidden && state.drawerInert && contained(state.layout),
  },
  drawerStep('open-drawer-frame', true),
  selectTab('MARCOS', offer('milestones'), 'click-milestone-tab'),
  selectTab('METAS', press(37), 'arrow-left-to-goals'),
  selectTab('MARCOS', press(39), 'arrow-right-to-milestones'),
  selectTab('METAS', press(36), 'home-to-goals'),
  selectTab('MARCOS', press(35), 'end-to-milestones'),
  { name: 'filter-all-milestones', offers: offer('allMilestones'), settled: (state) => state.milestoneFilter === 'ALL' },
  selectTab('METAS', offer('goals'), 'click-goal-tab'),
  { name: 'filter-fixed-goals', offers: offer('fixed'), settled: (state) => state.goalFilter === 'FIXED' },
  { name: 'restore-all-goals', offers: offer('allGoals'), settled: (state) => state.goalFilter === 'ALL' },
  scrollToEdge('drawer-list-scroll-and-reach-last', 'list'),
  scrollToEdge('drawer-scroll-back-to-goal-menu', 'list', 'up'),
  openMenu('open-goal-menu-focuses-first-item', 'goalMenu'),
  { name: 'dismiss-goal-menu-with-escape', offers: escape, settled: (state) => !state.menu,
    check: (state) => state.focusLabel === state.goalMenuLabel },
  openMenu('reopen-goal-menu', 'goalMenu'),
  { name: 'space-owned-by-goal-menu', offers: space, settled: (state) => !state.menu, check: unchangedSession },
  openMenu('open-goal-menu-for-edit', 'goalMenu'),
  openForm('goal-edit-focuses-title', 'EDITAR META', 'menuGoalEdit', 'populated'),
  closeForm('close-goal-edit-restores-trigger', (state) => state.focusLabel === state.goalMenuLabel),
  ...draftReset('goal', newGoal),
  selectTab('MARCOS', offer('milestones'), 'show-milestone-cards'),
  openMenu('open-milestone-menu-focuses-first-item', 'milestoneMenu'),
  { name: 'outside-click-dismisses-milestone-menu', offers: offer('outside'), settled: (state) => !state.menu },
  openMenu('reopen-milestone-menu', 'milestoneMenu'),
  openForm('milestone-edit-focuses-title', 'EDITAR MARCO', 'menuMilestoneEdit', 'populated'),
  closeForm('close-milestone-edit-restores-trigger', (state) => state.focusLabel === state.milestoneMenuLabel),
  ...draftReset('milestone', newMilestone),
  { name: 'expand-milestone-scroll-owner', offers: offer('expandMilestone'), settled: (state) => Boolean(state.linked) },
  {
    name: 'position-nested-scroll-region-in-drawer',
    offers: (state) => state.linkedClip !== null && state.linkedClip <= 1 ? ['Wait'] : [state.actions.alignLinked],
    settled: (state) => state.linkedClip !== null && state.linkedClip <= 1 && Boolean(state.linked?.origin),
    check: (state, before) => contained(state.layout) && state.linked?.top === 0
      && ((before.linkedClip ?? 0) <= 1 || (state.list?.top ?? 0) > (before.list?.top ?? 0)),
  },
  scrollToEdge('linked-goal-scroll-and-reach-last', 'linked'),
  drawerStep('close-drawer-frame', false),
  drawerStep('cycles-opens-filtered-goals', true, 'cycles'),
  drawerStep('close-cycle-drawer', false),
  { ...drawerStep('reopen-retains-cycle-filter', true),
    check: (state, before, action) => drawerStep('reopen', true).check!(state, before, action)
      && state.tab === 'METAS' && state.goalFilter === 'CYCLE' },
  drawerStep('close-drawer-before-panels', false),
  openPanel('open-stats-panel', 'dashboard', stats),
  scrollToEdge('stats-panel-scroll-keeps-title-and-close-fixed', 'panelBody'),
  closePanel('close-stats-by-click', 'DASHBOARD', offer('closePanel')),
  openPanel('open-history-panel', 'history', history),
  scrollToEdge('history-panel-scroll-keeps-title-and-close-fixed', 'panelBody'),
  closePanel('escape-history-restores-trigger', 'HISTÓRICO', escape),
  openPanel('open-settings-panel', 'settings', settings),
  { name: 'focus-mission', offers: offer('mission'), settled: (state) => state.focusMission },
  { name: 'space-types-in-mission', offers: space, settled: (state) => state.mission === ' ', check: unchangedSession },
  {
    name: 'open-nested-category-suspends-settings', offers: offer('newCategory'),
    settled: (state) => state.form === category,
    check: (state) => state.formFocus && state.panelInert && state.panelHidden && state.formDisableAdvance,
  },
  { name: 'type-category-draft', offers: () => [typeText('Rascunho')], settled: (state) => state.formValue === 'Rascunho' },
  // From the active name input, Tab reaches Cancel and then the enabled advance control.
  { name: 'tab-to-category-cancel', offers: tabKey, settled: (state) => state.focusLabel === 'CANCELAR' },
  { name: 'tab-to-last-category-control', offers: tabKey, settled: (state) => state.formLast },
  { name: 'tab-wraps-inside-top-dialog', offers: tabKey, settled: () => true,
    check: (state) => state.formFirst && state.panelInert },
  { name: 'space-owned-by-modal-close-button', offers: space, settled: (state) => !state.form,
    check: (state, before) => unchangedSession(state, before) && state.focusNewCategory && !state.panelInert },
  openForm('reopen-category-clears-draft', category, 'newCategory', 'empty'),
  closeForm('escape-category-restores-new-category-trigger', (state) => state.focusNewCategory && !state.panelInert),
  scrollToEdge('settings-panel-scroll-keeps-title-and-close-fixed', 'panelBody'),
  closePanel('escape-settings-restores-trigger', 'AJUSTES', escape),
  { name: 'space-owned-by-settings-trigger', offers: space, settled: (state) => state.panel === settings,
    check: unchangedSession },
  closePanel('close-settings-after-space', 'AJUSTES', offer('closePanel')),
  { name: 'focus-noninteractive-hub-surface', offers: offer('outside'), settled: (state) => state.focusBody },
  { name: 'idle-space-starts-exactly-one-session', offers: space, settled: (state) => state.hub && Boolean(state.active),
    check: (state, before) => Boolean(state.active) && state.recordCount === before.recordCount + 1 },
  {
    name: 'running-space-leaves-session-running', offers: space, settled: () => true,
    check: (state, before) => state.hub && state.focusBody && state.active === before.active
      && !state.paused && !state.timedPause && state.recordCount === before.recordCount,
  },
];

export const { targetedActions, settledTransitionsHold } = scenario('hub', () => steps, surface);
