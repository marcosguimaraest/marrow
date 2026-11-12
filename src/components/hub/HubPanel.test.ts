// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import HubPanel from './HubPanel.svelte';

describe('HubPanel (pure modal shell)', () => {
  it('announces its title, focuses a close action, closes on Escape and restores focus', async () => {
    const target = document.createElement('div'); document.body.append(target);
    const trigger = document.createElement('button'); target.append(trigger); trigger.focus();
    const onClose = vi.fn();
    const component = mount(HubPanel, { target, props: { title: 'AJUSTES', onClose } }); await tick();
    const dialog = target.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const close = target.querySelector<HTMLButtonElement>('[aria-label="Fechar painel"]')!;
    expect(document.activeElement).toBe(close);
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(onClose).toHaveBeenCalledOnce();
    await unmount(component); expect(document.activeElement).toBe(trigger); target.remove();
  });
});
