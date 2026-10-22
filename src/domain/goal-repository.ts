import type { Goal, GoalWithProgress, CreateGoalParams } from './goal';

export interface IGoalRepository {
  init(): Promise<void>;
  findAll(): Promise<Goal[]>;
  findById(id: string): Promise<Goal | null>;
  findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]>;
  createGoal(params: CreateGoalParams): Promise<Goal>;
  deleteGoal(id: string): Promise<void>;
}
