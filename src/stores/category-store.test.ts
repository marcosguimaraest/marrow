import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { createCategoryStore } from './category-store';
import { InMemoryCategoryRepository } from '../infra/in-memory-category-repository';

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
    expect(state.subactivities.length).toBeGreaterThan(0);
  });

  it('should switch category and load its subactivities', async () => {
    const state = get(store);
    const devCat = state.categories.find(c => c.name === 'CÓDIGO & DEV');
    expect(devCat).toBeDefined();

    await store.selectCategory(devCat!.id);
    const updated = get(store);
    expect(updated.selectedCategoryId).toBe(devCat!.id);
    expect(updated.subactivities.map(s => s.name)).toContain('Refatoração');
  });

  it('should create a subactivity inline for the selected category', async () => {
    const state = get(store);
    await store.createSubactivity('Nova Tarefa Teste');
    const updated = get(store);
    expect(updated.subactivities.map(s => s.name)).toContain('Nova Tarefa Teste');
    expect(updated.selectedSubactivityId).toBeDefined();
  });
});
