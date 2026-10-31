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

export const DEFAULT_GOAL_SEEDS: CreateGoalParams[] = [
  {
    id: 'goal_seed_1',
    title: 'Refatoração Arquitetura DataStore',
    description: 'Schemas validados e testados',
    categoryId: 'cat_dev',
    type: 'FIXED_DAILY',
    targetDurationSec: 5400, // 1h 30m
  },
  {
    id: 'goal_seed_2',
    title: 'Brain Dump & Caderno Analógico',
    description: 'Rotina matinal antes das 10h',
    categoryId: 'cat_journal',
    type: 'FIXED_DAILY',
    targetDurationSec: 3000, // 50m
  },
  {
    id: 'goal_seed_3',
    title: 'Ensaio: O Custo Oculto do Feed',
    description: 'Draft do manifesto impresso',
    categoryId: 'cat_writing',
    type: 'CYCLE',
    targetDurationSec: 5400, // 1h 30m
    cycleId: 'cycle_08',
  },
  {
    id: 'goal_seed_4',
    title: 'Capítulo 4: Cal Newport (Deep Work)',
    description: 'Bloco noturno offline',
    categoryId: 'cat_study',
    type: 'DAILY',
    targetDurationSec: 2700, // 45m
  },
];

export class InMemoryGoalRepository implements IGoalRepository {
  private goals: Map<string, Goal> = new Map();
  private isInitialized = false;

  constructor(private sessionRepo: ISessionRepository) {}

  async init(): Promise<void> {
    if (this.isInitialized) return;

    for (const seed of DEFAULT_GOAL_SEEDS) {
      const entity = createGoalEntity(seed);
      this.goals.set(entity.id, entity);
    }

    this.isInitialized = true;
  }

  async findAll(): Promise<Goal[]> {
    await this.init();
    return Array.from(this.goals.values()).filter(g => g.isActive !== false);
  }

  async findById(id: string): Promise<Goal | null> {
    await this.init();
    return this.goals.get(id) || null;
  }

  async findByMilestoneId(milestoneId: string): Promise<Goal[]> {
    await this.init();
    return Array.from(this.goals.values()).filter(
      g => g.isActive !== false && g.milestoneId === milestoneId
    );
  }

  async updateStatus(id: string, status: GoalStatus, completedAtStr?: string): Promise<Goal> {
    await this.init();
    const existing = this.goals.get(id);
    if (!existing) throw new Error(`Goal not found: ${id}`);
    const completedAt = status === 'COMPLETED' ? (completedAtStr || new Date().toISOString()) : undefined;
    const updated: Goal = {
      ...existing,
      status,
      completedAt,
    };
    this.goals.set(id, updated);
    return updated;
  }

  async updateStatusByMilestoneId(milestoneId: string, status: GoalStatus): Promise<void> {
    await this.init();
    for (const goal of this.goals.values()) {
      if (goal.milestoneId === milestoneId && goal.isActive !== false) {
        goal.status = status;
        if (status === 'COMPLETED') {
          goal.completedAt = new Date().toISOString();
        }
      }
    }
  }

  async findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]> {
    await this.init();
    const todaySessions = await this.sessionRepo.findTodaySessions(date);
    const result: GoalWithProgress[] = [];

    for (const goal of this.goals.values()) {
      if (goal.isActive === false) continue;
      // Metas arquivadas ou abandonadas não aparecem nas metas ativas do dia
      if (goal.status === 'ARCHIVED' || goal.status === 'ABANDONED') continue;

      // Include if:
      // 1. Goal is FIXED_DAILY (always active every day)
      // 2. Goal is DAILY and matching date (or created for today)
      // 3. Goal is CYCLE (active across the cycle)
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
    this.goals.set(entity.id, entity);
    return entity;
  }

  async updateGoal(id: string, params: UpdateGoalParams): Promise<Goal> {
    await this.init();
    const existing = this.goals.get(id);
    if (!existing) {
      throw new Error(`Goal not found: ${id}`);
    }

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
    this.goals.set(id, updated);
    return updated;
  }

  async deactivateGoal(id: string): Promise<void> {
    await this.init();
    const existing = this.goals.get(id);
    if (existing) {
      existing.isActive = false;
      this.goals.set(id, existing);
    }
  }

  async deleteGoal(id: string): Promise<void> {
    await this.deactivateGoal(id);
  }
}
