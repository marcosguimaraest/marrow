// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import BottomBar from '../../../src/components/hub/BottomBar.svelte';

describe('BottomBar (Pure Presentational)', () => {
  it('renders a disabled timed pause action without a start shortcut', () => {
    const target = document.createElement('div');
    const onAction = vi.fn();
    const comp = mount(BottomBar, { target, props: { actionLabel: 'PAUSA TEMPORIZADA', disabled: true, showStartShortcut: false, onAction } });
    const button = target.querySelector<HTMLButtonElement>('button.group')!;
    expect(button.textContent).toContain('PAUSA TEMPORIZADA');
    expect(button.disabled).toBe(true);
    button.click();
    expect(onAction).not.toHaveBeenCalled();
    expect(target.textContent).not.toContain('Iniciar foco rápido');
    expect(target.textContent).toContain('v0.1.0');
    unmount(comp);
  });
  it('renders action buttons and navigation items', () => {
    const target = document.createElement('div');
    const comp = mount(BottomBar, {
      target,
      props: {
        shieldEnabled: true,
        version: 'V2025.1',
      },
    });

    expect(target.textContent).toContain('INICIAR FOCO');
    expect(target.textContent).toContain('ESTATÍSTICAS');
    expect(target.textContent).toContain('DASHBOARD');
    expect(target.textContent).toContain('CICLOS');
    expect(target.textContent).toContain('HISTÓRICO');
    expect(target.textContent).toContain('AJUSTES');
    expect(target.textContent).toContain('ESCUDO ATIVO');
    expect(target.textContent).toContain('V2025.1');
    unmount(comp);
  });

  it('triggers the primary action when clicking Iniciar Foco', () => {
    const target = document.createElement('div');
    const onAction = vi.fn();
    const comp = mount(BottomBar, {
      target,
      props: {
        onAction,
      },
    });

    const startBtn = target.querySelector('button.group') as HTMLButtonElement;
    expect(startBtn).not.toBeNull();
    startBtn.click();
    expect(onAction).toHaveBeenCalledTimes(1);

    unmount(comp);
  });

  it('triggers onOpenStats and onNavigate', () => {
    const target = document.createElement('div');
    const onOpenStats = vi.fn();
    const onNavigate = vi.fn();
    const comp = mount(BottomBar, {
      target,
      props: {
        onOpenStats,
        onNavigate,
      },
    });

    const buttons = target.querySelectorAll('button');
    // Stats button is the second one
    buttons[1].click();
    expect(onOpenStats).toHaveBeenCalledTimes(1);

    // Nav button: DASHBOARD
    const navBtn = Array.from(buttons).find(b => b.textContent?.includes('DASHBOARD'));
    expect(navBtn).toBeDefined();
    navBtn?.click();
    expect(onNavigate).toHaveBeenCalledWith('dashboard');

    unmount(comp);
  });
});
