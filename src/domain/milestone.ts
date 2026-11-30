import type { GoalWithProgress } from './goal';
import { formatDurationHuman } from './goal';

export type MilestoneStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ABANDONED';
export type MilestoneColorTheme = 'FOREST' | 'AMBER' | 'TERRACOTTA' | 'INK';

export interface Milestone {
  id: string;
  title: string;
  description?: string;
  categoryId?: string;
  targetDate?: string; // YYYY-MM-DD
  colorTheme?: MilestoneColorTheme;
  status: MilestoneStatus;
  isActive: boolean; // soft delete flag
  createdAt: string;
  completedAt?: string;
}

export interface MilestoneProgress {
  milestoneId: string;
  accumulatedSec: number;
  formattedAccumulated: string;
  totalGoalsCount: number;
  completedGoalsCount: number;
  percentage: number;
  status: MilestoneStatus;
}

export interface MilestoneWithProgress {
  milestone: Milestone;
  progress: MilestoneProgress;
  linkedGoals: GoalWithProgress[];
}

export interface CreateMilestoneParams {
  id?: string;
  title: string;
  description?: string;
  categoryId?: string;
  targetDate?: string;
  colorTheme?: MilestoneColorTheme;
}

export interface UpdateMilestoneParams {
  title?: string;
  description?: string | null;
  categoryId?: string | null;
  targetDate?: string | null;
  colorTheme?: MilestoneColorTheme;
  status?: MilestoneStatus;
}

export function createMilestoneEntity(params: CreateMilestoneParams): Milestone {
  return {
    id: params.id || `ms_${crypto.randomUUID()}`,
    title: params.title.trim(),
    description: params.description?.trim(),
    categoryId: params.categoryId,
    targetDate: params.targetDate,
    colorTheme: params.colorTheme || 'FOREST',
    status: 'ACTIVE',
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

export function calculateMilestoneProgress(
  milestone: Milestone,
  linkedGoalsWithProgress: GoalWithProgress[]
): MilestoneProgress {
  let accumulatedSec = 0;
  let completedGoalsCount = 0;

  for (const item of linkedGoalsWithProgress) {
    accumulatedSec += item.progress.accumulatedSec;
    // A conclusão manual de uma recorrência vale para o dia em que foi feita.
    // O contador do marco segue o progresso avaliado para a data consultada.
    if (item.progress.isCompleted) {
      completedGoalsCount++;
    }
  }

  const totalGoalsCount = linkedGoalsWithProgress.length;
  let percentage = 0;
  if (milestone.status === 'COMPLETED') {
    percentage = 100;
  } else if (totalGoalsCount > 0) {
    percentage = Math.min(100, Math.round((completedGoalsCount / totalGoalsCount) * 100));
  }

  const formattedAccumulated = formatDurationHuman(accumulatedSec);

  return {
    milestoneId: milestone.id,
    accumulatedSec,
    formattedAccumulated,
    totalGoalsCount,
    completedGoalsCount,
    percentage,
    status: milestone.status,
  };
}