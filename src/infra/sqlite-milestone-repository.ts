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
        id, title, description, category_id, target_date, status, is_active, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, 1, $7)`,
      [
        entity.id,
        entity.title,
        entity.description ?? null,
        entity.categoryId ?? null,
        entity.targetDate ?? null,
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
        description: params.description !== undefined ? params.description?.trim() : existing.description,
        categoryId: params.categoryId !== undefined ? params.categoryId : existing.categoryId,
        targetDate: params.targetDate !== undefined ? params.targetDate : existing.targetDate,
        status: params.status !== undefined ? params.status : existing.status,
      };
      if (params.status === 'COMPLETED' && !existing.completedAt) {
        updated.completedAt = new Date().toISOString();
      }
      this.memoryMilestones.set(id, updated);
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Milestone not found: ${id}`);
    const title = params.title !== undefined ? params.title.trim() : existing.title;
    const description = params.description !== undefined ? params.description?.trim() : existing.description;
    const categoryId = params.categoryId !== undefined ? params.categoryId : existing.categoryId;
    const targetDate = params.targetDate !== undefined ? params.targetDate : existing.targetDate;
    const status = params.status !== undefined ? params.status : existing.status;
    const completedAt = status === 'COMPLETED' ? (existing.completedAt || new Date().toISOString()) : null;

    await db.execute(
      `UPDATE milestones SET
        title = $1, description = $2, category_id = $3, target_date = $4, status = $5, completed_at = $6
      WHERE id = $7`,
      [
        title,
        description ?? null,
        categoryId ?? null,
        targetDate ?? null,
        status,
        completedAt,
        id,
      ]
    );

    return {
      ...existing,
      title,
      description,
      categoryId,
      targetDate,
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
      await this.goalRepo.updateStatusByMilestoneId(id, status);
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Milestone not found: ${id}`);

    await db.execute(
      'UPDATE milestones SET status = $1, completed_at = $2 WHERE id = $3',
      [status, completedAt, id]
    );

    await this.goalRepo.updateStatusByMilestoneId(id, status);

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
    const allSessions = await this.sessionRepo.findTodaySessions(date);
    const result: MilestoneWithProgress[] = [];

    for (const milestone of allMilestones) {
      if (milestone.isActive === false) continue;

      const linkedGoals = await this.goalRepo.findByMilestoneId(milestone.id);
      const linkedGoalsWithProgress: GoalWithProgress[] = linkedGoals.map(goal => ({
        goal,
        progress: calculateGoalProgress(goal, allSessions),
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
      status: (r.status as MilestoneStatus) || 'ACTIVE',
      isActive: r.is_active !== undefined ? r.is_active !== 0 : true,
      createdAt: r.created_at,
      completedAt: r.completed_at ?? undefined,
    };
  }
}