import { actions, always, extract } from '@antithesishq/bombadil';

/**
 * Self-check specification. It is intentionally wrong: the interrupted-session
 * fixture is reported as the empty fixture. Run it through the harness with
 * `--fixture interrupted-session --expect-violation` to prove that violations
 * are detected, fail the run, and leave an inspectable trace.
 */
interface Observation {
  fixture: string | null;
  ready: boolean;
}

const observation = extract((state) => {
  const api = (state.window as unknown as {
    __MARROW_BOMBADIL__?: { read: () => Observation };
  }).__MARROW_BOMBADIL__;
  return api ? api.read() : null;
});

export const waitForHarness = actions(() => ['Wait']);

export const intentionalFixtureMismatch = always(() => {
  const snapshot = observation.current;
  if (!snapshot) return true;
  return snapshot.fixture === 'empty';
});
