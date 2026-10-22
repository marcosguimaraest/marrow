import { writable } from 'svelte/store';
import type { Session } from '../domain/session';
import type { ISessionRepository } from '../domain/session-repository';
import { calculateDailyStats, type DailyStats } from '../domain/daily-stats';
import { getLocalDateString } from '../domain/date-utils';

export interface DailyStatsState {
  todaySessions: Session[];
  stats: DailyStats;
  loading: boolean;
}

export function createDailyStatsStore(
  repository: ISessionRepository,
  getCurrentDate: () => string = () => getLocalDateString()
) {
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
    const stats = calculateDailyStats(sessions);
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
