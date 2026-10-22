import type { Session } from './session';

export type GoalType = 'FIXED_DAILY' | 'DAILY' | 'CYCLE';
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ABANDONED';

export interface Goal {
  id: string;
  title: string;
  description?: string;
  categoryId: string;
  type: GoalType;
  targetDurationSec: number;
  date?: string; // YYYY-MM-DD (para DAILY)
  cycleId?: string; // (para CYCLE)
  milestoneId?: string; // Vínculo com Milestone (opcional)
  status?: GoalStatus; // Ciclo de vida (ACTIVE, COMPLETED, ARCHIVED, ABANDONED)
  isActive?: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface GoalProgress {
  goalId: string;
  accumulatedSec: number;
  targetDurationSec: number;
  percentage: number;
  isCompleted: boolean;
  statusText: 'NÃO INICIADA' | 'EM ANDAMENTO' | '100% CONCLUÍDA';
  formattedAccumulated: string;
  formattedTarget: string;
  formattedProgress: string;
}

export interface GoalWithProgress {
  goal: Goal;
  progress: GoalProgress;
}

export interface CreateGoalParams {
  id?: string;
  title: string;
  description?: string;
  categoryId: string;
  type: GoalType;
  targetDurationSec: number;
  date?: string;
  cycleId?: string;
  milestoneId?: string;
  status?: GoalStatus;
}

export interface UpdateGoalParams {
  title?: string;
  description?: string;
  categoryId?: string;
  type?: GoalType;
  targetDurationSec?: number;
  date?: string;
  cycleId?: string;
  milestoneId?: string;
  status?: GoalStatus;
}

export function formatDurationHuman(sec: number): string {
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}m`;
}

export function calculateGoalProgress(goal: Goal, sessions: Session[]): GoalProgress {
  let accumulatedSec = 0;
  for (const session of sessions) {
    if (session.goalId === goal.id) {
      accumulatedSec += session.actualFocusSec;
    }
  }

  const rawPercentage = (accumulatedSec / Math.max(1, goal.targetDurationSec)) * 100;
  const isCompleted = accumulatedSec >= goal.targetDurationSec || goal.status === 'COMPLETED';
  const percentage = isCompleted ? 100 : Math.min(100, Math.round(rawPercentage));

  let statusText: 'NÃO INICIADA' | 'EM ANDAMENTO' | '100% CONCLUÍDA' = 'NÃO INICIADA';
  if (isCompleted) {
    statusText = '100% CONCLUÍDA';
  } else if (accumulatedSec > 0) {
    statusText = 'EM ANDAMENTO';
  }

  const formattedAccumulated = formatDurationHuman(accumulatedSec);
  const formattedTarget = formatDurationHuman(goal.targetDurationSec);

  return {
    goalId: goal.id,
    accumulatedSec,
    targetDurationSec: goal.targetDurationSec,
    percentage,
    isCompleted,
    statusText,
    formattedAccumulated,
    formattedTarget,
    formattedProgress: `${formattedAccumulated} / ${formattedTarget}`,
  };
}

export function createGoalEntity(params: CreateGoalParams): Goal {
  return {
    id: params.id || `goal_${crypto.randomUUID()}`,
    title: params.title.trim(),
    description: params.description?.trim(),
    categoryId: params.categoryId,
    type: params.type,
    targetDurationSec: params.targetDurationSec,
    date: params.date,
    cycleId: params.cycleId,
    milestoneId: params.milestoneId,
    status: params.status || 'ACTIVE',
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}
