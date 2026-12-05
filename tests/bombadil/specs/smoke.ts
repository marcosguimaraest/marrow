import { always, eventually, extract } from '@antithesishq/bombadil';

export * from '@antithesishq/bombadil/browser/defaults';

interface Observation {
  version: number;
  fixture: string | null;
  ready: boolean;
  session: {
    focusRemainingSec: number;
    isPaused: boolean;
    pauseElapsedSec: number;
    pauseRemainingSec: number;
  };
  sessions: Array<{
    actualFocusSec: number;
    plannedDurationSec: number;
  }>;
}

const observation = extract((state) => {
  const api = (state.window as unknown as {
    __MARROW_BOMBADIL__?: { read: () => Observation };
  }).__MARROW_BOMBADIL__;
  return api ? api.read() : null;
});

const observationKeys = extract((state) => {
  const api = (state.window as unknown as {
    __MARROW_BOMBADIL__?: Record<string, unknown>;
  }).__MARROW_BOMBADIL__;
  return api ? Object.keys(api).sort() : [];
});

export const harnessEventuallyInstalls = eventually(() => observation.current !== null);

export const observationStaysReadOnly = always(() => {
  const keys = observationKeys.current;
  return keys.length === 0 || (keys.length === 2 && keys[0] === 'read' && keys[1] === 'version');
});

export const observedTimersStayFiniteAndNonNegative = always(() => {
  const snapshot = observation.current;
  if (!snapshot) return true;

  const timers = [
    snapshot.session.focusRemainingSec,
    snapshot.session.pauseElapsedSec,
    snapshot.session.pauseRemainingSec,
    ...snapshot.sessions.flatMap((session) => [session.actualFocusSec, session.plannedDurationSec]),
  ];

  return snapshot.ready === true
    && snapshot.version === 1
    && timers.every((value) => Number.isFinite(value) && value >= 0);
});
