import type { ICategoryRepository } from '../domain/category-repository';
import {
  type Category,
  type Subactivity,
  type CreateCategoryParams,
  type CreateSubactivityParams,
  DEFAULT_CATEGORIES,
  createCategoryEntity,
  createSubactivityEntity,
} from '../domain/category';

export class InMemoryCategoryRepository implements ICategoryRepository {
  private categories: Map<string, Category> = new Map();
  private subactivities: Map<string, Subactivity[]> = new Map();
  private isInitialized = false;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    for (const seed of DEFAULT_CATEGORIES) {
      const category: Category = {
        id: seed.id,
        name: seed.name,
        icon: seed.icon,
        colorToken: seed.colorToken,
        isDefault: true,
        createdAt: new Date().toISOString(),
      };
      this.categories.set(category.id, category);

      const subs: Subactivity[] = seed.defaultSubactivities.map((subName, index) => ({
        id: `sub_${seed.id}_${index}`,
        categoryId: seed.id,
        name: subName,
        createdAt: new Date().toISOString(),
      }));
      this.subactivities.set(seed.id, subs);
    }

    this.isInitialized = true;
  }

  async findAll(): Promise<Category[]> {
    await this.init();
    return Array.from(this.categories.values());
  }

  async findById(id: string): Promise<Category | null> {
    await this.init();
    return this.categories.get(id) || null;
  }

  async createCategory(params: CreateCategoryParams): Promise<Category> {
    await this.init();
    const entity = createCategoryEntity(params);
    this.categories.set(entity.id, entity);
    this.subactivities.set(entity.id, []);
    return entity;
  }

  async findSubactivities(categoryId: string): Promise<Subactivity[]> {
    await this.init();
    return this.subactivities.get(categoryId) || [];
  }

  async createSubactivity(params: CreateSubactivityParams): Promise<Subactivity> {
    await this.init();
    const entity = createSubactivityEntity(params);
    const existing = this.subactivities.get(params.categoryId) || [];
    existing.push(entity);
    this.subactivities.set(params.categoryId, existing);
    return entity;
  }
}
