import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryCategoryRepository } from './in-memory-category-repository';

describe('InMemoryCategoryRepository', () => {
  let repo: InMemoryCategoryRepository;

  beforeEach(async () => {
    repo = new InMemoryCategoryRepository();
    await repo.init();
  });

  it('should seed default categories and subactivities on init', async () => {
    const categories = await repo.findAll();
    expect(categories.length).toBeGreaterThanOrEqual(4);

    const devCat = categories.find(c => c.name === 'CÓDIGO & DEV');
    expect(devCat).toBeDefined();

    const subactivities = await repo.findSubactivities(devCat!.id);
    expect(subactivities.length).toBeGreaterThan(0);
    expect(subactivities.map(s => s.name)).toContain('Refatoração');
  });

  it('should allow creating a new custom category and subactivity', async () => {
    const createdCat = await repo.createCategory({
      name: 'Design Gráfico',
      icon: 'brush',
    });

    expect(createdCat.name).toBe('DESIGN GRÁFICO');
    expect(createdCat.icon).toBe('brush');

    const createdSub = await repo.createSubactivity({
      categoryId: createdCat.id,
      name: 'Wireframing',
    });

    expect(createdSub.name).toBe('Wireframing');
    const subs = await repo.findSubactivities(createdCat.id);
    expect(subs).toHaveLength(1);
    expect(subs[0].name).toBe('Wireframing');
  });
});
