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

export class InMemoryMilestoneRepository implements IMilestoneRepository {
  private milestones: Map<string, Milestone> = new Map();
  private isInitialized = false;
  private pendingMutations: Map<string, Promise<void>> = new Map();

  constructor(
    private goalRepo: IGoalRepository,
    private sessionRepo: ISessionRepository,
    private now: () => Date = () => new Date()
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
    return this.withMutation(id, async () => {
      const existing = this.milestones.get(id);
      if (!existing) {
        throw new Error(`Milestone not found: ${id}`);
      }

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
        // A cascata síncrona conclui antes de o marco mudar; uma falha deixa o
        // estado anterior intacto para a próxima tentativa.
        await this.goalRepo.updateStatusByMilestoneId(id, nextStatus, { stamp });
      }
      this.milestones.set(id, updated);

      return updated;
    });
  }

  async updateStatus(id: string, status: MilestoneStatus): Promise<Milestone> {
    await this.init();
    return this.withMutation(id, async () => {
      const existing = this.milestones.get(id);
      if (!existing) {
        throw new Error(`Milestone not found: ${id}`);
      }
      if ((existing.status ?? 'ACTIVE') === status) return existing;

      const stamp = status === 'COMPLETED' ? resolveCompletionStamp(this.now()) : undefined;
      const updated: Milestone = {
        ...existing,
        status,
        completedAt: stamp?.completedAt,
      };

      await this.goalRepo.updateStatusByMilestoneId(id, status, { stamp });
      this.milestones.set(id, updated);

      return updated;
    });
  }

  async deactivate(id: string): Promise<void> {
    await this.init();
    return this.withMutation(id, async () => {
      const existing = this.milestones.get(id);
      if (existing) {
        existing.isActive = false;
        this.milestones.set(id, existing);
      }
    });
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