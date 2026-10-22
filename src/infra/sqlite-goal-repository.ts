import type { IGoalRepository } from '../domain/goal-repository';
import type { ISessionRepository } from '../domain/session-repository';
import {
  type Goal,
  type GoalWithProgress,
  type CreateGoalParams,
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
        const Database = (await import('@tauri-apps/plugin-sql')).default;
        const db = await Database.load('sqlite:marrow.db');
        await db.execute(CREATE_GOALS_TABLE_SQL);
        await this.seedDefaults(db);
        return db;
      })();
    }
    return this.dbPromise;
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
            id, title, description, category_id, type, target_duration_sec, date, cycle_id, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            seed.id,
            seed.title,
            seed.description ?? null,
            seed.categoryId,
            seed.type,
            seed.targetDurationSec,
            seed.date ?? null,
            seed.cycleId ?? null,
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
      return Array.from(this.memoryGoals.values());
    }

    const rows: GoalRow[] = await db.select('SELECT * FROM goals ORDER BY created_at ASC');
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

  async findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]> {
    await this.init();
    const allGoals = await this.findAll();
    const todaySessions = await this.sessionRepo.findTodaySessions(date);

    const result: GoalWithProgress[] = [];
    for (const goal of allGoals) {
      if (
        goal.type === 'FIXED_DAILY' ||
        goal.type === 'CYCLE' ||
        (goal.type === 'DAILY' && (!goal.date || goal.date === date))
      ) {
        const progress = calculateGoalProgress(goal, todaySessions);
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
        id, title, description, category_id, type, target_duration_sec, date, cycle_id, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        entity.id,
        entity.title,
        entity.description ?? null,
        entity.categoryId,
        entity.type,
        entity.targetDurationSec,
        entity.date ?? null,
        entity.cycleId ?? null,
        entity.createdAt,
      ]
    );

    return entity;
  }

  async deleteGoal(id: string): Promise<void> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      this.memoryGoals.delete(id);
      return;
    }

    await db.execute('DELETE FROM goals WHERE id = $1', [id]);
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
      createdAt: r.created_at,
      completedAt: r.completed_at ?? undefined,
    };
  }
}
