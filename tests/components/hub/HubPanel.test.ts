// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import HubPanel from '../../../src/components/hub/HubPanel.svelte';

describe('HubPanel (pure modal shell)', () => {
  it('announces its title, focuses a close action, closes on Escape and restores focus', async () => {
    const target = document.createElement('div'); document.body.append(target);
    const trigger = document.createElement('button'); target.append(trigger); trigger.focus();
    const onClose = vi.fn();
    const component = mount(HubPanel, { target, props: { title: 'AJUSTES', onClose } }); await tick();
    const dialog = target.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const scrollRegion = target.querySelector('[data-panel-scroll]');
    expect(scrollRegion?.classList.contains('overflow-y-auto')).toBe(true);
    expect(target.querySelector('header')?.closest('[data-panel-scroll]')).toBeNull();
    expect(target.querySelector('[aria-label="Fechar painel"]')?.closest('[data-panel-scroll]')).toBeNull();
    const close = target.querySelector<HTMLButtonElement>('[aria-label="Fechar painel"]')!;
    expect(document.activeElement).toBe(close);
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(onClose).toHaveBeenCalledOnce();
    await unmount(component); expect(document.activeElement).toBe(trigger); target.remove();
  });

  it('suspends its focus trap and accessible dialog while a nested layer owns focus', async () => {
    const target = document.createElement('div'); document.body.append(target);
    const trigger = document.createElement('button'); target.append(trigger); trigger.focus();
    const onClose = vi.fn();
    const component = mount(HubPanel, { target, props: { title: 'AJUSTES', suspended: true, onClose } }); await tick();
    const dialog = target.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.parentElement!.inert).toBe(true);
    expect(dialog.parentElement!.getAttribute('aria-hidden')).toBe('true');
    expect(document.activeElement).toBe(trigger);
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    dialog.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    const close = target.querySelector<HTMLButtonElement>('[aria-label="Fechar painel"]')!;
    close.focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    close.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    await unmount(component); target.remove();
  });
});
