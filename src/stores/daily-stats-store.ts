import { writable } from 'svelte/store';
import type { Session } from '../domain/session';
import type { ISessionRepository } from '../domain/session-repository';
import type { ICategoryRepository } from '../domain/category-repository';
import type { Category } from '../domain/category';
import { calculateDailyStats, type DailyStats } from '../domain/daily-stats';
import { getLocalDateString } from '../domain/date-utils';

export interface DailyStatsState {
  todaySessions: Session[];
  stats: DailyStats;
  loading: boolean;
}

export function createDailyStatsStore(
  repository: ISessionRepository,
  categoryRepositoryOrDate?: ICategoryRepository | (() => string),
  customGetDate?: () => string
) {
  let categoryRepository: ICategoryRepository | undefined;
  let getCurrentDate: () => string;

  if (typeof categoryRepositoryOrDate === 'function') {
    categoryRepository = undefined;
    getCurrentDate = categoryRepositoryOrDate;
  } else {
    categoryRepository = categoryRepositoryOrDate;
    getCurrentDate = customGetDate || (() => getLocalDateString());
  }

  const initialState: DailyStatsState = {
    todaySessions: [],
    stats: calculateDailyStats([]),
    loading: false,
  };

  const { subscribe, set, update } = writable<DailyStatsState>(initialState);

  const refresh = async () => {
    update((s) => ({ ...s, loading: true }));
    const today = getCurrentDate();
    const sessions = await repository.findTodaySessions(today);

    let categories: Category[] | undefined;
    if (categoryRepository) {
      const activeCategories = await categoryRepository.findAll();
      const knownIds = new Set(activeCategories.map(c => c.id));
      const additionalCategories: Category[] = [];

      for (const session of sessions) {
        if (session.categoryId && !knownIds.has(session.categoryId)) {
          knownIds.add(session.categoryId);
          const cat = await categoryRepository.findById(session.categoryId);
          if (cat) {
            additionalCategories.push(cat);
          }
        }
      }
      categories = [...activeCategories, ...additionalCategories];
    }

    const stats = calculateDailyStats(sessions, categories);
    set({
      todaySessions: sessions,
      stats,
      loading: false,
    });
  };

  return {
    subscribe,
    refresh,
  };
}
