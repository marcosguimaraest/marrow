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
import { CREATE_CATEGORIES_TABLE_SQL, CREATE_SUBACTIVITIES_TABLE_SQL } from './sqlite-schema';

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color_token: string | null;
  is_default: number;
  created_at: string;
}

interface SubactivityRow {
  id: string;
  category_id: string;
  name: string;
  created_at: string;
}

export class SqliteCategoryRepository implements ICategoryRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryCategories: Map<string, Category> = new Map();
  private memorySubactivities: Map<string, Subactivity[]> = new Map();
  private isInitialized = false;

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async getDb(): Promise<any> {
    if (!this.isTauri) return null;
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        const Database = (await import('@tauri-apps/plugin-sql')).default;
        const db = await Database.load('sqlite:marrow.db');
        await db.execute(CREATE_CATEGORIES_TABLE_SQL);
        await db.execute(CREATE_SUBACTIVITIES_TABLE_SQL);
        await this.seedDefaults(db);
        return db;
      })();
    }
    return this.dbPromise;
  }

  private async seedDefaults(db: any): Promise<void> {
    for (const seed of DEFAULT_CATEGORIES) {
      const existing: CategoryRow[] = await db.select(
        'SELECT id FROM categories WHERE id = $1 LIMIT 1',
        [seed.id]
      );
      if (!existing || existing.length === 0) {
        await db.execute(
          'INSERT INTO categories (id, name, icon, color_token, is_default, created_at) VALUES ($1, $2, $3, $4, 1, $5)',
          [seed.id, seed.name, seed.icon, seed.colorToken ?? null, new Date().toISOString()]
        );

        for (let i = 0; i < seed.defaultSubactivities.length; i++) {
          const subName = seed.defaultSubactivities[i];
          const subId = `sub_${seed.id}_${i}`;
          await db.execute(
            'INSERT INTO subactivities (id, category_id, name, created_at) VALUES ($1, $2, $3, $4)',
            [subId, seed.id, subName, new Date().toISOString()]
          );
        }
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
          createdAt: new Date().toISOString(),
        });
        const subs: Subactivity[] = seed.defaultSubactivities.map((subName, i) => ({
          id: `sub_${seed.id}_${i}`,
          categoryId: seed.id,
          name: subName,
          createdAt: new Date().toISOString(),
        }));
        this.memorySubactivities.set(seed.id, subs);
      }
    }
    this.isInitialized = true;
  }

  async findAll(): Promise<Category[]> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memoryCategories.values());
    }

    const rows: CategoryRow[] = await db.select('SELECT * FROM categories ORDER BY is_default DESC, name ASC');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      icon: r.icon,
      colorToken: r.color_token ?? undefined,
      isDefault: r.is_default === 1,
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
      createdAt: r.created_at,
    };
  }

  async createCategory(params: CreateCategoryParams): Promise<Category> {
    await this.init();
    const entity = createCategoryEntity(params);
    const db = await this.getDb();
    if (!db) {
      this.memoryCategories.set(entity.id, entity);
      this.memorySubactivities.set(entity.id, []);
      return entity;
    }

    await db.execute(
      'INSERT INTO categories (id, name, icon, color_token, is_default, created_at) VALUES ($1, $2, $3, $4, 0, $5)',
      [entity.id, entity.name, entity.icon, entity.colorToken ?? null, entity.createdAt]
    );
    return entity;
  }

  async findSubactivities(categoryId: string): Promise<Subactivity[]> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return this.memorySubactivities.get(categoryId) || [];
    }

    const rows: SubactivityRow[] = await db.select(
      'SELECT * FROM subactivities WHERE category_id = $1 ORDER BY created_at ASC',
      [categoryId]
    );
    return rows.map(r => ({
      id: r.id,
      categoryId: r.category_id,
      name: r.name,
      createdAt: r.created_at,
    }));
  }

  async createSubactivity(params: CreateSubactivityParams): Promise<Subactivity> {
    await this.init();
    const entity = createSubactivityEntity(params);
    const db = await this.getDb();
    if (!db) {
      const existing = this.memorySubactivities.get(params.categoryId) || [];
      existing.push(entity);
      this.memorySubactivities.set(params.categoryId, existing);
      return entity;
    }

    await db.execute(
      'INSERT INTO subactivities (id, category_id, name, created_at) VALUES ($1, $2, $3, $4)',
      [entity.id, entity.categoryId, entity.name, entity.createdAt]
    );
    return entity;
  }
}
