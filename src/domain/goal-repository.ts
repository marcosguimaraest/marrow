import type { Goal, GoalStatus, GoalWithProgress, CreateGoalParams, UpdateGoalParams } from './goal';

export interface IGoalRepository {
  init(): Promise<void>;
  findAll(): Promise<Goal[]>;
  findById(id: string): Promise<Goal | null>;
  findByMilestoneId(milestoneId: string): Promise<Goal[]>;
  updateStatus(id: string, status: GoalStatus, completedAt?: string): Promise<Goal>;
  updateStatusByMilestoneId(milestoneId: string, status: GoalStatus): Promise<void>;
  findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]>;
  createGoal(params: CreateGoalParams): Promise<Goal>;
  updateGoal(id: string, params: UpdateGoalParams): Promise<Goal>;
  deactivateGoal(id: string): Promise<void>;
  deleteGoal(id: string): Promise<void>;
}
