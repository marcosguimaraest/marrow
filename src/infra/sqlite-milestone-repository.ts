import type { IMilestoneRepository } from '../domain/milestone-repository';
import type { IGoalRepository } from '../domain/goal-repository';
import type { ISessionRepository } from '../domain/session-repository';
import {
  type Milestone,
  type MilestoneStatus,
  type MilestoneWithProgress,
  type CreateMilestoneParams,
  type UpdateMilestoneParams,
  createMilestoneEntity,
  calculateMilestoneProgress,
} from '../domain/milestone';
import { calculateGoalProgress, type GoalWithProgress } from '../domain/goal';
import { CREATE_MILESTONES_TABLE_SQL } from './sqlite-schema';
import { getLocalDateString } from '../domain/date-utils';

interface MilestoneRow {
  id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  target_date: string | null;
  color_theme?: string | null;
  status: string;
  is_active?: number;
  created_at: string;
  completed_at: string | null;
}

export class SqliteMilestoneRepository implements IMilestoneRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryMilestones: Map<string, Milestone> = new Map();
  private isInitialized = false;

  constructor(
    private goalRepo: IGoalRepository,
    private sessionRepo: ISessionRepository
  ) {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async getDb(): Promise<any> {
    if (!this.isTauri) return null;
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        try {
          const Database = (await import('@tauri-apps/plugin-sql')).default;
          const db = await Database.load('sqlite:marrow.db');
          await db.execute(CREATE_MILESTONES_TABLE_SQL);
          await this.migrateSchema(db);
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
    const tableInfo: Array<{ name: string }> = await db.select('PRAGMA table_info(milestones)');
    const cols = new Set(tableInfo.map(c => c.name));
    if (!cols.has('is_active')) {
      await db.execute('ALTER TABLE milestones ADD COLUMN is_active INTEGER DEFAULT 1');
    }
    if (!cols.has('status')) {
      await db.execute("ALTER TABLE milestones ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
    }
    if (!cols.has('color_theme')) {
      await db.execute("ALTER TABLE milestones ADD COLUMN color_theme TEXT DEFAULT 'FOREST'");
    }
    if (!cols.has('target_date')) {
      await db.execute('ALTER TABLE milestones ADD COLUMN target_date TEXT');
    }
    if (!cols.has('completed_at')) {
      await db.execute('ALTER TABLE milestones ADD COLUMN completed_at TEXT');
    }
    await db.execute('CREATE INDEX IF NOT EXISTS idx_milestones_status ON milestones (status)');
    await db.execute('CREATE INDEX IF NOT EXISTS idx_milestones_category_id ON milestones (category_id)');
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    await this.getDb();
    this.isInitialized = true;
  }

  async findAll(): Promise<Milestone[]> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memoryMilestones.values()).filter(m => m.isActive !== false);
    }

    const rows: MilestoneRow[] = await db.select(
      'SELECT * FROM milestones WHERE is_active != 0 ORDER BY created_at ASC'
    );
    return rows.map(r => this.mapRow(r));
  }

  async findById(id: string): Promise<Milestone | null> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return this.memoryMilestones.get(id) || null;
    }

    const rows: MilestoneRow[] = await db.select(
      'SELECT * FROM milestones WHERE id = $1 LIMIT 1',
      [id]
    );
    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  async create(params: CreateMilestoneParams): Promise<Milestone> {
    await this.init();
    const entity = createMilestoneEntity(params);
    const db = await this.getDb();
    if (!db) {
      this.memoryMilestones.set(entity.id, entity);
      return entity;
    }

    await db.execute(
      `INSERT INTO milestones (
        id, title, description, category_id, target_date, color_theme, status, is_active, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8)`,
      [
        entity.id,
        entity.title,
        entity.description ?? null,
        entity.categoryId ?? null,
        entity.targetDate ?? null,
        entity.colorTheme || 'FOREST',
        entity.status,
        entity.createdAt,
      ]
    );

    return entity;
  }

  async update(id: string, params: UpdateMilestoneParams): Promise<Milestone> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryMilestones.get(id);
      if (!existing) throw new Error(`Milestone not found: ${id}`);
      const updated: Milestone = {
        ...existing,
        title: params.title !== undefined ? params.title.trim() : existing.title,
        description: params.description !== undefined ? (params.description?.trim() || undefined) : existing.description,
        categoryId: params.categoryId !== undefined ? (params.categoryId || undefined) : existing.categoryId,
        targetDate: params.targetDate !== undefined ? (params.targetDate?.trim() || undefined) : existing.targetDate,
        colorTheme: params.colorTheme !== undefined ? params.colorTheme : existing.colorTheme,
        status: params.status !== undefined ? params.status : existing.status,
      };
      if (params.status === 'COMPLETED' && !existing.completedAt) {
        updated.completedAt = new Date().toISOString();
      } else if (params.status && params.status !== 'COMPLETED') {
        updated.completedAt = undefined;
      }
      this.memoryMilestones.set(id, updated);
      if (params.status && params.status !== existing.status) {
        try {
          await this.goalRepo.updateStatusByMilestoneId(id, params.status);
        } catch (error) {
          // A falha na cascata não deve deixar o marco à frente das metas filhas.
          this.memoryMilestones.set(id, existing);
          throw error;
        }
      }
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Milestone not found: ${id}`);
    const title = params.title !== undefined ? params.title.trim() : existing.title;
    const description = params.description !== undefined ? (params.description?.trim() || null) : (existing.description ?? null);
    const categoryId = params.categoryId !== undefined ? (params.categoryId || null) : (existing.categoryId ?? null);
    const targetDate = params.targetDate !== undefined ? (params.targetDate?.trim() || null) : (existing.targetDate ?? null);
    const colorTheme = params.colorTheme !== undefined ? params.colorTheme : (existing.colorTheme || 'FOREST');
    const status = params.status !== undefined ? params.status : existing.status;
    const completedAt = status === 'COMPLETED' ? (existing.completedAt || new Date().toISOString()) : null;

    await db.execute(
      `UPDATE milestones SET
        title = $1, description = $2, category_id = $3, target_date = $4, color_theme = $5, status = $6, completed_at = $7
      WHERE id = $8`,
      [
        title,
        description,
        categoryId,
        targetDate,
        colorTheme,
        status,
        completedAt,
        id,
      ]
    );

    if (params.status !== undefined && params.status !== existing.status) {
      try {
        await this.goalRepo.updateStatusByMilestoneId(id, params.status);
      } catch (error) {
        // Reverte o estado do marco para que uma nova tentativa repita a cascata.
        await db.execute(
          'UPDATE milestones SET status = $1, completed_at = $2 WHERE id = $3',
          [existing.status, existing.completedAt ?? null, id]
        );
        throw error;
      }
    }

    return {
      ...existing,
      title,
      description: description ?? undefined,
      categoryId: categoryId ?? undefined,
      targetDate: targetDate ?? undefined,
      colorTheme,
      status,
      completedAt: completedAt ?? undefined,
    };
  }

  async updateStatus(id: string, status: MilestoneStatus): Promise<Milestone> {
    await this.init();
    const db = await this.getDb();
    const completedAt = status === 'COMPLETED' ? new Date().toISOString() : null;

    if (!db) {
      const existing = this.memoryMilestones.get(id);
      if (!existing) throw new Error(`Milestone not found: ${id}`);
      const updated: Milestone = {
        ...existing,
        status,
        completedAt: completedAt ?? undefined,
      };
      this.memoryMilestones.set(id, updated);
      try {
        await this.goalRepo.updateStatusByMilestoneId(id, status);
      } catch (error) {
        this.memoryMilestones.set(id, existing);
        throw error;
      }
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Milestone not found: ${id}`);

    await db.execute(
      'UPDATE milestones SET status = $1, completed_at = $2 WHERE id = $3',
      [status, completedAt, id]
    );

    try {
      await this.goalRepo.updateStatusByMilestoneId(id, status);
    } catch (error) {
      await db.execute(
        'UPDATE milestones SET status = $1, completed_at = $2 WHERE id = $3',
        [existing.status, existing.completedAt ?? null, id]
      );
      throw error;
    }

    return {
      ...existing,
      status,
      completedAt: completedAt ?? undefined,
    };
  }

  async deactivate(id: string): Promise<void> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryMilestones.get(id);
      if (existing) {
        existing.isActive = false;
        this.memoryMilestones.set(id, existing);
      }
      return;
    }

    await db.execute('UPDATE milestones SET is_active = 0 WHERE id = $1', [id]);
  }

  async findMilestonesWithProgress(date: string = getLocalDateString()): Promise<MilestoneWithProgress[]> {
    await this.init();
    const allMilestones = await this.findAll();
    const allSessions = await this.sessionRepo.findAll();
    const result: MilestoneWithProgress[] = [];

    for (const milestone of allMilestones) {
      if (milestone.isActive === false) continue;

      const linkedGoals = await this.goalRepo.findByMilestoneId(milestone.id);
      const linkedGoalsWithProgress: GoalWithProgress[] = linkedGoals.map(goal => ({
        goal,
        progress: calculateGoalProgress(goal, allSessions, date),
      }));

      const progress = calculateMilestoneProgress(milestone, linkedGoalsWithProgress);
      result.push({
        milestone,
        progress,
        linkedGoals: linkedGoalsWithProgress,
      });
    }

    return result;
  }

  private mapRow(r: MilestoneRow): Milestone {
    return {
      id: r.id,
      title: r.title,
      description: r.description ?? undefined,
      categoryId: r.category_id ?? undefined,
      targetDate: r.target_date ?? undefined,
      colorTheme: (r.color_theme as any) || 'FOREST',
      status: (r.status as MilestoneStatus) || 'ACTIVE',
      isActive: r.is_active !== undefined ? r.is_active !== 0 : true,
      createdAt: r.created_at,
      completedAt: r.completed_at ?? undefined,
    };
  }
}