import type { Session } from './session';
import { DEFAULT_CATEGORIES } from './category';

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  icon: string;
  focusSec: number;
  formattedTime: string;
}

export interface DailyStats {
  totalFocusSec: number;
  completedBlocksCount: number;
  interruptedBlocksCount: number;
  totalBlocksCount: number;
  formattedFocusTime: string;
  categoryBreakdown: CategoryBreakdownItem[];
  remainingEnergySec: number;
  formattedRemainingEnergy: string;
  dailyTargetPercentage: number;
}

export function formatDurationHoursMinutes(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
}

export function formatDurationMinutesSeconds(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function calculateDailyStats(sessions: Session[], dailyEnergyBudgetSec: number = 21600): DailyStats {
  let totalFocusSec = 0;
  let completedBlocksCount = 0;
  let interruptedBlocksCount = 0;
  const categoryMap: Map<string, number> = new Map();

  for (const session of sessions) {
    totalFocusSec += session.actualFocusSec;
    if (session.status === 'COMPLETED') {
      completedBlocksCount += 1;
    } else if (session.status === 'INTERRUPTED') {
      interruptedBlocksCount += 1;
    }

    const catId = session.categoryId || 'cat_dev';
    categoryMap.set(catId, (categoryMap.get(catId) || 0) + session.actualFocusSec);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = DEFAULT_CATEGORIES.map(def => {
    const focusSec = categoryMap.get(def.id) || 0;
    return {
      categoryId: def.id,
      categoryName: def.name,
      icon: def.icon,
      focusSec,
      formattedTime: formatDurationHoursMinutes(focusSec),
    };
  });

  const remainingEnergySec = Math.max(0, dailyEnergyBudgetSec - totalFocusSec);
  const dailyTargetPercentage = Math.min(100, Math.round((totalFocusSec / Math.max(1, dailyEnergyBudgetSec)) * 100));

  return {
    totalFocusSec,
    completedBlocksCount,
    interruptedBlocksCount,
    totalBlocksCount: sessions.length,
    formattedFocusTime: formatDurationHoursMinutes(totalFocusSec),
    categoryBreakdown,
    remainingEnergySec,
    formattedRemainingEnergy: formatDurationHoursMinutes(remainingEnergySec),
    dailyTargetPercentage,
  };
}
