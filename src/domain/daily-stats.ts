import type { Session } from './session';
import { DEFAULT_CATEGORIES, type Category } from './category';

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

export function calculateDailyStats(
  sessions: Session[],
  categoriesOrBudget?: Category[] | number,
  dailyEnergyBudgetSec: number = 21600
): DailyStats {
  let categories: Category[] | undefined;
  let budget = dailyEnergyBudgetSec;

  if (typeof categoriesOrBudget === 'number') {
    budget = categoriesOrBudget;
    categories = undefined;
  } else if (Array.isArray(categoriesOrBudget)) {
    categories = categoriesOrBudget;
  }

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

    const catId = session.categoryId ? session.categoryId : 'uncategorized';
    categoryMap.set(catId, (categoryMap.get(catId) || 0) + session.actualFocusSec);
  }

  type CategoryDescriptor = { id: string; name: string; icon: string };
  const descriptorsMap: Map<string, CategoryDescriptor> = new Map();

  if (categories && Array.isArray(categories)) {
    for (const cat of categories) {
      descriptorsMap.set(cat.id, {
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
      });
    }
  } else {
    for (const def of DEFAULT_CATEGORIES) {
      descriptorsMap.set(def.id, {
        id: def.id,
        name: def.name,
        icon: def.icon,
      });
    }
  }

  // Include any category that has focus time recorded today even if not in the base list
  for (const [catId, focusSec] of categoryMap.entries()) {
    if (focusSec > 0 && !descriptorsMap.has(catId)) {
      if (catId === 'uncategorized') {
        descriptorsMap.set(catId, {
          id: 'uncategorized',
          name: 'SEM CATEGORIA',
          icon: 'help_outline',
        });
      } else {
        descriptorsMap.set(catId, {
          id: catId,
          name: 'OUTROS',
          icon: 'folder_open',
        });
      }
    }
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(descriptorsMap.values()).map(desc => {
    const focusSec = categoryMap.get(desc.id) || 0;
    return {
      categoryId: desc.id,
      categoryName: desc.name,
      icon: desc.icon,
      focusSec,
      formattedTime: formatDurationHoursMinutes(focusSec),
    };
  });

  const remainingEnergySec = Math.max(0, budget - totalFocusSec);
  const dailyTargetPercentage = Math.min(100, Math.round((totalFocusSec / Math.max(1, budget)) * 100));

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
