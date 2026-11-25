import { always } from '@antithesishq/bombadil';
import { extract, type Action } from '@antithesishq/bombadil/browser';
import {
  click, dialog, findButton, scenario, type Snapshot, type Step, typeText,
} from './browser.ts';

export { browserHasNoUnexpectedErrors, harnessInstalls } from './browser.ts';

const controls = '[aria-label="Controles da sessão ativa"]';
const note = 'Mudança de prioridade';
const historyTitle = 'HISTÓRICO DE HOJE';
const oldSession = 'bombadil-interrupted-1';
const expirySession = 'bombadil-expiry-1';

const surface = extract(({ document, window, lastAction }) => {
  const api = (window as unknown as { __MARROW_BOMBADIL__?: { read: () => Snapshot } }).__MARROW_BOMBADIL__;
  const snapshot = api?.read();
  if (!snapshot) return null;
  const history = dialog(document, historyTitle);
  const interruption = dialog(document, 'INTERROMPER BLOCO');
  const reason = document.querySelector<HTMLInputElement>('#interrupt-reason-input');
  const historyResume = history?.querySelector('button[aria-label^="Retomar: Bombadil fixture"]') ?? null;
  const hubControls = document.querySelector(controls);
  const button = (name: string, root: ParentNode = document) => click(findButton(root, name));
  const start = document.querySelector('button[aria-label^="INICIAR FOCO"]');
  const back = document.querySelector('button[aria-label="VOLTAR AO FOCO"]');
  return {
    snapshot,
    lastAction,
    control: new URL(window.location.href).searchParams.get('control'),
    time: window.performance.now(),
    hub: Boolean(document.querySelector('.hub-screen')),
    hubControls: Boolean(hubControls),
    history: Boolean(history),
    historyResumeDisabled: historyResume?.matches(':disabled') ?? false,
    interruption: Boolean(interruption || reason),
    reason: reason?.value ?? null,
    reasonFocused: Boolean(reason && document.activeElement === reason),
    actions: {
      start: click(start, true),
      hub: button('HUB INICIAL'),
      concentration: click(back, true),
      definedPauses: ['+5m Café', '+10m Respirar', '+15m Alongar', 'PAUSAR SESSÃO'].map((name) => button(name)),
      freePause: hubControls && button('PAUSA LIVRE', hubControls),
      concentrationResume: button('RETOMAR FOCO'),
      history: button('HISTÓRICO'),
      closeHistory: history && button('Fechar painel', history),
      historyResume: click(historyResume),
      interrupt: button('Interromper / Abortar Sessão'),
      cancelInterrupt: button('Voltar ao Foco'),
      reason: click(reason),
      confirmInterrupt: button('Confirmar Interrupção'),
      finish: button('CONCLUIR BLOCO & VOLTAR AO HUB'),
    },
  };
}).named('sessionSurface');

type Surface = NonNullable<typeof surface.current>;
type SessionStep = Step<Surface>;
type ActionName = Exclude<keyof Surface['actions'], 'definedPauses'>;
const offer = (name: ActionName) => (state: Surface) => [state.actions[name]];
const timer = (state: Surface) => state.snapshot.session;
const active = (state: Surface) => timer(state).activeSession;
const focus = (state: Surface) => active(state)?.actualFocusSec ?? 0;
const historyRow = (state: Surface, id?: string) => state.snapshot.sessions.find((row) => row.id === id);
const committed = (state: Surface, id?: string) => state.snapshot.persistedSessions.find((row) => row.id === id);

function sameActive(current: Surface, before: Surface) {
  return Boolean(active(current) && active(current)?.id === active(before)?.id
    && focus(current) >= focus(before) && committed(current, active(current)?.id)?.status === 'RUNNING'
    && current.snapshot.persistedSessions.length === before.snapshot.persistedSessions.length);
}

function onHub(state: Surface) {
  return state.hub && state.snapshot.view === 'HUB';
}

function concentrating(state: Surface) {
  return !state.hub && state.snapshot.view === 'ACTIVE_SESSION';
}

function running(state: Surface, id = active(state)?.id) {
  return Boolean(id && active(state)?.id === id && committed(state, id)?.status === 'RUNNING');
}

function paused(mode: 'defined' | 'arbitrary') {
  return (state: Surface) => timer(state).isPaused && timer(state).pauseMode === mode;
}

function pauseTick(mode: 'defined' | 'arbitrary'): SessionStep {
  return {
    name: `${mode}-pause-tick`,
    settled: (state, before) => timer(state).pauseElapsedSec > timer(before).pauseElapsedSec,
    check: (state, before) => {
      const elapsed = timer(state).pauseElapsedSec - timer(before).pauseElapsedSec;
      return paused(mode)(state) && sameActive(state, before) && focus(state) === focus(before)
        && timer(state).focusRemainingSec === timer(before).focusRemainingSec
        && active(state)!.pauseDurationSec - active(before)!.pauseDurationSec === elapsed
        && timer(state).pauseRemainingSec === (mode === 'defined' ? timer(before).pauseRemainingSec - elapsed : 0);
    },
  };
}

function focusTick(name: string): SessionStep {
  return {
    name,
    settled: (state, before) => focus(state) > focus(before),
    check: (state, before) => sameActive(state, before) && !timer(state).isPaused
      && timer(before).focusRemainingSec - timer(state).focusRemainingSec === focus(state) - focus(before)
      && timer(state).pauseElapsedSec === timer(before).pauseElapsedSec
      && active(state)!.pauseDurationSec === active(before)!.pauseDurationSec,
  };
}

function ended(state: Surface, id: string | undefined, status: 'COMPLETED' | 'INTERRUPTED') {
  return onHub(state) && !active(state) && !state.hubControls && Boolean(state.actions.start)
    && committed(state, id)?.status === status && historyRow(state, id)?.status === status;
}

function historyAgrees(state: Surface, id: string | undefined) {
  const record = committed(state, id);
  const history = historyRow(state, id);
  return Boolean(record && history && record.actualFocusSec === history.actualFocusSec
    && record.pauseDurationSec === history.pauseDurationSec && record.completedAt
    && record.completedAt === history.completedAt && record.notes === history.notes
    && state.snapshot.sessions.filter((entry) => entry.id === id).length === 1
    && state.snapshot.persistedSessions.filter((entry) => entry.id === id).length === 1
    && state.snapshot.stats.totalFocusSec === state.snapshot.sessions.reduce((sum, entry) => sum + entry.actualFocusSec, 0)
    && state.snapshot.stats.completedBlocksCount === state.snapshot.sessions.filter((entry) => entry.status === 'COMPLETED').length
    && state.snapshot.stats.interruptedBlocksCount === state.snapshot.sessions.filter((entry) => entry.status === 'INTERRUPTED').length);
}

function stableEnd(name: string, status: 'COMPLETED' | 'INTERRUPTED', id?: string): SessionStep {
  return {
    name,
    settled: (state, before) => state.time - before.time >= 1100,
    check: (state, before) => {
      const recordId = id ?? before.snapshot.persistedSessions.find((row) => row.id !== oldSession)?.id;
      return ended(state, recordId, status) && historyAgrees(state, recordId)
        && JSON.stringify(committed(state, recordId)) === JSON.stringify(committed(before, recordId))
        && timer(state).focusRemainingSec === 0 && timer(state).pauseElapsedSec === timer(before).pauseElapsedSec;
    },
  };
}

function resumeHistory(id: string, minimum: number): SessionStep {
  return {
    name: 'resume-history',
    offers: offer('historyResume'),
    settled: (state) => concentrating(state) && running(state, id),
    check: (state, before) => {
      const former = committed(before, id);
      const resumed = committed(state, id);
      return former?.status === 'INTERRUPTED' && former.actualFocusSec === minimum
        && resumed?.actualFocusSec === former.actualFocusSec && resumed.date === former.date
        && resumed.startedAt === former.startedAt && resumed.pauseDurationSec === former.pauseDurationSec
        && focus(state) >= minimum && state.snapshot.persistedSessions.length === before.snapshot.persistedSessions.length;
    },
  };
}

const historyOpen: SessionStep = {
  name: 'open-history-for-resume', offers: offer('history'), settled: (state) => state.history,
  check: (state) => Boolean(state.actions.historyResume && !state.historyResumeDisabled),
};

const sessionSteps: SessionStep[] = [
  {
    name: 'start-with-double-activation', offers: offer('start'),
    settled: (state) => concentrating(state) && running(state),
    check: (state, before) => !active(before)
      && state.snapshot.persistedSessions.length === before.snapshot.persistedSessions.length + 1
      && !historyRow(state, active(state)?.id),
  },
  {
    name: 'navigate-to-hub', offers: offer('hub'),
    settled: (state) => onHub(state) && state.hubControls,
    check: (state, before) => sameActive(state, before) && !state.actions.start && Boolean(state.actions.concentration),
  },
  {
    name: 'block-history-resume-while-active', offers: offer('history'),
    settled: (state) => state.history,
    check: (state, before) => state.historyResumeDisabled && sameActive(state, before),
  },
  { name: 'close-active-history', offers: offer('closeHistory'), settled: (state) => !state.history, check: sameActive },
  {
    name: 'double-activate-return-to-focus', offers: offer('concentration'),
    settled: concentrating, check: sameActive,
  },
  focusTick('focus-ticks-after-navigation'),
  {
    name: 'defined-pause', offers: (state) => state.actions.definedPauses,
    settled: (state) => timer(state).isPaused,
    check: (state, before, action) => {
      const text = action && typeof action === 'object' && 'Click' in action ? action.Click.fingerprint.textContent : null;
      const seconds = (Number(text?.match(/\+(\d+)m/i)?.[1]) || 10) * 60;
      return paused('defined')(state) && sameActive(state, before)
        && timer(state).pauseRemainingSec <= seconds && timer(state).pauseRemainingSec >= seconds - 1;
    },
  },
  pauseTick('defined'),
  {
    name: 'resume-defined-pause', offers: offer('concentrationResume'),
    settled: (state) => !timer(state).isPaused, check: sameActive,
  },
  focusTick('focus-ticks-after-defined-pause'),
  { name: 'hub-before-free-pause', offers: offer('hub'), settled: (state) => onHub(state) && state.hubControls, check: sameActive },
  {
    name: 'free-pause', offers: offer('freePause'), settled: (state) => timer(state).isPaused,
    check: (state, before) => paused('arbitrary')(state) && sameActive(state, before) && timer(state).pauseRemainingSec === 0,
  },
  pauseTick('arbitrary'),
  {
    name: 'return-to-focus-while-paused', offers: offer('concentration'), settled: concentrating,
    check: (state, before) => sameActive(state, before) && paused('arbitrary')(state) && focus(state) === focus(before),
  },
  { name: 'resume-free-pause', offers: offer('concentrationResume'), settled: (state) => !timer(state).isPaused, check: sameActive },
  focusTick('focus-ticks-after-free-pause'),
  { name: 'open-interruption', offers: offer('interrupt'), settled: (state) => state.interruption, check: sameActive },
  {
    name: 'cancel-interruption', offers: offer('cancelInterrupt'),
    settled: (state) => !state.interruption,
    check: (state, before) => sameActive(state, before)
      && JSON.stringify(state.snapshot.sessions) === JSON.stringify(before.snapshot.sessions),
  },
  { name: 'reopen-interruption', offers: offer('interrupt'), settled: (state) => state.interruption, check: sameActive },
  { name: 'focus-interruption-note', offers: offer('reason'), settled: (state) => state.reasonFocused },
  { name: 'type-interruption-note', offers: () => [typeText(note)], settled: (state) => state.reason === note },
  {
    name: 'confirm-interruption', offers: offer('confirmInterrupt'),
    settled: (state, before) => ended(state, active(before)?.id, 'INTERRUPTED'),
    check: (state, before) => {
      const id = active(before)?.id;
      const row = committed(state, id)!;
      return historyAgrees(state, id) && row.notes === note && row.actualFocusSec >= focus(before)
        && row.actualFocusSec <= focus(before) + 2 && row.pauseDurationSec === active(before)?.pauseDurationSec
        && state.snapshot.persistedSessions.length === before.snapshot.persistedSessions.length;
    },
  },
  stableEnd('interrupted-record-stays-stable', 'INTERRUPTED'),
  historyOpen,
  resumeHistory(oldSession, 600),
  focusTick('resumed-history-focus-ticks'),
  {
    name: 'pause-before-early-finish', offers: (state) => state.actions.definedPauses,
    settled: paused('defined'), check: sameActive,
  },
  {
    name: 'early-finish-while-paused', offers: offer('finish'),
    settled: (state) => ended(state, oldSession, 'COMPLETED'),
    check: (state, before) => {
      const row = committed(state, oldSession)!;
      return historyAgrees(state, oldSession) && row.actualFocusSec === focus(before)
        && row.actualFocusSec < row.plannedDurationSec && row.pauseDurationSec >= active(before)!.pauseDurationSec
        && row.pauseDurationSec <= active(before)!.pauseDurationSec + 2
        && state.snapshot.persistedSessions.length === before.snapshot.persistedSessions.length;
    },
  },
  stableEnd('early-completed-record-stays-stable', 'COMPLETED', oldSession),
];

const expirySteps: SessionStep[] = [
  historyOpen,
  resumeHistory(expirySession, 1790),
  focusTick('expiry-focus-ticks-without-pausing'),
  {
    name: 'natural-expiry',
    settled: (state) => ended(state, expirySession, 'COMPLETED'),
    check: (state, before) => {
      const row = committed(state, expirySession)!;
      return historyAgrees(state, expirySession) && row.actualFocusSec === row.plannedDurationSec
        && state.time - before.time >= (timer(before).focusRemainingSec - 1) * 1000
        && row.pauseDurationSec === active(before)?.pauseDurationSec && state.snapshot.persistedSessions.length === 1;
    },
  },
  stableEnd('expired-record-stays-stable', 'COMPLETED', expirySession),
];

export const { targetedActions, settledTransitionsHold } = scenario('session', (state) => (
  state.snapshot.fixture === 'session-expiry' ? expirySteps : sessionSteps
), surface);

export const timersAndActiveRecordsStayValid = always(() => {
  const state = surface.current;
  if (!state) return true;
  const { session, persistedSessions, sessions } = state.snapshot;
  const live = session.activeSession;
  const runningRows = persistedSessions.filter((entry) => entry.status === 'RUNNING');
  const numbers = [session.focusRemainingSec, session.pauseElapsedSec, session.pauseRemainingSec,
    ...[...persistedSessions, ...sessions, ...(live ? [live] : [])]
      .flatMap((entry) => [entry.actualFocusSec, entry.plannedDurationSec, entry.pauseDurationSec])];
  return numbers.every((value) => Number.isFinite(value) && value >= 0)
    && new Set(persistedSessions.map((entry) => entry.id)).size === persistedSessions.length
    && runningRows.length <= 1 && (!live || runningRows.every((entry) => entry.id === live.id));
});
