import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { createCategoryStore } from '../../src/stores/category-store';
import { InMemoryCategoryRepository } from '../../src/infra/in-memory-category-repository';

describe('categoryStore', () => {
  let repo: InMemoryCategoryRepository;
  let store: ReturnType<typeof createCategoryStore>;

  beforeEach(async () => {
    repo = new InMemoryCategoryRepository();
    await repo.init();
    store = createCategoryStore(repo);
    await store.init();
  });

  it('should initialize with default categories and select the first category', () => {
    const state = get(store);
    expect(state.categories.length).toBeGreaterThanOrEqual(4);
    expect(state.selectedCategoryId).toBeDefined();
  });

  it('should switch selected category', () => {
    const state = get(store);
    const devCat = state.categories.find(c => c.name === 'CÓDIGO & DEV');
    expect(devCat).toBeDefined();

    store.selectCategory(devCat!.id);
    const updated = get(store);
    expect(updated.selectedCategoryId).toBe(devCat!.id);
  });

  it('should update an existing category and refresh store', async () => {
    const state = get(store);
    const firstCat = state.categories[0];
    await store.updateCategory(firstCat.id, { name: 'NOVO NOME' });
    const updated = get(store);
    expect(updated.categories.find(c => c.id === firstCat.id)?.name).toBe('NOVO NOME');
  });

  it('should deactivate category and reselect first available if currently selected', async () => {
    const custom = await store.createCategory({ name: 'Provisoria', icon: 'folder' });
    expect(get(store).selectedCategoryId).toBe(custom.id);

    await store.deactivateCategory(custom.id);
    const updated = get(store);
    expect(updated.categories.some(c => c.id === custom.id)).toBe(false);
    expect(updated.selectedCategoryId).not.toBe(custom.id);
    expect(updated.selectedCategoryId).toBe(updated.categories[0].id);
  });

  it('should invoke onCategoryChanged callback on createCategory, updateCategory, and deactivateCategory', async () => {
    let callCount = 0;
    const testStore = createCategoryStore(repo, async () => {
      callCount += 1;
    });
    await testStore.init();
    expect(callCount).toBe(0);

    const created = await testStore.createCategory({ name: 'Nova', icon: 'folder' });
    expect(callCount).toBe(1);

    await testStore.updateCategory(created.id, { name: 'Atualizada' });
    expect(callCount).toBe(2);

    await testStore.deactivateCategory(created.id);
    expect(callCount).toBe(3);
  });
});
