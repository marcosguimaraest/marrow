import type { Session } from './session';

export type GoalType = 'FIXED_DAILY' | 'DAILY' | 'CYCLE';
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ABANDONED';
export type GoalColorTheme = 'FOREST' | 'AMBER' | 'TERRACOTTA' | 'INK';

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
  colorTheme?: GoalColorTheme;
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
  statusText: 'NÃO INICIADA' | 'EM ANDAMENTO' | 'CONCLUÍDA';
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
  milestoneId?: string | null;
  colorTheme?: GoalColorTheme;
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
  milestoneId?: string | null;
  colorTheme?: GoalColorTheme;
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

export function calculateGoalRemainingSec(targetDurationSec: number, accumulatedSec: number): number {
  return Math.max(0, targetDurationSec - accumulatedSec);
}

export function calculateGoalRemainingMin(targetDurationSec: number, accumulatedSec: number): number {
  const remSec = calculateGoalRemainingSec(targetDurationSec, accumulatedSec);
  return Math.ceil(remSec / 60);
}

export function calculateGoalProgress(
  goal: Goal,
  sessions: Session[],
  targetDate?: string
): GoalProgress {
  let accumulatedSec = 0;
  let targetDateFocusSec = 0;

  for (const session of sessions) {
    if (session.goalId === goal.id) {
      accumulatedSec += session.actualFocusSec;
      if (targetDate && session.date === targetDate) {
        targetDateFocusSec += session.actualFocusSec;
      }
    }
  }

  const focusForEvaluation = (goal.type === 'FIXED_DAILY' && targetDate)
    ? targetDateFocusSec
    : accumulatedSec;

  const rawPercentage = (focusForEvaluation / Math.max(1, goal.targetDurationSec)) * 100;

  let isExplicitlyCompleted = false;
  if (goal.status === 'COMPLETED') {
    if (goal.type === 'FIXED_DAILY') {
      isExplicitlyCompleted = targetDate ? Boolean(goal.completedAt?.startsWith(targetDate)) : true;
    } else {
      isExplicitlyCompleted = true;
    }
  }

  const isCompleted = isExplicitlyCompleted || focusForEvaluation >= goal.targetDurationSec;
  const percentage = isCompleted ? 100 : Math.min(100, Math.round(rawPercentage));

  let statusText: 'NÃO INICIADA' | 'EM ANDAMENTO' | 'CONCLUÍDA' = 'NÃO INICIADA';
  if (isCompleted) {
    statusText = 'CONCLUÍDA';
  } else if (focusForEvaluation > 0) {
    statusText = 'EM ANDAMENTO';
  }

  const formattedAccumulated = formatDurationHuman(accumulatedSec);
  const formattedTarget = formatDurationHuman(goal.targetDurationSec);

  let formattedProgress: string;
  if (isCompleted) {
    formattedProgress = (goal.type === 'FIXED_DAILY' && targetDate)
      ? formatDurationHuman(targetDateFocusSec)
      : formattedAccumulated;
  } else if (focusForEvaluation > 0) {
    const evalFormatted = formatDurationHuman(focusForEvaluation);
    formattedProgress = `${evalFormatted} / ${formattedTarget}`;
  } else {
    formattedProgress = formattedTarget;
  }

  return {
    goalId: goal.id,
    accumulatedSec,
    targetDurationSec: goal.targetDurationSec,
    percentage,
    isCompleted,
    statusText,
    formattedAccumulated,
    formattedTarget,
    formattedProgress,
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
    milestoneId: params.milestoneId || undefined,
    colorTheme: params.colorTheme || 'FOREST',
    status: params.status || 'ACTIVE',
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}
