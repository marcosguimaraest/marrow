import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryCategoryRepository } from '../../src/infra/in-memory-category-repository';

describe('InMemoryCategoryRepository', () => {
  let repo: InMemoryCategoryRepository;

  beforeEach(async () => {
    repo = new InMemoryCategoryRepository();
    await repo.init();
  });

  it('should seed default categories on init', async () => {
    const categories = await repo.findAll();
    expect(categories.length).toBeGreaterThanOrEqual(4);

    const devCat = categories.find(c => c.name === 'CÓDIGO & DEV');
    expect(devCat).toBeDefined();
  });

  it('should allow creating a new custom category', async () => {
    const createdCat = await repo.createCategory({
      name: 'Design Gráfico',
      icon: 'brush',
    });

    expect(createdCat.name).toBe('DESIGN GRÁFICO');
    expect(createdCat.icon).toBe('brush');
  });

  it('should allow updating an existing category name and icon', async () => {
    const createdCat = await repo.createCategory({
      name: 'Design Gráfico',
      icon: 'brush',
    });

    const updated = await repo.updateCategory(createdCat.id, {
      name: 'Design & Ilustração',
      icon: 'palette',
    });

    expect(updated.name).toBe('DESIGN & ILUSTRAÇÃO');
    expect(updated.icon).toBe('palette');

    const found = await repo.findById(createdCat.id);
    expect(found?.name).toBe('DESIGN & ILUSTRAÇÃO');
    expect(found?.icon).toBe('palette');
  });

  it('should deactivate a custom category and exclude it from findAll', async () => {
    const createdCat = await repo.createCategory({
      name: 'Temporária',
      icon: 'folder',
    });

    await repo.deactivateCategory(createdCat.id);

    const all = await repo.findAll();
    expect(all.some(c => c.id === createdCat.id)).toBe(false);
  });

  it('should prevent deactivating default system categories', async () => {
    const categories = await repo.findAll();
    const defaultCat = categories.find(c => c.isDefault);
    expect(defaultCat).toBeDefined();

    await expect(repo.deactivateCategory(defaultCat!.id)).rejects.toThrow(
      'Categorias padrão do sistema não podem ser desativadas'
    );
  });
});
