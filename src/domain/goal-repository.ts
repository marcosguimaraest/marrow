import type { Goal, GoalStatus, GoalWithProgress, CreateGoalParams, UpdateGoalParams } from './goal';
import type { CompletionStamp } from './goal-completion';

/**
 * Transição de status de metas filhas disparada por um marco.
 *
 * `stamp` reutiliza a mesma leitura de relógio do marco para o instante e o
 * dia local das filhas. A transição explícita atinge todas as metas vinculadas
 * ativas, conforme o ADR 0007; edições de metadados não chamam esta operação.
 */
export interface MilestoneGoalTransition {
  stamp?: CompletionStamp;
}

export interface IGoalRepository {
  init(): Promise<void>;
  findAll(): Promise<Goal[]>;
  findById(id: string): Promise<Goal | null>;
  findByMilestoneId(milestoneId: string): Promise<Goal[]>;
  updateStatus(id: string, status: GoalStatus, completedAt?: string): Promise<Goal>;
  updateStatusByMilestoneId(
    milestoneId: string,
    status: GoalStatus,
    transition?: MilestoneGoalTransition
  ): Promise<void>;
  findGoalsWithProgressForDate(date: string): Promise<GoalWithProgress[]>;
  createGoal(params: CreateGoalParams): Promise<Goal>;
  updateGoal(id: string, params: UpdateGoalParams): Promise<Goal>;
  deactivateGoal(id: string): Promise<void>;
  deleteGoal(id: string): Promise<void>;
}