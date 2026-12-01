import type { IGoalRepository, MilestoneGoalTransition } from '../domain/goal-repository';
import type { ISessionRepository } from '../domain/session-repository';
import { resolveCompletionStamp } from '../domain/goal-completion';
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

  constructor(
    private sessionRepo: ISessionRepository,
    private now: () => Date = () => new Date()
  ) {}

  async init(): Promise<void> {
    if (this.isInitialized) return;

    for (const seed of DEFAULT_GOAL_SEEDS) {
      const entity = createGoalEntity(seed, this.now());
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
    const now = this.now();
    const stamp = status === 'COMPLETED' ? resolveCompletionStamp(now, completedAtStr) : null;
    const updated: Goal = {
      ...existing,
      status,
      completedAt: stamp?.completedAt,
      completedLocalDate: stamp?.completedLocalDate,
    };
    this.goals.set(id, updated);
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
      : undefined;
    for (const goal of this.goals.values()) {
      if (goal.milestoneId === milestoneId && goal.isActive !== false) {
        goal.status = status;
        goal.completedAt = stamp?.completedAt;
        goal.completedLocalDate = stamp?.completedLocalDate;
      }
    }
  }

  async findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]> {
    await this.init();
    const visibleGoals = Array.from(this.goals.values()).filter(goal =>
      goal.isActive !== false
      // Metas arquivadas ou abandonadas não aparecem nas metas ativas do dia
      && goal.status !== 'ARCHIVED'
      && goal.status !== 'ABANDONED'
      // Include if:
      // 1. Goal is FIXED_DAILY (always active every day)
      // 2. Goal is DAILY and matching date (or created for today)
      // 3. Goal is CYCLE (active across the cycle)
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
    this.goals.set(entity.id, entity);
    return entity;
  }

  async updateGoal(id: string, params: UpdateGoalParams): Promise<Goal> {
    await this.init();
    const existing = this.goals.get(id);
    if (!existing) {
      throw new Error(`Goal not found: ${id}`);
    }

    const now = this.now();
    const statusChanging = params.status !== undefined && params.status !== (existing.status ?? 'ACTIVE');
    const updated = updateGoalEntity(existing, params, now);
    if (!statusChanging) {
      // Uma edição de metadados nunca reescreve status nem marcas retidas,
      // inclusive quando o editor reenvia o status atual sem alterá-lo.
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
