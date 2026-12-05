import { describe, it, expect } from 'vitest';
import { DEFAULT_CATEGORIES, createCategoryEntity } from '../../src/domain/category';

describe('Category Domain Entity', () => {
  it('should provide default seed categories with icons', () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(4);
    const names = DEFAULT_CATEGORIES.map(c => c.name);
    expect(names).toContain('JOURNAL');
    expect(names).toContain('CÓDIGO & DEV');
    expect(names).toContain('ESCRITA & ZINE');
    expect(names).toContain('ESTUDO & LEITURA');

    const journal = DEFAULT_CATEGORIES.find(c => c.name === 'JOURNAL');
    expect(journal?.icon).toBe('auto_stories');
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
    expect(category.isActive).toBe(true);
  });
});
