import { always } from '@antithesishq/bombadil';
import { extract } from '@antithesishq/bombadil/browser';
import {
  click, dialog, findButton, key, scenario, type Snapshot, type Step, typeText,
} from './browser.ts';

export { browserHasNoUnexpectedErrors, harnessInstalls } from './browser.ts';

const controls = '[aria-label="Controles da sessão ativa"]';
const note = 'Mudança de prioridade';
const historyTitle = 'HISTÓRICO DE HOJE';
const timedPauseTitle = 'PAUSA TEMPORIZADA';
const oldSession = 'bombadil-interrupted-1';
const expirySession = 'bombadil-expiry-1';

const surface = extract(({ document, window, lastAction }) => {
  const api = (window as unknown as { __MARROW_BOMBADIL__?: { read: () => Snapshot } }).__MARROW_BOMBADIL__;
  const snapshot = api?.read();
  if (!snapshot) return null;
  const hub = document.querySelector('.hub-screen');
  const history = dialog(document, historyTitle);
  const timedPause = dialog(document, timedPauseTitle);
  const interruption = dialog(document, 'INTERROMPER BLOCO');
  const reason = interruption?.querySelector<HTMLInputElement>('#interrupt-reason-input');
  const historyResume = history?.querySelector('button[aria-label^="Retomar: Bombadil fixture"]') ?? null;
  const hubControls = hub?.querySelector(controls) ?? null;
  const button = (name: string, root: ParentNode | null) => click(root && findButton(root, name));
  const pauseTrigger = hub && findButton(hub, timedPauseTitle);
  const clockReady = hub?.querySelector('button[aria-label="Iniciar foco"]') ?? null;
  const clockResume = hub?.querySelector('button[aria-label="Retomar foco"]') ?? null;
  const focused = document.activeElement;
  return {
    snapshot,
    lastAction,
    control: new URL(window.location.href).searchParams.get('control'),
    time: window.performance.now(),
    hub: Boolean(hub),
    hubControls: Boolean(hubControls),
    history: Boolean(history),
    historyResumeDisabled: historyResume?.matches(':disabled') ?? false,
    timedPause: Boolean(timedPause),
    timedPauseFocused: Boolean(timedPause && timedPause.contains(focused)),
    pauseTriggerFocused: Boolean(pauseTrigger && pauseTrigger === focused),
    clockFocused: Boolean(focused && (clockReady === focused || clockResume === focused)),
    interruption: Boolean(interruption),
    reason: reason?.value ?? null,
    reasonFocused: Boolean(reason && focused === reason),
    actions: {
      start: click(clockReady),
      openTimedPause: click(pauseTrigger),
      definedPauses: ['+5m Café', '+10m Respirar', '+15m Alongar'].map((name) => button(name, timedPause)),
      freePause: click(hub?.querySelector('button[aria-label="Pausar foco"]') ?? null),
      resume: click(clockResume),
      history: button('HISTÓRICO', hub),
      closeHistory: button('Fechar painel', history),
      historyResume: click(historyResume),
      interrupt: button('Interromper', hubControls),
      cancelInterrupt: button('Cancelar', interruption),
      reason: click(reason ?? null),
      confirmInterrupt: button('Interromper Sessão', interruption),
      finish: button('Concluir bloco', hubControls),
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
  return state.hub && !active(state) && !state.hubControls && !state.interruption && !state.timedPause && Boolean(state.actions.start)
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
    settled: (state) => state.hub && !state.history && running(state, id),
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

function openTimedPause(name: string): SessionStep {
  return {
    name, offers: offer('openTimedPause'), settled: (state) => state.timedPause,
    check: (state, before) => state.hub && state.timedPauseFocused
      && state.actions.definedPauses.every(Boolean) && sameActive(state, before),
  };
}

function chooseTimedPause(name: string): SessionStep {
  return {
    name, offers: (state) => state.actions.definedPauses,
    settled: (state) => timer(state).isPaused && !state.timedPause && state.clockFocused,
    check: (state, before, action) => {
      const text = action && typeof action === 'object' && 'Click' in action ? action.Click.fingerprint.textContent : null;
      const seconds = Number(text?.match(/\+(\d+)m/i)?.[1]) * 60;
      return paused('defined')(state) && sameActive(state, before)
        && timer(state).pauseRemainingSec <= seconds && timer(state).pauseRemainingSec >= seconds - 1;
    },
  };
}

const sessionSteps: SessionStep[] = [
  {
    name: 'start-focus-from-hub', offers: offer('start'),
    settled: (state) => state.hub && running(state),
    check: (state, before) => !active(before)
      && state.snapshot.persistedSessions.length === before.snapshot.persistedSessions.length + 1
      && state.hubControls && !historyRow(state, active(state)?.id),
  },
  {
    name: 'block-history-resume-while-active', offers: offer('history'),
    settled: (state) => state.history,
    check: (state, before) => state.historyResumeDisabled && sameActive(state, before),
  },
  { name: 'close-active-history', offers: offer('closeHistory'), settled: (state) => !state.history, check: sameActive },
  focusTick('focus-ticks-after-history'),
  openTimedPause('open-timed-pause'),
  {
    name: 'escape-timed-pause-restores-trigger', offers: () => [key(27)],
    settled: (state) => !state.timedPause && state.pauseTriggerFocused, check: sameActive,
  },
  openTimedPause('reopen-timed-pause'),
  chooseTimedPause('defined-pause'),
  pauseTick('defined'),
  {
    name: 'resume-defined-pause', offers: offer('resume'),
    settled: (state) => !timer(state).isPaused, check: sameActive,
  },
  focusTick('focus-ticks-after-defined-pause'),
  {
    name: 'free-pause', offers: offer('freePause'), settled: (state) => timer(state).isPaused,
    check: (state, before) => paused('arbitrary')(state) && sameActive(state, before) && timer(state).pauseRemainingSec === 0,
  },
  pauseTick('arbitrary'),
  { name: 'resume-free-pause', offers: offer('resume'), settled: (state) => !timer(state).isPaused, check: sameActive },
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
  openTimedPause('open-timed-pause-after-history-resume'),
  chooseTimedPause('pause-before-early-finish'),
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
  openTimedPause('open-timed-pause-before-expiry'),
  {
    name: 'natural-expiry',
    settled: (state) => ended(state, expirySession, 'COMPLETED') && state.clockFocused,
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
