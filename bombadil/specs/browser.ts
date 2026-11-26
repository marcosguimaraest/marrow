import { always, eventually, type Cell } from '@antithesishq/bombadil';
import { actions, extract, getFingerprint, type Action, type ActionTemplate } from '@antithesishq/bombadil/browser';
import type { BombadilObservationSnapshot } from '../../src/dev/bombadil-observation';

export type Snapshot = BombadilObservationSnapshot;

export const observation = extract(({ window }) => {
  const api = (window as unknown as { __MARROW_BOMBADIL__?: { read: () => Snapshot } }).__MARROW_BOMBADIL__;
  return api?.read() ?? null;
}).named('observation');

const browserErrors = extract(({ errors, document }) => ({
  exceptions: errors.uncaughtExceptions.map(({ text, remote_object }) => remote_object?.description ?? text),
  actionErrors: [...document.querySelectorAll('[role="alert"]')]
    .map((element) => element.textContent?.trim() ?? '')
    .filter((text) => /^(Não foi possível|Erro ao salvar)/i.test(text)),
})).named('browserErrors');

export const harnessInstalls = eventually(() => observation.current?.ready === true);
export const browserHasNoUnexpectedErrors = always(() => (
  browserErrors.current.exceptions.length === 0 && browserErrors.current.actionErrors.length === 0
));

export function label(element: Element): string {
  if (element.hasAttribute('aria-label')) return element.getAttribute('aria-label')!.trim().toUpperCase();
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll('.material-symbols-outlined, [aria-hidden="true"]').forEach((icon) => icon.remove());
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
}

export function hitPoint(element: Element) {
  const root = element.ownerDocument;
  const viewport = root.defaultView!;
  if (element.closest('[inert], [aria-hidden="true"], [hidden], [aria-disabled="true"], :disabled')) return null;
  const style = viewport.getComputedStyle(element);
  if (style.visibility !== 'visible' || style.display === 'none') return null;

  for (const rect of element.getClientRects()) {
    const left = Math.max(0, rect.left);
    const top = Math.max(0, rect.top);
    const right = Math.min(viewport.innerWidth, rect.right);
    const bottom = Math.min(viewport.innerHeight, rect.bottom);
    if (right <= left || bottom <= top) continue;
    for (const fraction of [0.5, 0.25, 0.75]) {
      const point = { x: left + fraction * (right - left), y: top + fraction * (bottom - top) };
      if (element.contains(root.elementFromPoint(point.x, point.y))) return point;
    }
  }
  return null;
}

export function click(element: Element | null, twice = false): Action | null {
  const point = element && hitPoint(element);
  if (!element || !point) return null;
  const target = { point, fingerprint: getFingerprint(element) };
  return twice ? { DoubleClick: target } : { Click: target };
}

export function findButton(root: ParentNode, name: string) {
  return [...root.querySelectorAll('button, [role="menuitem"]')].find((element) => label(element) === name.toUpperCase()) ?? null;
}

export function dialog(document: Document, name: string) {
  return [...document.querySelectorAll('[role="dialog"]')].find((element) => {
    const title = document.getElementById(element.getAttribute('aria-labelledby') ?? '');
    return (element.getAttribute('aria-label') ?? title?.textContent?.trim()) === name;
  }) ?? null;
}

export function drawerSettled(document: Document) {
  return ['.stage-inner', '.planning-plane'].every((selector) => {
    const element = document.querySelector(selector);
    return element && element.getAnimations().every((animation) => animation.playState !== 'running' && !animation.pending);
  });
}

export const key = (code: number): Action => ({ PressKey: { code } });
export const typeText = (text: string): ActionTemplate => ({
  TypeText: { text: { Regexp: text.replace(/[.*+?^{}()|[\]\\]/g, '\\$&') } },
});

export interface Step<T> {
  name: string;
  offers?: (state: T) => Array<ActionTemplate | null>;
  settled: (state: T, before: T, action: ActionTemplate | null) => boolean;
  check?: (state: T, before: T, action: ActionTemplate | null) => boolean;
}

export function scenario<T extends { lastAction: Action | null; control: string | null }>(
  suite: string,
  getSteps: (initial: T) => Step<T>[],
  surface: Cell<T | null>,
) {
  let index = 0;
  let previous: T | null = null;
  let before: T | null = null;
  let offered: ActionTemplate[] = [];
  let performed: ActionTemplate | null = null;
  // Preserve the original checkpoint snapshot while repeating independent wheel gestures.
  let scrollOfferedAt = 0;
  const reached: string[] = [];
  let failure: string | null = null;
  let steps: Step<T>[] = [];

  const evidence = surface.map((current) => {
    if (current && !steps.length) steps = getSteps(current);
    const step = steps[index];
    if (current && step && !failure) {
      if (!before && previous) {
        if (!step.offers) before = previous;
        else {
          const match = offered.find((action) => sameAction(action, current.lastAction));
          if (match) {
            before = previous;
            performed = match;
          }
        }
      }
      if (before && step.settled(current, before, performed)) {
        if (!(step.check?.(current, before, performed) ?? true) || current.control === step.name) {
          failure = step.name;
        } else {
          reached.push(step.name);
          index++;
          before = null;
          performed = null;
        }
      }
    }
    previous = current;
    const next = steps[index];
    offered = current && next?.offers && !failure && (!before || (performed && typeof performed === 'object' && ('ScrollDown' in performed || 'ScrollUp' in performed) && Date.now() - scrollOfferedAt >= 450)) && current.control !== `missing:${next.name}`
      ? next.offers(current).filter((action): action is ActionTemplate => action !== null)
      : [];
    if (offered.some(action => typeof action === 'object' && ('ScrollDown' in action || 'ScrollUp' in action))) scrollOfferedAt = Date.now();
    return {
      suite,
      required: steps.map(({ name }) => name),
      reached: [...reached],
      pending: next?.name ?? null,
      failure,
      offers: offered,
    };
  });
  const transitionEvidence = (evidence as typeof evidence & { named: (name: string) => typeof evidence }).named('transitionEvidence');

  return {
    targetedActions: actions((): ActionTemplate[] => transitionEvidence.current.offers.length
      ? transitionEvidence.current.offers
      : ['Wait']),
    settledTransitionsHold: always(() => transitionEvidence.current.failure === null),
  };
}

function sameAction(expected: ActionTemplate, actual: Action | null): boolean {
  if (!actual || typeof expected === 'string' || typeof actual === 'string') return expected === actual;
  if ('Click' in expected && 'Click' in actual) {
    // The driver can round fractional coordinates from transformed elements.
    const { point } = expected.Click;
    return typeof point.x === 'number' && typeof point.y === 'number'
      && Math.abs(point.x - actual.Click.point.x) <= 1 && Math.abs(point.y - actual.Click.point.y) <= 1;
  }
  if ('DoubleClick' in expected && 'DoubleClick' in actual) return true;
  if ('PressKey' in expected && 'PressKey' in actual) return expected.PressKey.code === actual.PressKey.code;
  if ('TypeText' in expected && 'TypeText' in actual) {
    const pattern = expected.TypeText.text;
    return typeof pattern === 'object' && 'Regexp' in pattern
      && new RegExp('^(?:' + pattern.Regexp + ')$').test(actual.TypeText.text);
  }
  if ('ScrollDown' in expected && 'ScrollDown' in actual) return true;
  if ('ScrollUp' in expected && 'ScrollUp' in actual) return true;
  return false;
}
