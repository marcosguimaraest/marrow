import type { ICategoryRepository } from '../domain/category-repository';
import {
  type Category,
  type CreateCategoryParams,
  type UpdateCategoryParams,
  DEFAULT_CATEGORIES,
  createCategoryEntity,
} from '../domain/category';
import { CREATE_CATEGORIES_TABLE_SQL } from './sqlite-schema';

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color_token: string | null;
  is_default: number;
  is_active?: number;
  created_at: string;
}

export class SqliteCategoryRepository implements ICategoryRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryCategories: Map<string, Category> = new Map();
  private isInitialized = false;

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async getDb(): Promise<any> {
    if (!this.isTauri) return null;
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        try {
          const Database = (await import('@tauri-apps/plugin-sql')).default;
          const db = await Database.load('sqlite:marrow.db');
          await db.execute(CREATE_CATEGORIES_TABLE_SQL);
          await this.migrateSchema(db);
          await this.seedDefaults(db);
          return db;
        } catch (err) {
          this.dbPromise = null;
          throw err;
        }
      })();
    }
    return this.dbPromise;
  }

  private async migrateSchema(db: any): Promise<void> {
    const catTableInfo: Array<{ name: string }> = await db.select('PRAGMA table_info(categories)');
    const catCols = new Set(catTableInfo.map(c => c.name));
    if (!catCols.has('is_active')) {
      await db.execute('ALTER TABLE categories ADD COLUMN is_active INTEGER DEFAULT 1');
    }
  }

  private async seedDefaults(db: any): Promise<void> {
    for (const seed of DEFAULT_CATEGORIES) {
      const existing: CategoryRow[] = await db.select(
        'SELECT id FROM categories WHERE id = $1 LIMIT 1',
        [seed.id]
      );
      if (!existing || existing.length === 0) {
        await db.execute(
          'INSERT INTO categories (id, name, icon, color_token, is_default, is_active, created_at) VALUES ($1, $2, $3, $4, 1, 1, $5)',
          [seed.id, seed.name, seed.icon, seed.colorToken ?? null, new Date().toISOString()]
        );
      }
    }
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    const db = await this.getDb();
    if (!db) {
      // Memory fallback for tests & web preview
      for (const seed of DEFAULT_CATEGORIES) {
        this.memoryCategories.set(seed.id, {
          id: seed.id,
          name: seed.name,
          icon: seed.icon,
          colorToken: seed.colorToken,
          isDefault: true,
          isActive: true,
          createdAt: new Date().toISOString(),
        });
      }
    }
    this.isInitialized = true;
  }

  async findAll(): Promise<Category[]> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memoryCategories.values()).filter(c => c.isActive !== false);
    }

    const rows: CategoryRow[] = await db.select(
      'SELECT * FROM categories WHERE is_active != 0 ORDER BY is_default DESC, name ASC'
    );
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      icon: r.icon,
      colorToken: r.color_token ?? undefined,
      isDefault: r.is_default === 1,
      isActive: r.is_active !== 0,
      createdAt: r.created_at,
    }));
  }

  async findById(id: string): Promise<Category | null> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return this.memoryCategories.get(id) || null;
    }

    const rows: CategoryRow[] = await db.select('SELECT * FROM categories WHERE id = $1 LIMIT 1', [id]);
    if (!rows || rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      name: r.name,
      icon: r.icon,
      colorToken: r.color_token ?? undefined,
      isDefault: r.is_default === 1,
      isActive: r.is_active !== 0,
      createdAt: r.created_at,
    };
  }

  async createCategory(params: CreateCategoryParams): Promise<Category> {
    await this.init();
    const entity = createCategoryEntity(params);
    const db = await this.getDb();
    if (!db) {
      this.memoryCategories.set(entity.id, entity);
      return entity;
    }

    await db.execute(
      'INSERT INTO categories (id, name, icon, color_token, is_default, is_active, created_at) VALUES ($1, $2, $3, $4, 0, 1, $5)',
      [entity.id, entity.name, entity.icon, entity.colorToken ?? null, entity.createdAt]
    );
    return entity;
  }

  async updateCategory(id: string, params: UpdateCategoryParams): Promise<Category> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryCategories.get(id);
      if (!existing) throw new Error(`Category not found: ${id}`);
      const updated: Category = {
        ...existing,
        name: params.name !== undefined ? params.name.trim().toUpperCase() : existing.name,
        icon: params.icon !== undefined ? params.icon.trim() : existing.icon,
        colorToken: params.colorToken !== undefined ? params.colorToken : existing.colorToken,
      };
      this.memoryCategories.set(id, updated);
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Category not found: ${id}`);
    const name = params.name !== undefined ? params.name.trim().toUpperCase() : existing.name;
    const icon = params.icon !== undefined ? params.icon.trim() : existing.icon;
    const colorToken = params.colorToken !== undefined ? params.colorToken : existing.colorToken;

    await db.execute(
      'UPDATE categories SET name = $1, icon = $2, color_token = $3 WHERE id = $4',
      [name, icon, colorToken ?? null, id]
    );

    return {
      ...existing,
      name,
      icon,
      colorToken,
    };
  }

  async deactivateCategory(id: string): Promise<void> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryCategories.get(id);
      if (!existing) throw new Error(`Category not found: ${id}`);
      if (existing.isDefault) {
        throw new Error('Categorias padrão do sistema não podem ser desativadas');
      }
      existing.isActive = false;
      this.memoryCategories.set(id, existing);
      return;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Category not found: ${id}`);
    if (existing.isDefault) {
      throw new Error('Categorias padrão do sistema não podem ser desativadas');
    }

    await db.execute('UPDATE categories SET is_active = 0 WHERE id = $1', [id]);
  }
}
