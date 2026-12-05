// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { createClassComponent } from 'svelte/legacy';
import NewCategoryModal from '../../../src/components/modals/NewCategoryModal.svelte';

const stores = vi.hoisted(() => ({ categoryStore: undefined as any }));
vi.mock('../../../src/stores', () => ({ get categoryStore() { return stores.categoryStore; } }));

describe('NewCategoryModal SC9-A2', () => {
  let target: HTMLDivElement;
  let component: any;
  let createCategory: ReturnType<typeof vi.fn>;
  let updateCategory: ReturnType<typeof vi.fn>;
  let onClose: ReturnType<typeof vi.fn>;

  async function settle() { for (let index = 0; index < 8; index++) await tick(); }
  async function render(props: Record<string, unknown> = {}) {
    component = createClassComponent({ component: NewCategoryModal as any, target, props: { isOpen: true, onClose, ...props } });
    await settle();
  }
  function setInput(value: string) {
    const input = target.querySelector('#cat-name-input') as HTMLInputElement;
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
    createCategory = vi.fn().mockResolvedValue(undefined);
    updateCategory = vi.fn().mockResolvedValue(undefined);
    onClose = vi.fn();
    stores.categoryStore = { createCategory, updateCategory };
  });

  afterEach(async () => {
    if (component) component.$destroy();
    component = undefined; target.remove(); vi.restoreAllMocks();
  });

  it('uses two explicit stages and navigation preserves the draft without saving', async () => {
    await render();
    setInput('Pesquisa'); await settle();
    button('Escolher ícone').click(); await settle();
    expect(target.querySelector('#cat-name-input')).toBeNull();
    expect(target.querySelectorAll('[data-category-icon]')).toHaveLength(15);
    expect([...target.querySelectorAll('[data-category-icon]')].map((item) => item.getAttribute('data-category-icon'))).toEqual([
      'folder', 'terminal', 'code', 'auto_stories', 'menu_book', 'history_edu', 'brush', 'palette', 'headphones', 'psychology', 'fitness_center', 'construction', 'biotech', 'science', 'edit_note',
    ]);
    expect(createCategory).not.toHaveBeenCalled();
    const closeCallsBeforeEscape = onClose.mock.calls.length;
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(closeCallsBeforeEscape);
    button('Voltar').click(); await settle();
    expect((target.querySelector('#cat-name-input') as HTMLInputElement).value).toBe('Pesquisa');
    button('Escolher ícone').click(); await settle();
    button('science').click();
    expect(createCategory).not.toHaveBeenCalled();
    button('Voltar').click(); await settle();
    expect((target.querySelector('#cat-name-input') as HTMLInputElement).value).toBe('Pesquisa');
    button('Escolher ícone').click(); await settle();
    expect(button('Salvar Categoria').type).toBe('button');
    button('Salvar Categoria').click(); await settle();
    expect(createCategory).toHaveBeenCalledOnce();
    expect(createCategory).toHaveBeenCalledWith({ name: 'Pesquisa', icon: 'science' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('preserves editing values and supports failed-save retry and duplicate-submit protection', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let resolveSave!: () => void;
    updateCategory.mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => new Promise<void>((resolve) => { resolveSave = resolve; }));
    const edit = { id: 'cat-edit', name: 'ESCRITA', icon: 'history_edu' } as any;
    await render({ categoryToEdit: edit });
    expect((target.querySelector('#cat-name-input') as HTMLInputElement).value).toBe('ESCRITA');
    button('Escolher ícone').click(); await settle();
    expect(button('history_edu').className).toContain('bg-forest-dark');
    button('code').click();
    button('Voltar').click(); await settle();
    setInput('RASCUNHO'); await settle();
    component.$set({ isOpen: false }); await settle();
    component.$set({ isOpen: true }); await settle();
    expect((target.querySelector('#cat-name-input') as HTMLInputElement).value).toBe('ESCRITA');
    button('Escolher ícone').click(); await settle();
    expect(button('history_edu').getAttribute('aria-pressed')).toBe('true');
    button('code').click();
    const submit = button('Salvar Alterações');
    submit.click(); await settle();
    expect(target.textContent).toContain('Não foi possível salvar a categoria');
    expect(onClose).not.toHaveBeenCalled();
    submit.click();
    submit.click();
    expect(updateCategory).toHaveBeenCalledTimes(2);
    expect(createCategory).not.toHaveBeenCalled();
    await settle();
    expect(submit.disabled).toBe(true);
    resolveSave(); await settle();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('requires a nonblank name before advancing or saving', async () => {
    await render();
    expect(button('Escolher ícone').disabled).toBe(true);
    expect(target.textContent).not.toContain('Salvar Categoria');
    expect([...target.querySelectorAll('button')].every((item) => item.type === 'button')).toBe(true);
    expect(createCategory).not.toHaveBeenCalled();
  });
});
