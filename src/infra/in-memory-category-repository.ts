import type { ICategoryRepository } from '../domain/category-repository';
import {
  type Category,
  type CreateCategoryParams,
  type UpdateCategoryParams,
  DEFAULT_CATEGORIES,
  createCategoryEntity,
} from '../domain/category';

export class InMemoryCategoryRepository implements ICategoryRepository {
  private categories: Map<string, Category> = new Map();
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
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      this.categories.set(category.id, category);
    }

    this.isInitialized = true;
  }

  async findAll(): Promise<Category[]> {
    await this.init();
    return Array.from(this.categories.values()).filter(c => c.isActive !== false);
  }

  async findById(id: string): Promise<Category | null> {
    await this.init();
    return this.categories.get(id) || null;
  }

  async createCategory(params: CreateCategoryParams): Promise<Category> {
    await this.init();
    const entity = createCategoryEntity(params);
    this.categories.set(entity.id, entity);
    return entity;
  }

  async updateCategory(id: string, params: UpdateCategoryParams): Promise<Category> {
    await this.init();
    const existing = this.categories.get(id);
    if (!existing) {
      throw new Error(`Category not found: ${id}`);
    }

    const updated: Category = {
      ...existing,
      name: params.name !== undefined ? params.name.trim().toUpperCase() : existing.name,
      icon: params.icon !== undefined ? params.icon.trim() : existing.icon,
      colorToken: params.colorToken !== undefined ? params.colorToken : existing.colorToken,
    };
    this.categories.set(id, updated);
    return updated;
  }

  async deactivateCategory(id: string): Promise<void> {
    await this.init();
    const existing = this.categories.get(id);
    if (!existing) {
      throw new Error(`Category not found: ${id}`);
    }
    if (existing.isDefault) {
      throw new Error('Categorias padrão do sistema não podem ser desativadas');
    }

    existing.isActive = false;
    this.categories.set(id, existing);
  }
}
