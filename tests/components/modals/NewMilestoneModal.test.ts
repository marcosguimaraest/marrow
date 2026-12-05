// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { createClassComponent } from 'svelte/legacy';
import { writable } from 'svelte/store';
import NewMilestoneModal from '../../../src/components/modals/NewMilestoneModal.svelte';

const stores = vi.hoisted(() => ({ categoryStore: undefined as any, milestoneStore: undefined as any }));
vi.mock('../../../src/stores', () => ({
  get categoryStore() { return stores.categoryStore; },
  get milestoneStore() { return stores.milestoneStore; },
}));

describe('NewMilestoneModal SC8-A1', () => {
  let target: HTMLDivElement;
  let component: any;
  let createMilestone: ReturnType<typeof vi.fn>;
  let updateMilestone: ReturnType<typeof vi.fn>;
  let onClose: ReturnType<typeof vi.fn>;

  async function settle() { for (let index = 0; index < 8; index++) await tick(); }
  async function render(props: Record<string, unknown> = {}) {
    component = createClassComponent({ component: NewMilestoneModal as any, target, props: { isOpen: true, onClose, ...props } });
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
    target = document.createElement('div'); document.body.append(target);
    createMilestone = vi.fn().mockResolvedValue(undefined);
    updateMilestone = vi.fn().mockResolvedValue(undefined);
    onClose = vi.fn();
    stores.categoryStore = writable({ categories: [{ id: 'cat-study', name: 'ESTUDO', icon: 'menu_book' }, { id: 'cat-dev', name: 'CÓDIGO', icon: 'terminal' }] });
    stores.milestoneStore = { createMilestone, updateMilestone };
  });

  afterEach(async () => {
    if (component) component.$destroy();
    component = undefined; target.remove(); vi.restoreAllMocks();
  });

  it('places project details in the main column and palette in the side column with no new scroll owner', async () => {
    await render();
    expect(target.querySelector('[data-testid="milestone-form-columns"]')?.className).toMatch(/grid-cols-2/);
    expect(target.querySelector('#ms-title-input')).not.toBeNull();
    expect(target.querySelector('#ms-desc-input')).not.toBeNull();
    expect(target.querySelector('#ms-target-date')).not.toBeNull();
    expect(target.querySelector('[data-testid="milestone-form-scroll"]')).toBeNull();
    expect(target.textContent).not.toContain('Estado do Ciclo de Vida');
    expect(target.textContent).not.toContain('cascateará');
    expect(button('Salvar Milestone').parentElement?.textContent).toContain('Cancelar');
    const title = target.querySelector('#ms-title-input') as HTMLInputElement;
    title.focus();
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(title);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('creates a project using optional category/date and every palette choice', async () => {
    await render();
    setInput('#ms-title-input', 'Projeto livro');
    setInput('#ms-desc-input', 'Ler e anotar');
    await settle();
    setInput('#ms-target-date', '2026-12-01');
    await settle();
    (target.querySelector('#ms-category-select') as HTMLSelectElement).value = 'cat-study';
    target.querySelector('#ms-category-select')?.dispatchEvent(new Event('change', { bubbles: true }));
    for (const label of ['Floresta', 'Âmbar', 'Terracota', 'Nanquim']) { button(label).click(); await settle(); expect(button(label).getAttribute('aria-pressed')).toBe('true'); }
    button('Terracota').click();
    button('Salvar Milestone').click(); await settle();
    expect(createMilestone).toHaveBeenCalledWith(expect.objectContaining({ title: 'Projeto livro', description: 'Ler e anotar', categoryId: 'cat-study', targetDate: '2026-12-01', colorTheme: 'TERRACOTTA' }));
  });

  it('initializes edit values and keeps lifecycle controls with the cascade warning adjacent', async () => {
    const milestone = { id: 'ms-edit', title: 'Projeto existente', description: 'Descrição', categoryId: 'cat-study', targetDate: '2026-12-01', colorTheme: 'AMBER', status: 'ACTIVE' } as any;
    await render({ milestoneToEdit: milestone });
    expect((target.querySelector('#ms-title-input') as HTMLInputElement).value).toBe('Projeto existente');
    expect((target.querySelector('#ms-desc-input') as HTMLInputElement).value).toBe('Descrição');
    expect((target.querySelector('#ms-target-date') as HTMLInputElement).value).toBe('2026-12-01');
    const warning = [...target.querySelectorAll('p')].find((item) => item.textContent?.includes('estado de todas as metas vinculadas'));
    expect(warning).toBeDefined();
    expect(warning?.previousElementSibling?.textContent).toContain('ABANDONADO');
    button('CONCLUÍDO').click();
    button('Salvar Alterações').click(); await settle();
    expect(updateMilestone).toHaveBeenCalledWith('ms-edit', expect.objectContaining({ status: 'COMPLETED', categoryId: 'cat-study', targetDate: '2026-12-01', colorTheme: 'AMBER' }));
  });

  it('validates title and permits retry after a failed save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createMilestone.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    await render();
    expect(button('Salvar Milestone').disabled).toBe(true);
    setInput('#ms-title-input', 'Projeto válido');
    await settle();
    button('Salvar Milestone').click(); await settle();
    expect(target.textContent).toContain('Não foi possível salvar o marco');
    expect(onClose).not.toHaveBeenCalled();
    button('Salvar Milestone').click(); await settle();
    expect(createMilestone).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores a second submit while a create request is pending', async () => {
    let resolveSave!: () => void;
    createMilestone.mockImplementationOnce(() => new Promise<void>((resolve) => { resolveSave = resolve; }));
    await render();
    setInput('#ms-title-input', 'Projeto em envio');
    await settle();
    const submit = button('Salvar Milestone');
    submit.click();
    submit.click();
    expect(createMilestone).toHaveBeenCalledOnce();
    await settle();
    expect(submit.disabled).toBe(true);
    resolveSave(); await settle();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
