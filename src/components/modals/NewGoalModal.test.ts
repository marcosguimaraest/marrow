// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, tick } from 'svelte';
import { createClassComponent } from 'svelte/legacy';
import { writable } from 'svelte/store';
import NewGoalModal from './NewGoalModal.svelte';

const stores = vi.hoisted(() => ({ categoryStore: undefined as any, goalStore: undefined as any, milestoneStore: undefined as any }));
vi.mock('../../stores', () => ({
  get categoryStore() { return stores.categoryStore; },
  get goalStore() { return stores.goalStore; },
  get milestoneStore() { return stores.milestoneStore; },
}));

const categories = [
  { id: 'cat-study', name: 'ESTUDO', icon: 'menu_book' },
  { id: 'cat-dev', name: 'CÓDIGO', icon: 'terminal' },
];
const milestones = [
  { milestone: { id: 'ms-study', title: 'Ler um livro', categoryId: 'cat-study', status: 'ACTIVE' } },
  { milestone: { id: 'ms-dev', title: 'Entregar projeto', categoryId: 'cat-dev', status: 'ACTIVE' } },
];

describe('NewGoalModal SC7-A1', () => {
  let target: HTMLDivElement;
  let component: any;
  let createGoal: ReturnType<typeof vi.fn>;
  let updateGoal: ReturnType<typeof vi.fn>;
  let refresh: ReturnType<typeof vi.fn>;
  let onClose: ReturnType<typeof vi.fn>;

  async function settle() { for (let index = 0; index < 8; index++) await tick(); }
  async function render(props: Record<string, unknown> = {}) {
    component = createClassComponent({ component: NewGoalModal as any, target, props: { isOpen: true, onClose, ...props } }) as any;
    await settle();
  }
  function setInput(selector: string, value: string) {
    const input = target.querySelector(selector) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  }
  function button(label: string) {
    const found = [...target.querySelectorAll('button')].find((item) => item.textContent?.replace(/\s+/g, ' ').trim().includes(label));
    expect(found, `button containing ${label}`).toBeDefined();
    return found as HTMLButtonElement;
  }

  beforeEach(() => {
    target = document.createElement('div');
    document.body.append(target);
    createGoal = vi.fn().mockResolvedValue(undefined);
    updateGoal = vi.fn().mockResolvedValue(undefined);
    refresh = vi.fn().mockResolvedValue(undefined);
    onClose = vi.fn();
    stores.categoryStore = Object.assign(writable({ categories, selectedCategoryId: 'cat-study' }), {});
    stores.goalStore = { createGoal, updateGoal };
    stores.milestoneStore = Object.assign(writable({ milestonesWithProgress: milestones }), { refresh });
  });

  afterEach(async () => {
    if (component) component.$destroy();
    component = undefined;
    target.remove();
    vi.restoreAllMocks();
  });

  it('keeps the approved two-column composition and compact selectors without adding a scroll owner', async () => {
    await render();
    expect(target.querySelector('[data-testid="goal-form-columns"]')?.className).toMatch(/grid-cols-2/);
    expect(target.querySelector('#goal-ms-select')).not.toBeNull();
    expect(target.querySelector('#goal-category-select')).not.toBeNull();
    expect(target.querySelector('[data-testid="goal-form-scroll"]')).toBeNull();
    expect(button('Salvar Meta').parentElement?.textContent).toContain('Cancelar');
    expect(target.querySelectorAll('button[type="button"]').length).toBeGreaterThan(10);
    const title = target.querySelector('#goal-title-input') as HTMLInputElement;
    title.focus();
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(title);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('preserves all goal types, duration presets and palettes and binds milestone category on create', async () => {
    await render();
    setInput('#goal-title-input', 'Entregar projeto');
    (target.querySelector('#goal-ms-select') as HTMLSelectElement).value = 'ms-dev';
    target.querySelector('#goal-ms-select')?.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect((target.querySelector('#goal-category-select') as HTMLSelectElement).value).toBe('cat-dev');
    for (const label of ['FIXA DIÁRIA', 'SÓ HOJE', 'CICLO']) { button(label).click(); await settle(); expect(button(label).getAttribute('aria-pressed')).toBe('true'); }
    for (const label of ['30m', '45m', '1h', '1.5h', '2h']) { button(label).click(); await settle(); expect(button(label).getAttribute('aria-pressed')).toBe('true'); }
    for (const label of ['Floresta', 'Âmbar', 'Terracota', 'Nanquim']) { button(label).click(); await settle(); expect(button(label).getAttribute('aria-pressed')).toBe('true'); }
    button('CICLO').click();
    button('1.5h').click();
    button('Nanquim').click();
    button('Salvar Meta').click();
    await settle();
    expect(createGoal).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Entregar projeto', categoryId: 'cat-dev', milestoneId: 'ms-dev', type: 'CYCLE', targetDurationSec: 5400, colorTheme: 'INK',
    }));
  });

  it('initializes edit values again on reopen and uses the update contract', async () => {
    const edit = { id: 'goal-edit', title: 'Revisar texto', description: 'Capítulo final', categoryId: 'cat-study', type: 'DAILY', targetDurationSec: 3600, milestoneId: 'ms-study', colorTheme: 'AMBER' } as any;
    await render({ goalToEdit: edit });
    expect((target.querySelector('#goal-title-input') as HTMLInputElement).value).toBe('Revisar texto');
    expect((target.querySelector('#goal-category-select') as HTMLSelectElement).value).toBe('cat-study');
    expect((target.querySelector('#goal-ms-select') as HTMLSelectElement).value).toBe('ms-study');
    expect(button('SÓ HOJE').className).toContain('bg-forest-dark');
    component!.$set({ isOpen: false });
    await settle();
    component!.$set({ isOpen: true });
    await settle();
    setInput('#goal-title-input', 'Texto revisado');
    button('Salvar Alterações').click();
    await settle();
    expect(updateGoal).toHaveBeenCalledWith('goal-edit', expect.objectContaining({ title: 'Texto revisado', categoryId: 'cat-study', milestoneId: 'ms-study', type: 'DAILY', targetDurationSec: 3600, colorTheme: 'AMBER' }));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('requires a title and keeps the dialog open after save failure for retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createGoal.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    await render();
    expect(button('Salvar Meta').disabled).toBe(true);
    setInput('#goal-title-input', 'Meta válida');
    await settle();
    expect(button('Salvar Meta').disabled).toBe(false);
    button('Salvar Meta').click(); await settle();
    expect(target.textContent).toContain('Não foi possível salvar a meta');
    expect(onClose).not.toHaveBeenCalled();
    button('Salvar Meta').click(); await settle();
    expect(createGoal).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores a second submit while a create request is pending', async () => {
    let resolveSave!: () => void;
    createGoal.mockImplementationOnce(() => new Promise<void>((resolve) => { resolveSave = resolve; }));
    await render();
    setInput('#goal-title-input', 'Meta em envio'); await settle();
    const submit = button('Salvar Meta');
    submit.click(); submit.click();
    expect(createGoal).toHaveBeenCalledOnce();
    await settle();
    expect(submit.disabled).toBe(true);
    resolveSave(); await settle();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
