import { actions, always, eventually, extract } from '@antithesishq/bombadil';

// Deliberately no browser/defaults export: this specification verifies that the
// seeded fixture stays stable, so Bombadil must not click or type on the page.

interface SessionRecord {
  id: string;
  status: string;
  actualFocusSec: number;
  plannedDurationSec: number;
  date: string;
}

interface Observation {
  version: number;
  fixture: string | null;
  ready: boolean;
  session: { activeSession: { id: string } | null };
  sessions: SessionRecord[];
  persistedSessions: SessionRecord[];
}

const observation = extract((state) => {
  const api = (state.window as unknown as {
    __MARROW_BOMBADIL__?: { read: () => Observation };
  }).__MARROW_BOMBADIL__;
  return api ? api.read() : null;
});

export const waitForHarness = actions(() => ['Wait']);

export const harnessEventuallyInstalls = eventually(() => observation.current !== null);

export const harnessStaysReadOnly = always(() => {
  const snapshot = observation.current;
  if (!snapshot) return true;
  return snapshot.ready === true && snapshot.version === 1;
});

export const fixtureMatchesGate = always(() => {
  const snapshot = observation.current;
  if (!snapshot) return true;
  const expected = snapshot.fixture === 'interrupted-session' ? 1 : 0;
  return snapshot.sessions.length === expected && snapshot.persistedSessions.length === expected;
});

export const fixtureKeepsFocusAccounting = always(() => {
  const snapshot = observation.current;
  if (!snapshot) return true;
  if (snapshot.fixture !== 'interrupted-session') return true;

  const fixture = snapshot.sessions.find((session) => session.id === 'bombadil-interrupted-1');
  return fixture?.status === 'INTERRUPTED'
    && fixture.actualFocusSec === 600
    && fixture.plannedDurationSec === 1800
    && snapshot.persistedSessions.some((session) => session.id === fixture.id && session.status === fixture.status)
    && snapshot.session.activeSession === null;
});
