// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import FocusSetup from '../../../src/components/hub/FocusSetup.svelte';
import type { Category } from '../../../src/domain/category';

const category: Category = { id: 'study', name: 'ESTUDO', icon: 'menu_book', colorToken: 'forest', isDefault: false, isActive: true, createdAt: '2026-11-12' };

describe('FocusSetup (pure controlled setup)', () => {
  it('emits mission, custom duration, shield, category and audio changes', () => {
    const target = document.createElement('div');
    const callbacks = { onMissionChange: vi.fn(), onDurationChange: vi.fn(), onShieldChange: vi.fn(), onSelectCategory: vi.fn(), onNewCategory: vi.fn(), onEditCategory: vi.fn(), onDeactivateCategory: vi.fn(), onToggleAudio: vi.fn(), onTestAudio: vi.fn() };
    const component = mount(FocusSetup, { target, props: { categories: [category], selectedCategoryId: 'study', durationMin: 45, mission: '', shieldEnabled: true, isMuted: false, ...callbacks } });
    const mission = target.querySelector<HTMLInputElement>('[id$="-focus-mission"]')!;
    mission.value = 'Ler'; mission.dispatchEvent(new Event('input', { bubbles: true }));
    expect(callbacks.onMissionChange).toHaveBeenCalledWith('Ler');
    const duration = target.querySelector<HTMLInputElement>('[id$="-focus-duration"]')!;
    duration.value = '70'; duration.dispatchEvent(new Event('change', { bubbles: true }));
    expect(callbacks.onDurationChange).toHaveBeenCalledWith(70);
    const shield = target.querySelector<HTMLInputElement>('[id$="-focus-shield"]')!;
    shield.checked = false; shield.dispatchEvent(new Event('change', { bubbles: true }));
    expect(callbacks.onShieldChange).toHaveBeenCalledWith(false);
    for (const [label, callback, arg] of [ ['Selecionar categoria: ESTUDO', callbacks.onSelectCategory, 'study'], ['Editar categoria: ESTUDO', callbacks.onEditCategory, category], ['Desativar categoria: ESTUDO', callbacks.onDeactivateCategory, category] ] as const) {
      target.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
      expect(callback).toHaveBeenCalledWith(arg);
    }
    target.querySelector<HTMLButtonElement>('[data-new-category]')!.click();
    target.querySelector<HTMLButtonElement>('[data-audio-toggle]')!.click();
    target.querySelector<HTMLButtonElement>('[data-audio-test]')!.click();
    expect(callbacks.onNewCategory).toHaveBeenCalledOnce(); expect(callbacks.onToggleAudio).toHaveBeenCalledOnce(); expect(callbacks.onTestAudio).toHaveBeenCalledOnce();
    unmount(component);
  });

  it('disables category and duration changes while a goal controls the session', () => {
    const target = document.createElement('div');
    const component = mount(FocusSetup, { target, props: { categories: [category], durationLocked: true } });
    expect(target.querySelector<HTMLInputElement>('[id$="-focus-duration"]')!.disabled).toBe(true);
    expect(target.querySelector<HTMLButtonElement>('[aria-label="Selecionar categoria: ESTUDO"]')!.disabled).toBe(true);
    expect(target.textContent).toContain('TEMPO RESTANTE FIXO');
    unmount(component);
  });

  it('emits taskbar pulse color changes and per-color resets', () => {
    const target = document.createElement('div');
    const callbacks = { onRunningColorChange: vi.fn(), onIdleColorChange: vi.fn(), onResetRunningColor: vi.fn(), onResetIdleColor: vi.fn() };
    const component = mount(FocusSetup, { target, props: { runningColor: '#13542e', idleColor: '#c04b12', ...callbacks } });

    const running = target.querySelector<HTMLInputElement>('[data-running-color]')!;
    expect(running.value).toBe('#13542e');
    running.value = '#112233'; running.dispatchEvent(new Event('input', { bubbles: true }));
    expect(callbacks.onRunningColorChange).toHaveBeenCalledWith('#112233');

    const idle = target.querySelector<HTMLInputElement>('[data-idle-color]')!;
    expect(idle.value).toBe('#c04b12');
    idle.value = '#445566'; idle.dispatchEvent(new Event('input', { bubbles: true }));
    expect(callbacks.onIdleColorChange).toHaveBeenCalledWith('#445566');

    target.querySelector<HTMLButtonElement>('[data-reset-running-color]')!.click();
    target.querySelector<HTMLButtonElement>('[data-reset-idle-color]')!.click();
    expect(callbacks.onResetRunningColor).toHaveBeenCalledOnce();
    expect(callbacks.onResetIdleColor).toHaveBeenCalledOnce();

    unmount(component);
  });
});
