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
import { getLocalDateString } from '../domain/date-utils';

export class InMemoryMilestoneRepository implements IMilestoneRepository {
  private milestones: Map<string, Milestone> = new Map();
  private isInitialized = false;

  constructor(
    private goalRepo: IGoalRepository,
    private sessionRepo: ISessionRepository
  ) {}

  async init(): Promise<void> {
    if (this.isInitialized) return;
    this.isInitialized = true;
  }

  async findAll(): Promise<Milestone[]> {
    await this.init();
    return Array.from(this.milestones.values()).filter(m => m.isActive !== false);
  }

  async findById(id: string): Promise<Milestone | null> {
    await this.init();
    return this.milestones.get(id) || null;
  }

  async create(params: CreateMilestoneParams): Promise<Milestone> {
    await this.init();
    const entity = createMilestoneEntity(params);
    this.milestones.set(entity.id, entity);
    return entity;
  }

  async update(id: string, params: UpdateMilestoneParams): Promise<Milestone> {
    await this.init();
    const existing = this.milestones.get(id);
    if (!existing) {
      throw new Error(`Milestone not found: ${id}`);
    }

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

    this.milestones.set(id, updated);

    if (params.status !== undefined && params.status !== existing.status) {
      try {
        await this.goalRepo.updateStatusByMilestoneId(id, params.status);
      } catch (error) {
        // A falha na cascata não deve deixar o marco à frente das metas filhas.
        this.milestones.set(id, existing);
        throw error;
      }
    }

    return updated;
  }

  async updateStatus(id: string, status: MilestoneStatus): Promise<Milestone> {
    await this.init();
    const existing = this.milestones.get(id);
    if (!existing) {
      throw new Error(`Milestone not found: ${id}`);
    }

    const updated: Milestone = {
      ...existing,
      status,
      completedAt: status === 'COMPLETED' ? new Date().toISOString() : undefined,
    };
    this.milestones.set(id, updated);

    // Cascata explícita para todas as metas vinculadas
    try {
      await this.goalRepo.updateStatusByMilestoneId(id, status);
    } catch (error) {
      this.milestones.set(id, existing);
      throw error;
    }

    return updated;
  }

  async deactivate(id: string): Promise<void> {
    await this.init();
    const existing = this.milestones.get(id);
    if (existing) {
      existing.isActive = false;
      this.milestones.set(id, existing);
    }
  }

  async findMilestonesWithProgress(date: string = getLocalDateString()): Promise<MilestoneWithProgress[]> {
    await this.init();
    const allSessions = await this.sessionRepo.findAll();
    const result: MilestoneWithProgress[] = [];

    for (const milestone of this.milestones.values()) {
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
}