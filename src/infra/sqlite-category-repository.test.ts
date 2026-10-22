import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteCategoryRepository } from './sqlite-category-repository';

describe('SqliteCategoryRepository', () => {
  let repo: SqliteCategoryRepository;

  beforeEach(async () => {
    repo = new SqliteCategoryRepository();
    await repo.init();
  });

  it('should seed default categories and subactivities', async () => {
    const categories = await repo.findAll();
    expect(categories.length).toBeGreaterThanOrEqual(4);

    const dev = categories.find(c => c.name === 'CÓDIGO & DEV');
    expect(dev).toBeDefined();

    const subs = await repo.findSubactivities(dev!.id);
    expect(subs.length).toBeGreaterThan(0);
    expect(subs.map(s => s.name)).toContain('Refatoração');
  });

  it('should support finding category by id and adding custom category & subactivity', async () => {
    const cat = await repo.createCategory({
      name: 'Música & Áudio',
      icon: 'headphones',
    });

    const found = await repo.findById(cat.id);
    expect(found).not.toBeNull();
    expect(found?.name).toBe('MÚSICA & ÁUDIO');

    const sub = await repo.createSubactivity({
      categoryId: cat.id,
      name: 'Mixagem',
    });

    const subs = await repo.findSubactivities(cat.id);
    expect(subs.map(s => s.name)).toContain('Mixagem');
  });
});
