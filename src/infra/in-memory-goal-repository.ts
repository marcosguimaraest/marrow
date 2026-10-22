import type { IGoalRepository } from '../domain/goal-repository';
import type { ISessionRepository } from '../domain/session-repository';
import {
  type Goal,
  type GoalWithProgress,
  type CreateGoalParams,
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
    return Array.from(this.goals.values());
  }

  async findById(id: string): Promise<Goal | null> {
    await this.init();
    return this.goals.get(id) || null;
  }

  async findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]> {
    await this.init();
    const todaySessions = await this.sessionRepo.findTodaySessions(date);
    const result: GoalWithProgress[] = [];

    for (const goal of this.goals.values()) {
      // Include if:
      // 1. Goal is FIXED_DAILY (always active every day)
      // 2. Goal is DAILY and matching date (or created for today)
      // 3. Goal is CYCLE (active across the cycle)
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
    this.goals.set(entity.id, entity);
    return entity;
  }

  async deleteGoal(id: string): Promise<void> {
    await this.init();
    this.goals.delete(id);
  }
}
