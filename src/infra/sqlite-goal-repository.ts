import type { IGoalRepository } from '../domain/goal-repository';
import type { ISessionRepository } from '../domain/session-repository';
import {
  type Goal,
  type GoalStatus,
  type GoalWithProgress,
  type CreateGoalParams,
  type UpdateGoalParams,
  createGoalEntity,
  calculateGoalProgress,
} from '../domain/goal';
import { DEFAULT_GOAL_SEEDS } from './in-memory-goal-repository';
import { CREATE_GOALS_TABLE_SQL } from './sqlite-schema';

interface GoalRow {
  id: string;
  title: string;
  description: string | null;
  category_id: string;
  type: string;
  target_duration_sec: number;
  date: string | null;
  cycle_id: string | null;
  milestone_id?: string | null;
  color_theme?: string | null;
  status?: string | null;
  is_active?: number;
  created_at: string;
  completed_at: string | null;
}

export class SqliteGoalRepository implements IGoalRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryGoals: Map<string, Goal> = new Map();
  private isInitialized = false;

  constructor(private sessionRepo: ISessionRepository) {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async getDb(): Promise<any> {
    if (!this.isTauri) return null;
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        try {
          const Database = (await import('@tauri-apps/plugin-sql')).default;
          const db = await Database.load('sqlite:marrow.db');
          await db.execute(CREATE_GOALS_TABLE_SQL);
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
    const tableInfo: Array<{ name: string }> = await db.select('PRAGMA table_info(goals)');
    const cols = new Set(tableInfo.map(c => c.name));
    if (!cols.has('is_active')) {
      await db.execute('ALTER TABLE goals ADD COLUMN is_active INTEGER DEFAULT 1');
    }
    if (!cols.has('milestone_id')) {
      await db.execute('ALTER TABLE goals ADD COLUMN milestone_id TEXT');
    }
    if (!cols.has('status')) {
      await db.execute("ALTER TABLE goals ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
    }
    if (!cols.has('color_theme')) {
      await db.execute("ALTER TABLE goals ADD COLUMN color_theme TEXT DEFAULT 'FOREST'");
    }
    if (!cols.has('completed_at')) {
      await db.execute('ALTER TABLE goals ADD COLUMN completed_at TEXT');
    }
    await db.execute('CREATE INDEX IF NOT EXISTS idx_goals_milestone_id ON goals (milestone_id)');
    await db.execute('CREATE INDEX IF NOT EXISTS idx_goals_status ON goals (status)');
  }

  private async seedDefaults(db: any): Promise<void> {
    for (const seed of DEFAULT_GOAL_SEEDS) {
      const existing: GoalRow[] = await db.select(
        'SELECT id FROM goals WHERE id = $1 LIMIT 1',
        [seed.id]
      );
      if (!existing || existing.length === 0) {
        await db.execute(
          `INSERT INTO goals (
            id, title, description, category_id, type, target_duration_sec, date, cycle_id, milestone_id, color_theme, status, is_active, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1, $12)`,
          [
            seed.id,
            seed.title,
            seed.description ?? null,
            seed.categoryId,
            seed.type,
            seed.targetDurationSec,
            seed.date ?? null,
            seed.cycleId ?? null,
            seed.milestoneId ?? null,
            seed.colorTheme ?? 'FOREST',
            seed.status ?? 'ACTIVE',
            new Date().toISOString(),
          ]
        );
      }
    }
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    const db = await this.getDb();
    if (!db) {
      for (const seed of DEFAULT_GOAL_SEEDS) {
        const entity = createGoalEntity(seed);
        this.memoryGoals.set(entity.id, entity);
      }
    }
    this.isInitialized = true;
  }

  async findAll(): Promise<Goal[]> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memoryGoals.values()).filter(g => g.isActive !== false);
    }

    const rows: GoalRow[] = await db.select('SELECT * FROM goals WHERE is_active != 0 ORDER BY created_at ASC');
    return rows.map(r => this.mapRow(r));
  }

  async findById(id: string): Promise<Goal | null> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return this.memoryGoals.get(id) || null;
    }

    const rows: GoalRow[] = await db.select('SELECT * FROM goals WHERE id = $1 LIMIT 1', [id]);
    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  async findByMilestoneId(milestoneId: string): Promise<Goal[]> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memoryGoals.values()).filter(
        g => g.isActive !== false && g.milestoneId === milestoneId
      );
    }

    const rows: GoalRow[] = await db.select(
      'SELECT * FROM goals WHERE milestone_id = $1 AND is_active != 0 ORDER BY created_at ASC',
      [milestoneId]
    );
    return rows.map(r => this.mapRow(r));
  }

  async updateStatus(id: string, status: GoalStatus, completedAtStr?: string): Promise<Goal> {
    await this.init();
    const completedAt = status === 'COMPLETED' ? (completedAtStr || new Date().toISOString()) : null;
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryGoals.get(id);
      if (!existing) throw new Error(`Goal not found: ${id}`);
      const updated: Goal = {
        ...existing,
        status,
        completedAt: completedAt ?? undefined,
      };
      this.memoryGoals.set(id, updated);
      return updated;
    }

    if (completedAt) {
      await db.execute('UPDATE goals SET status = $1, completed_at = $2 WHERE id = $3', [status, completedAt, id]);
    } else {
      await db.execute('UPDATE goals SET status = $1, completed_at = NULL WHERE id = $2', [status, id]);
    }
    const updated = await this.findById(id);
    if (!updated) throw new Error(`Goal not found after updateStatus: ${id}`);
    return updated;
  }

  async updateStatusByMilestoneId(milestoneId: string, status: GoalStatus): Promise<void> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      for (const goal of this.memoryGoals.values()) {
        if (goal.milestoneId === milestoneId && goal.isActive !== false) {
          goal.status = status;
          if (status === 'COMPLETED') {
            goal.completedAt = new Date().toISOString();
          }
        }
      }
      return;
    }

    const completedAt = status === 'COMPLETED' ? new Date().toISOString() : null;
    if (completedAt) {
      await db.execute(
        'UPDATE goals SET status = $1, completed_at = $2 WHERE milestone_id = $3 AND is_active != 0',
        [status, completedAt, milestoneId]
      );
    } else {
      await db.execute(
        'UPDATE goals SET status = $1 WHERE milestone_id = $2 AND is_active != 0',
        [status, milestoneId]
      );
    }
  }

  async findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]> {
    await this.init();
    const allGoals = await this.findAll();
    const todaySessions = await this.sessionRepo.findTodaySessions(date);

    const result: GoalWithProgress[] = [];
    for (const goal of allGoals) {
      if (goal.isActive === false) continue;
      // Metas arquivadas ou abandonadas não aparecem nas metas ativas do dia
      if (goal.status === 'ARCHIVED' || goal.status === 'ABANDONED') continue;

      if (
        goal.type === 'FIXED_DAILY' ||
        goal.type === 'CYCLE' ||
        (goal.type === 'DAILY' && (!goal.date || goal.date === date))
      ) {
        const progress = calculateGoalProgress(goal, todaySessions, date);
        result.push({ goal, progress });
      }
    }

    return result;
  }

  async createGoal(params: CreateGoalParams): Promise<Goal> {
    await this.init();
    const entity = createGoalEntity(params);
    const db = await this.getDb();
    if (!db) {
      this.memoryGoals.set(entity.id, entity);
      return entity;
    }

    await db.execute(
      `INSERT INTO goals (
        id, title, description, category_id, type, target_duration_sec, date, cycle_id, milestone_id, color_theme, status, is_active, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1, $12)`,
      [
        entity.id,
        entity.title,
        entity.description ?? null,
        entity.categoryId,
        entity.type,
        entity.targetDurationSec,
        entity.date ?? null,
        entity.cycleId ?? null,
        entity.milestoneId ?? null,
        entity.colorTheme || 'FOREST',
        entity.status ?? 'ACTIVE',
        entity.createdAt,
      ]
    );

    return entity;
  }

  async updateGoal(id: string, params: UpdateGoalParams): Promise<Goal> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryGoals.get(id);
      if (!existing) throw new Error(`Goal not found: ${id}`);
      const updated: Goal = {
        ...existing,
        title: params.title !== undefined ? params.title.trim() : existing.title,
        description: params.description !== undefined ? params.description?.trim() : existing.description,
        categoryId: params.categoryId !== undefined ? params.categoryId : existing.categoryId,
        type: params.type !== undefined ? params.type : existing.type,
        targetDurationSec: params.targetDurationSec !== undefined ? params.targetDurationSec : existing.targetDurationSec,
        date: params.date !== undefined ? params.date : existing.date,
        cycleId: params.cycleId !== undefined ? params.cycleId : existing.cycleId,
        milestoneId: params.milestoneId !== undefined ? (params.milestoneId || undefined) : existing.milestoneId,
        colorTheme: params.colorTheme !== undefined ? params.colorTheme : existing.colorTheme,
        status: params.status !== undefined ? params.status : existing.status,
      };
      this.memoryGoals.set(id, updated);
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Goal not found: ${id}`);
    const title = params.title !== undefined ? params.title.trim() : existing.title;
    const description = params.description !== undefined ? params.description?.trim() : existing.description;
    const categoryId = params.categoryId !== undefined ? params.categoryId : existing.categoryId;
    const type = params.type !== undefined ? params.type : existing.type;
    const targetDurationSec = params.targetDurationSec !== undefined ? params.targetDurationSec : existing.targetDurationSec;
    const date = params.date !== undefined ? params.date : existing.date;
    const cycleId = params.cycleId !== undefined ? params.cycleId : existing.cycleId;
    const milestoneId = params.milestoneId !== undefined ? (params.milestoneId || undefined) : existing.milestoneId;
    const colorTheme = params.colorTheme !== undefined ? params.colorTheme : (existing.colorTheme || 'FOREST');
    const status = params.status !== undefined ? params.status : existing.status;

    await db.execute(
      `UPDATE goals SET
        title = $1, description = $2, category_id = $3, type = $4,
        target_duration_sec = $5, date = $6, cycle_id = $7, milestone_id = $8, status = $9, color_theme = $10
      WHERE id = $11`,
      [
        title,
        description ?? null,
        categoryId,
        type,
        targetDurationSec,
        date ?? null,
        cycleId ?? null,
        milestoneId ?? null,
        status ?? 'ACTIVE',
        colorTheme,
        id,
      ]
    );

    return {
      ...existing,
      title,
      description,
      categoryId,
      type,
      targetDurationSec,
      date,
      cycleId,
      milestoneId,
      colorTheme,
      status,
    };
  }

  async deactivateGoal(id: string): Promise<void> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryGoals.get(id);
      if (existing) {
        existing.isActive = false;
        this.memoryGoals.set(id, existing);
      }
      return;
    }

    await db.execute('UPDATE goals SET is_active = 0 WHERE id = $1', [id]);
  }

  async deleteGoal(id: string): Promise<void> {
    await this.deactivateGoal(id);
  }

  private mapRow(r: GoalRow): Goal {
    return {
      id: r.id,
      title: r.title,
      description: r.description ?? undefined,
      categoryId: r.category_id,
      type: r.type as any,
      targetDurationSec: r.target_duration_sec,
      date: r.date ?? undefined,
      cycleId: r.cycle_id ?? undefined,
      milestoneId: r.milestone_id ?? undefined,
      colorTheme: (r.color_theme as any) || 'FOREST',
      status: (r.status as any) ?? 'ACTIVE',
      isActive: r.is_active !== undefined ? r.is_active !== 0 : true,
      createdAt: r.created_at,
      completedAt: r.completed_at ?? undefined,
    };
  }
}
