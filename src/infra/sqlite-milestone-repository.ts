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
import { resolveCompletionStamp } from '../domain/goal-completion';
import { getLocalDateString } from '../domain/date-utils';
import {
  CREATE_MILESTONE_STATUS_CASCADE_TRIGGER_SQL,
  CREATE_MILESTONES_TABLE_SQL,
} from './sqlite-schema';
import type { GoalDatabase } from './sqlite-goal-repository';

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
  completed_local_date?: string | null;
}

export class SqliteMilestoneRepository implements IMilestoneRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryMilestones: Map<string, Milestone> = new Map();
  private isInitialized = false;
  private pendingMutations: Map<string, Promise<void>> = new Map();

  constructor(
    private goalRepo: IGoalRepository,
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
            // Garante que a tabela de metas e suas colunas existam antes de
            // instalar o gatilho da cascata.
            await this.goalRepo.init();
            const db = this.injectedDb!;
            await db.execute(CREATE_MILESTONES_TABLE_SQL);
            await this.migrateSchema(db);
            await db.execute(CREATE_MILESTONE_STATUS_CASCADE_TRIGGER_SQL);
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
          await this.goalRepo.init();
          const Database = (await import('@tauri-apps/plugin-sql')).default;
          const db = await Database.load('sqlite:marrow.db');
          await db.execute(CREATE_MILESTONES_TABLE_SQL);
          await this.migrateSchema(db);
          await db.execute(CREATE_MILESTONE_STATUS_CASCADE_TRIGGER_SQL);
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
    if (!cols.has('completed_local_date')) {
      await db.execute('ALTER TABLE milestones ADD COLUMN completed_local_date TEXT');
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

  private async withMutation<T>(id: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.pendingMutations.get(id) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>(resolve => { release = resolve; });
    const tail = previous.then(() => current);
    this.pendingMutations.set(id, tail);
    await previous;
    try {
      return await operation();
    } finally {
      release();
      void tail.then(() => {
        if (this.pendingMutations.get(id) === tail) this.pendingMutations.delete(id);
      });
    }
  }

  async update(id: string, params: UpdateMilestoneParams): Promise<Milestone> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return this.withMutation(id, async () => {
        const existing = this.memoryMilestones.get(id);
        if (!existing) throw new Error(`Milestone not found: ${id}`);
        const statusChanging = params.status !== undefined && params.status !== (existing.status ?? 'ACTIVE');
        const nextStatus = statusChanging ? params.status! : existing.status;
        const stamp = statusChanging && nextStatus === 'COMPLETED'
          ? resolveCompletionStamp(this.now())
          : undefined;

        const updated: Milestone = {
          ...existing,
          title: params.title !== undefined ? params.title.trim() : existing.title,
          description: params.description !== undefined ? (params.description?.trim() || undefined) : existing.description,
          categoryId: params.categoryId !== undefined ? (params.categoryId || undefined) : existing.categoryId,
          targetDate: params.targetDate !== undefined ? (params.targetDate?.trim() || undefined) : existing.targetDate,
          colorTheme: params.colorTheme !== undefined ? params.colorTheme : existing.colorTheme,
          status: nextStatus,
          completedAt: statusChanging ? stamp?.completedAt : existing.completedAt,
        };

        if (statusChanging) {
          await this.goalRepo.updateStatusByMilestoneId(id, nextStatus, { stamp });
        }
        this.memoryMilestones.set(id, updated);
        return updated;
      });
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Milestone not found: ${id}`);
    const title = params.title !== undefined ? params.title.trim() : existing.title;
    const description = params.description !== undefined ? (params.description?.trim() || null) : (existing.description ?? null);
    const categoryId = params.categoryId !== undefined ? (params.categoryId || null) : (existing.categoryId ?? null);
    const targetDate = params.targetDate !== undefined ? (params.targetDate?.trim() || null) : (existing.targetDate ?? null);
    const colorTheme = params.colorTheme !== undefined ? params.colorTheme : (existing.colorTheme || 'FOREST');
    const status = params.status !== undefined ? params.status : existing.status;
    const statusChanging = params.status !== undefined && params.status !== (existing.status ?? 'ACTIVE');
    const stamp = statusChanging && status === 'COMPLETED' ? resolveCompletionStamp(this.now()) : undefined;

    if (statusChanging) {
      // Uma única instrução aplica os metadados sempre e só troca status/marcas
      // se a linha ainda estiver no estado lido. Um editor concorrente não
      // sobrescreve uma conclusão já publicada e o gatilho dispara uma vez.
      const expectedStatus = existing.status ?? 'ACTIVE';
      await db.execute(
        `UPDATE milestones SET
          title = $1, description = $2, category_id = $3, target_date = $4, color_theme = $5,
          status = CASE WHEN COALESCE(status, 'ACTIVE') = $6 THEN $7 ELSE status END,
          completed_at = CASE WHEN COALESCE(status, 'ACTIVE') = $8 THEN $9 ELSE completed_at END,
          completed_local_date = CASE WHEN COALESCE(status, 'ACTIVE') = $10 THEN $11 ELSE completed_local_date END
        WHERE id = $12`,
        [
          title,
          description,
          categoryId,
          targetDate,
          colorTheme,
          expectedStatus,
          status,
          expectedStatus,
          stamp?.completedAt ?? null,
          expectedStatus,
          stamp?.completedLocalDate ?? null,
          id,
        ]
      );
    } else {
      // Edição de metadados: a coluna status fica fora do UPDATE para que o
      // gatilho da cascata nunca seja disparado por engano.
      await db.execute(
        `UPDATE milestones SET
          title = $1, description = $2, category_id = $3, target_date = $4, color_theme = $5
        WHERE id = $6`,
        [title, description, categoryId, targetDate, colorTheme, id]
      );
    }

    const persisted = await this.findById(id);
    if (!persisted) throw new Error(`Milestone not found after update: ${id}`);
    return persisted;
  }

  async updateStatus(id: string, status: MilestoneStatus): Promise<Milestone> {
    await this.init();
    const db = await this.getDb();
    if (!db) {
      return this.withMutation(id, async () => {
        const existing = this.memoryMilestones.get(id);
        if (!existing) throw new Error(`Milestone not found: ${id}`);
        if ((existing.status ?? 'ACTIVE') === status) return existing;
        const stamp = status === 'COMPLETED' ? resolveCompletionStamp(this.now()) : undefined;
        const updated: Milestone = {
          ...existing,
          status,
          completedAt: stamp?.completedAt,
        };
        await this.goalRepo.updateStatusByMilestoneId(id, status, { stamp });
        this.memoryMilestones.set(id, updated);
        return updated;
      });
    }

    const existing = await this.findById(id);
    if (!existing) throw new Error(`Milestone not found: ${id}`);
    const expectedStatus = existing.status ?? 'ACTIVE';
    if (expectedStatus === status) {
      const persisted = await this.findById(id);
      return persisted ?? existing;
    }
    const stamp = status === 'COMPLETED' ? resolveCompletionStamp(this.now()) : undefined;

    // Só troca o estado se a linha ainda estiver no estado lido. Uma segunda
    // conclusão concorrente não reescreve pai nem filhas, então o gatilho e a
    // leitura de relógio valem uma única vez; o retorno vem da linha publicada.
    await db.execute(
      `UPDATE milestones SET
        status = CASE WHEN COALESCE(status, 'ACTIVE') = $1 THEN $2 ELSE status END,
        completed_at = CASE WHEN COALESCE(status, 'ACTIVE') = $3 THEN $4 ELSE completed_at END,
        completed_local_date = CASE WHEN COALESCE(status, 'ACTIVE') = $5 THEN $6 ELSE completed_local_date END
      WHERE id = $7`,
      [expectedStatus, status, expectedStatus, stamp?.completedAt ?? null, expectedStatus, stamp?.completedLocalDate ?? null, id]
    );

    const persisted = await this.findById(id);
    return persisted ?? existing;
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