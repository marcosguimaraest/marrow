import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteCategoryRepository } from '../../src/infra/sqlite-category-repository';

describe('SqliteCategoryRepository', () => {
  let repo: SqliteCategoryRepository;

  beforeEach(async () => {
    repo = new SqliteCategoryRepository();
    await repo.init();
  });

  it('should seed default categories', async () => {
    const categories = await repo.findAll();
    expect(categories.length).toBeGreaterThanOrEqual(4);

    const dev = categories.find(c => c.name === 'CÓDIGO & DEV');
    expect(dev).toBeDefined();
  });

  it('should support finding category by id and adding custom category', async () => {
    const cat = await repo.createCategory({
      name: 'Música & Áudio',
      icon: 'headphones',
    });

    const found = await repo.findById(cat.id);
    expect(found).not.toBeNull();
    expect(found?.name).toBe('MÚSICA & ÁUDIO');
  });

  it('should support updating and deactivating categories', async () => {
    const cat = await repo.createCategory({
      name: 'Vídeo & Motion',
      icon: 'palette',
    });

    const updated = await repo.updateCategory(cat.id, {
      name: 'Vídeo & Animação',
      icon: 'brush',
    });
    expect(updated.name).toBe('VÍDEO & ANIMAÇÃO');

    await repo.deactivateCategory(cat.id);
    const all = await repo.findAll();
    expect(all.some(c => c.id === cat.id)).toBe(false);
  });
});
