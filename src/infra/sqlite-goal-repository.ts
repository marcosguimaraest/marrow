import type { IGoalRepository, MilestoneGoalTransition } from '../domain/goal-repository';
import type { ISessionRepository } from '../domain/session-repository';
import {
  type Goal,
  type GoalStatus,
  type GoalWithProgress,
  type CreateGoalParams,
  type UpdateGoalParams,
  createGoalEntity,
  updateGoalEntity,
  isGoalVisibleOnDate,
  calculateGoalProgress,
} from '../domain/goal';
import { DEFAULT_GOAL_SEEDS } from './in-memory-goal-repository';
import { CREATE_GOALS_TABLE_SQL } from './sqlite-schema';
import { deriveLocalDateFromCreatedAt, isValidDateString } from '../domain/date-utils';
import { resolveCompletionStamp } from '../domain/goal-completion';

export interface GoalDatabase {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  select(sql: string, params?: unknown[]): Promise<any[]>;
}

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
  completed_local_date?: string | null;
}

export class SqliteGoalRepository implements IGoalRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryGoals: Map<string, Goal> = new Map();
  private isInitialized = false;

  constructor(
    private sessionRepo: ISessionRepository,
    private now: () => Date = () => new Date(),
    private injectedDb: GoalDatabase | null = null
  ) {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async getDb(): Promise<any> {
    if (this.injectedDb) {
      if (!this.dbPromise) {
        this.dbPromise = (async () => {
          try {
            const db = this.injectedDb!;
            await db.execute(CREATE_GOALS_TABLE_SQL);
            await migrateGoalsSchema(db);
            await repairLegacyDailyGoalDates(db);
            await repairLegacyCompletedGoalDates(db);
            await seedDefaultGoals(db, this.now());
            return db;
          } catch (err) {
            this.dbPromise = null;
            throw err;
          }
        })();
      }
      return this.dbPromise;
    }
    if (!this.isTauri) return null;
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        try {
          const Database = (await import('@tauri-apps/plugin-sql')).default;
          const db = await Database.load('sqlite:marrow.db');
          await db.execute(CREATE_GOALS_TABLE_SQL);
          await migrateGoalsSchema(db);
          await repairLegacyDailyGoalDates(db);
          await repairLegacyCompletedGoalDates(db);
          await seedDefaultGoals(db, this.now());
          return db;
        } catch (err) {
          this.dbPromise = null;
          throw err;
        }
      })();
    }
    return this.dbPromise;
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;
    const db = await this.getDb();
    if (!db) {
      for (const seed of DEFAULT_GOAL_SEEDS) {
        const entity = createGoalEntity(seed, this.now());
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
    const now = this.now();
    const stamp = status === 'COMPLETED' ? resolveCompletionStamp(now, completedAtStr) : null;
    const db = await this.getDb();
    if (!db) {
      const existing = this.memoryGoals.get(id);
      if (!existing) throw new Error(`Goal not found: ${id}`);
      const updated: Goal = {
        ...existing,
        status,
        completedAt: stamp?.completedAt,
        completedLocalDate: stamp?.completedLocalDate,
      };
      this.memoryGoals.set(id, updated);
      return updated;
    }

    if (stamp) {
      await db.execute(
        'UPDATE goals SET status = $1, completed_at = $2, completed_local_date = $3 WHERE id = $4',
        [status, stamp.completedAt, stamp.completedLocalDate, id]
      );
    } else {
      await db.execute(
        'UPDATE goals SET status = $1, completed_at = NULL, completed_local_date = NULL WHERE id = $2',
        [status, id]
      );
    }
    const updated = await this.findById(id);
    if (!updated) throw new Error(`Goal not found after updateStatus: ${id}`);
    return updated;
  }

  async updateStatusByMilestoneId(
    milestoneId: string,
    status: GoalStatus,
    transition: MilestoneGoalTransition = {}
  ): Promise<void> {
    await this.init();
    const stamp = status === 'COMPLETED'
      ? transition.stamp ?? resolveCompletionStamp(this.now())
      : null;
    const db = await this.getDb();
    if (!db) {
      for (const goal of this.memoryGoals.values()) {
        if (goal.milestoneId === milestoneId && goal.isActive !== false) {
          goal.status = status;
          goal.completedAt = stamp?.completedAt;
          goal.completedLocalDate = stamp?.completedLocalDate;
        }
      }
      return;
    }

    if (stamp) {
      await db.execute(
        `UPDATE goals SET status = $1, completed_at = $2, completed_local_date = $3
          WHERE milestone_id = $4 AND COALESCE(is_active, 1) != 0`,
        [status, stamp.completedAt, stamp.completedLocalDate, milestoneId]
      );
    } else {
      await db.execute(
        `UPDATE goals SET status = $1, completed_at = NULL, completed_local_date = NULL
          WHERE milestone_id = $2 AND COALESCE(is_active, 1) != 0`,
        [status, milestoneId]
      );
    }
  }

  async findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]> {
    await this.init();
    const allGoals = await this.findAll();
    const visibleGoals = allGoals.filter(goal =>
      goal.isActive !== false
      // Metas arquivadas ou abandonadas não aparecem nas metas ativas do dia
      && goal.status !== 'ARCHIVED'
      && goal.status !== 'ABANDONED'
      && isGoalVisibleOnDate(goal, date)
    );
    const cycleGoalIds = visibleGoals.filter(goal => goal.type === 'CYCLE').map(goal => goal.id);
    // O histórico em lote usa o índice de sessions.goal_id e só cobre as metas de
    // ciclo visíveis. As sessões de hoje entram uma única vez nessa mesma leitura.
    const [dateSessions, cycleSessions] = await Promise.all([
      this.sessionRepo.findTodaySessions(date),
      cycleGoalIds.length ? this.sessionRepo.findByGoalIds(cycleGoalIds) : Promise.resolve([]),
    ]);

    return visibleGoals.map(goal => ({
      goal,
      progress: calculateGoalProgress(goal, goal.type === 'CYCLE' ? cycleSessions : dateSessions, date),
    }));
  }

  async createGoal(params: CreateGoalParams): Promise<Goal> {
    await this.init();
    const entity = createGoalEntity(params, this.now());
    const db = await this.getDb();
    if (!db) {
      this.memoryGoals.set(entity.id, entity);
      return entity;
    }

    await db.execute(
      `INSERT INTO goals (
        id, title, description, category_id, type, target_duration_sec, date, cycle_id, milestone_id, color_theme, status, is_active, created_at, completed_at, completed_local_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1, $12, $13, $14)`,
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
        entity.completedAt ?? null,
        entity.completedLocalDate ?? null,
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
      const now = this.now();
      const statusChanging = params.status !== undefined && params.status !== (existing.status ?? 'ACTIVE');
      const updated = updateGoalEntity(existing, params, now);
      if (!statusChanging) {
        updated.status = existing.status;
        updated.completedAt = existing.completedAt;
        updated.completedLocalDate = existing.completedLocalDate;
      } else if (params.status === 'COMPLETED') {
        const stamp = resolveCompletionStamp(now);
        updated.completedAt = stamp.completedAt;
        updated.completedLocalDate = stamp.completedLocalDate;
      } else {
        updated.completedAt = undefined;
        updated.completedLocalDate = undefined;
      }
      this.memoryGoals.set(id, updated);
      return updated;
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Goal not found: ${id}`);
    const now = this.now();
    const statusChanging = params.status !== undefined && params.status !== (existing.status ?? 'ACTIVE');
    const updated = updateGoalEntity(existing, params, now);
    let status = existing.status;
    let completedAt = existing.completedAt;
    let completedLocalDate = existing.completedLocalDate;
    if (statusChanging) {
      status = params.status;
      if (status === 'COMPLETED') {
        const stamp = resolveCompletionStamp(now);
        completedAt = stamp.completedAt;
        completedLocalDate = stamp.completedLocalDate;
      } else {
        completedAt = undefined;
        completedLocalDate = undefined;
      }
    }

    if (statusChanging) {
      await db.execute(
        `UPDATE goals SET
          title = $1, description = $2, category_id = $3, type = $4,
          target_duration_sec = $5, date = $6, cycle_id = $7, milestone_id = $8,
          status = $9, color_theme = $10, completed_at = $11, completed_local_date = $12
        WHERE id = $13`,
        [
          updated.title,
          updated.description ?? null,
          updated.categoryId,
          updated.type,
          updated.targetDurationSec,
          updated.date ?? null,
          updated.cycleId ?? null,
          updated.milestoneId ?? null,
          status,
          updated.colorTheme ?? 'FOREST',
          completedAt ?? null,
          completedLocalDate ?? null,
          id,
        ]
      );
    } else {
      // Metadados não podem sobrescrever um status ou marcas alterados
      // concorrentemente; as colunas de conclusão nem entram no UPDATE.
      await db.execute(
        `UPDATE goals SET
          title = $1, description = $2, category_id = $3, type = $4,
          target_duration_sec = $5, date = $6, cycle_id = $7, milestone_id = $8,
          color_theme = $9
        WHERE id = $10`,
        [
          updated.title,
          updated.description ?? null,
          updated.categoryId,
          updated.type,
          updated.targetDurationSec,
          updated.date ?? null,
          updated.cycleId ?? null,
          updated.milestoneId ?? null,
          updated.colorTheme ?? 'FOREST',
          id,
        ]
      );
    }

    const persisted = await this.findById(id);
    if (!persisted) throw new Error(`Goal not found after update: ${id}`);
    return persisted;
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
      completedLocalDate: r.completed_local_date ?? undefined,
    };
  }
}

export async function migrateGoalsSchema(db: GoalDatabase): Promise<void> {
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
  if (!cols.has('completed_local_date')) {
    await db.execute('ALTER TABLE goals ADD COLUMN completed_local_date TEXT');
  }
  await db.execute('CREATE INDEX IF NOT EXISTS idx_goals_milestone_id ON goals (milestone_id)');
  await db.execute('CREATE INDEX IF NOT EXISTS idx_goals_status ON goals (status)');
}

/**
 * Repara uma única vez as datas de metas DAILY legadas ausentes ou malformadas.
 * Usa o instante created_at no fuso local da migração. Sem instante confiável,
 * mantém o registro com date NULL para que ele fique fora da consulta diária.
 * Datas já válidas nunca são reescritas, preservando reparos anteriores.
 * Resultados fora da faixa civil (ano negativo ou com mais de quatro dígitos)
 * também viram NULL antes de qualquer gravação.
 */
export async function repairLegacyDailyGoalDates(db: GoalDatabase): Promise<void> {
  const rows: Array<{ id: string; date: string | null; created_at: string | null }> = await db.select(
    "SELECT id, date, created_at FROM goals WHERE type = 'DAILY'"
  );

  for (const row of rows) {
    if (isValidDateString(row.date)) continue;

    const derived = deriveLocalDateFromCreatedAt(row.created_at);
    const repaired = derived && isValidDateString(derived) ? derived : null;
    if (repaired) {
      if (repaired !== row.date) {
        await db.execute('UPDATE goals SET date = $1 WHERE id = $2', [repaired, row.id]);
      }
    } else if (row.date !== null) {
      await db.execute('UPDATE goals SET date = NULL WHERE id = $1', [row.id]);
    }
  }
}

/**
 * Materializa uma única vez o dia civil local das conclusões legadas a partir
 * do prefixo de data do completed_at gravado. Preserva o instante original e
 * nunca reescreve um dia já materializado.
 */
export async function repairLegacyCompletedGoalDates(db: GoalDatabase): Promise<void> {
  const rows: Array<{ id: string; completed_at: string | null; completed_local_date: string | null }> = await db.select(
    "SELECT id, completed_at, completed_local_date FROM goals WHERE status = 'COMPLETED'"
  );

  for (const row of rows) {
    if (isValidDateString(row.completed_local_date)) continue;

    const prefix = typeof row.completed_at === 'string' ? row.completed_at.trim().slice(0, 10) : '';
    if (isValidDateString(prefix)) {
      await db.execute('UPDATE goals SET completed_local_date = $1 WHERE id = $2', [prefix, row.id]);
    } else if (row.completed_local_date !== null) {
      await db.execute('UPDATE goals SET completed_local_date = NULL WHERE id = $1', [row.id]);
    }
  }
}

export async function seedDefaultGoals(db: GoalDatabase, now: Date = new Date()): Promise<void> {
  for (const seed of DEFAULT_GOAL_SEEDS) {
    const existing = await db.select(
      'SELECT id FROM goals WHERE id = $1 LIMIT 1',
      [seed.id]
    );
    if (!existing || existing.length === 0) {
      const entity = createGoalEntity(seed, now);
      await db.execute(
        `INSERT INTO goals (
          id, title, description, category_id, type, target_duration_sec, date, cycle_id, milestone_id, color_theme, status, is_active, created_at, completed_at, completed_local_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1, $12, $13, $14)`,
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
          entity.colorTheme ?? 'FOREST',
          entity.status ?? 'ACTIVE',
          entity.createdAt,
          entity.completedAt ?? null,
          entity.completedLocalDate ?? null,
        ]
      );
    }
  }
}
