import { describe, it, expect } from 'vitest';
import { DEFAULT_CATEGORIES, createCategoryEntity, createSubactivityEntity } from './category';

describe('Category & Subactivity Domain Entity', () => {
  it('should provide default seed categories with icons and subactivities', () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(4);
    const names = DEFAULT_CATEGORIES.map(c => c.name);
    expect(names).toContain('JOURNAL');
    expect(names).toContain('CÓDIGO & DEV');
    expect(names).toContain('ESCRITA & ZINE');
    expect(names).toContain('ESTUDO & LEITURA');

    const journal = DEFAULT_CATEGORIES.find(c => c.name === 'JOURNAL');
    expect(journal?.icon).toBe('auto_stories');
    expect(journal?.defaultSubactivities).toContain('Reflexão Semanal');
  });

  it('should create a valid Category entity', () => {
    const category = createCategoryEntity({
      name: 'Design & Craft',
      icon: 'palette',
    });

    expect(category.id).toBeDefined();
    expect(category.name).toBe('DESIGN & CRAFT');
    expect(category.icon).toBe('palette');
    expect(category.createdAt).toBeDefined();
  });

  it('should create a valid Subactivity entity', () => {
    const subactivity = createSubactivityEntity({
      categoryId: 'cat_journal',
      name: 'Páginas Matinais',
    });

    expect(subactivity.id).toBeDefined();
    expect(subactivity.categoryId).toBe('cat_journal');
    expect(subactivity.name).toBe('Páginas Matinais');
    expect(subactivity.createdAt).toBeDefined();
  });
});
