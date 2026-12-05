// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { modalFocus } from '../../../src/components/hub/modal-focus';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).reverse().forEach(cleanup => cleanup()));

function setup() {
  const target = document.createElement('div');
  target.innerHTML = '<section data-lower><button data-trigger>Open</button></section><div data-modal><button data-first>Close</button><input id="name"><input type="hidden"><button disabled>Disabled</button><div hidden><button>Hidden</button></div><button data-last>Cancel</button></div><button data-outside>Outside</button>';
  document.body.append(target);
  cleanups.push(() => target.remove());
  const trigger = target.querySelector<HTMLButtonElement>('[data-trigger]')!;
  const lower = target.querySelector<HTMLElement>('[data-lower]')!;
  const node = target.querySelector<HTMLElement>('[data-modal]')!;
  const onClose = vi.fn();
  trigger.focus();
  const options = { isOpen: true, label: 'Category', initialFocus: '#name', restoreFocusTo: trigger, onClose };
  const boundary = modalFocus(node, options);
  cleanups.push(boundary.destroy);
  return { target, trigger, lower, node, options, boundary, onClose };
}

function key(target: Element, key: string, shiftKey = false) {
  const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('modalFocus (pure UI action)', () => {
  it('focuses the visible dialog, wraps around available controls and restores after the lower layer reactivates', async () => {
    const { trigger, lower, node, options, boundary, onClose } = setup();
    lower.inert = true; lower.setAttribute('aria-hidden', 'true');
    await tick();
    expect(node.getAttribute('role')).toBe('dialog');
    expect(node.getAttribute('aria-modal')).toBe('true');
    expect(node.getAttribute('aria-label')).toBe('Category');
    expect(document.activeElement).toBe(node.querySelector('#name'));
    const first = node.querySelector<HTMLButtonElement>('[data-first]')!;
    const last = node.querySelector<HTMLButtonElement>('[data-last]')!;
    first.focus(); expect(key(first, 'Tab', true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
    expect(key(last, 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(key(first, 'Escape').defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledOnce();
    boundary.update({ ...options, isOpen: false });
    expect(document.activeElement).toBe(first);
    lower.inert = false; lower.setAttribute('aria-hidden', 'false');
    await tick();
    expect(document.activeElement).toBe(trigger);
    expect(node.hasAttribute('role')).toBe(false);
  });

  it.each(['close', 'destroy'])('cancels scheduled opening focus on %s', async action => {
    const { trigger, node, options, boundary, onClose } = setup();
    if (action === 'close') boundary.update({ ...options, isOpen: false });
    else boundary.destroy();
    await tick();
    expect(document.activeElement).toBe(trigger);
    expect(key(node, 'Escape').defaultPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each(['hidden', 'removed'])('does not return focus to a %s trigger', async state => {
    const { target, trigger, lower, options, boundary } = setup();
    await tick();
    if (state === 'hidden') lower.setAttribute('aria-hidden', 'true');
    else trigger.remove();
    const outside = target.querySelector<HTMLButtonElement>('[data-outside]')!;
    outside.focus();
    boundary.update({ ...options, isOpen: false });
    await tick();
    expect(document.activeElement).toBe(outside);
  });
});
