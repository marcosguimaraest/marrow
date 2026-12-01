import type { Session } from './session';
import { getLocalDateString, isValidDateString } from './date-utils';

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
  completedLocalDate?: string; // YYYY-MM-DD no fuso local da conclusão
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
  date?: string | null;
  cycleId?: string | null;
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
  let evaluationDateFocusSec = 0;

  const evaluationDate = goal.type === 'FIXED_DAILY'
    ? targetDate
    : goal.type === 'DAILY' && isValidDateString(goal.date)
      ? goal.date
      : undefined;

  for (const session of sessions) {
    if (session.goalId === goal.id) {
      accumulatedSec += session.actualFocusSec;
      if (evaluationDate && session.date === evaluationDate) {
        evaluationDateFocusSec += session.actualFocusSec;
      }
    }
  }

  const focusForEvaluation = evaluationDate ? evaluationDateFocusSec : accumulatedSec;

  const rawPercentage = (focusForEvaluation / Math.max(1, goal.targetDurationSec)) * 100;

  let isExplicitlyCompleted = false;
  if (goal.status === 'COMPLETED') {
    if (goal.type === 'FIXED_DAILY') {
      isExplicitlyCompleted = targetDate
        ? goal.completedLocalDate === targetDate
          || (!goal.completedLocalDate && legacyCompletedDate(goal.completedAt) === targetDate)
        : true;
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
      ? formatDurationHuman(evaluationDateFocusSec)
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

export function createGoalEntity(params: CreateGoalParams, now: Date = new Date()): Goal {
  let date: string | undefined;
  let cycleId: string | undefined;

  if (params.type === 'DAILY') {
    date = params.date === undefined ? getLocalDateString(now) : assertValidDailyDate(params.date);
  } else if (params.type === 'CYCLE') {
    cycleId = normalizeCycleId(params.cycleId);
  }

  const status = params.status || 'ACTIVE';
  const completed = status === 'COMPLETED';

  return {
    id: params.id || `goal_${crypto.randomUUID()}`,
    title: params.title.trim(),
    description: params.description?.trim(),
    categoryId: params.categoryId,
    type: params.type,
    targetDurationSec: params.targetDurationSec,
    date,
    cycleId,
    milestoneId: params.milestoneId || undefined,
    colorTheme: params.colorTheme || 'FOREST',
    status,
    isActive: true,
    createdAt: now.toISOString(),
    completedAt: completed ? now.toISOString() : undefined,
    completedLocalDate: completed ? getLocalDateString(now) : undefined,
  };
}

export function updateGoalEntity(
  existing: Goal,
  params: UpdateGoalParams,
  now: Date = new Date()
): Goal {
  const type = params.type !== undefined ? params.type : existing.type;
  const typeChanged = type !== existing.type;

  let date: string | undefined;
  if (type === 'DAILY') {
    if (params.date !== undefined) {
      // `date: null` não apaga a data de uma meta que exige data: falha antes
      // da gravação, em vez de zerar e ser redatada ao dia de criação depois.
      date = assertValidDailyDate(params.date);
    } else if (!typeChanged && existing.type === 'DAILY') {
      date = existing.date;
    } else {
      date = getLocalDateString(now);
    }
  }

  let cycleId: string | undefined;
  if (type === 'CYCLE') {
    if (params.cycleId !== undefined) {
      cycleId = normalizeCycleId(params.cycleId);
    } else if (!typeChanged && existing.type === 'CYCLE') {
      cycleId = existing.cycleId;
    }
  }

  const status = params.status !== undefined ? params.status : existing.status ?? 'ACTIVE';
  const justCompleted = status === 'COMPLETED' && existing.status !== 'COMPLETED';
  const completedAt = status === 'COMPLETED' ? (justCompleted ? now.toISOString() : existing.completedAt) : undefined;
  const completedLocalDate = status === 'COMPLETED'
    ? (justCompleted ? getLocalDateString(now) : existing.completedLocalDate)
    : undefined;

  return {
    ...existing,
    title: params.title !== undefined ? params.title.trim() : existing.title,
    description: params.description !== undefined ? params.description?.trim() : existing.description,
    categoryId: params.categoryId !== undefined ? params.categoryId : existing.categoryId,
    type,
    targetDurationSec: params.targetDurationSec !== undefined ? params.targetDurationSec : existing.targetDurationSec,
    date,
    cycleId,
    milestoneId: params.milestoneId !== undefined ? (params.milestoneId || undefined) : existing.milestoneId,
    colorTheme: params.colorTheme !== undefined ? params.colorTheme : existing.colorTheme,
    status,
    completedAt,
    completedLocalDate,
  };
}

export function isGoalVisibleOnDate(goal: Goal, date: string): boolean {
  if (goal.type === 'FIXED_DAILY' || goal.type === 'CYCLE') return true;
  return goal.type === 'DAILY' && isValidDateString(goal.date) && goal.date === date;
}

function legacyCompletedDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const prefix = value.slice(0, 10);
  return isValidDateString(prefix) ? prefix : undefined;
}

function assertValidDailyDate(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error(`Data diária inválida: ${String(value)}`);
  }
  const trimmed = value.trim();
  if (!isValidDateString(trimmed)) {
    throw new Error(`Data diária inválida: ${value}`);
  }
  return trimmed;
}

function normalizeCycleId(value: string | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  // O `cycleId` é um identificador opaco fornecido pelo chamador: só um valor
  // composto exclusivamente por espaços significa "sem vínculo". Qualquer
  // identificador não vazio é preservado byte-for-byte, inclusive os espaços
  // nas pontas.
  return value.trim() ? value : undefined;
}
