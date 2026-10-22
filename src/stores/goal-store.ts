import { writable, type Readable } from 'svelte/store';
import type { IGoalRepository } from '../domain/goal-repository';
import type { GoalWithProgress, CreateGoalParams, UpdateGoalParams, GoalType } from '../domain/goal';
import { getLocalDateString } from '../domain/date-utils';

export type GoalFilter = 'ALL' | 'FIXED' | 'DAILY' | 'CYCLE';

export interface GoalStoreState {
  goalsWithProgress: GoalWithProgress[];
  activeFilter: GoalFilter;
  selectedGoalId: string | null;
  loading: boolean;
}

export interface GoalStore extends Readable<GoalStoreState> {
  refresh(): Promise<void>;
  setFilter(filter: GoalFilter): void;
  selectGoal(goalId: string | null): void;
  createGoal(params: CreateGoalParams): Promise<void>;
  updateGoal(id: string, params: UpdateGoalParams): Promise<void>;
  deactivateGoal(id: string): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  getFilteredGoals(): GoalWithProgress[];
}

export function createGoalStore(
  repository: IGoalRepository,
  getCurrentDate: () => string = () => getLocalDateString()
): GoalStore {
  const initialState: GoalStoreState = {
    goalsWithProgress: [],
    activeFilter: 'ALL',
    selectedGoalId: null,
    loading: false,
  };

  const { subscribe, set, update } = writable<GoalStoreState>(initialState);
  let currentState = initialState;
  subscribe(s => {
    currentState = s;
  });

  async function refresh(): Promise<void> {
    update(s => ({ ...s, loading: true }));
    const today = getCurrentDate();
    const goalsWithProgress = await repository.findGoalsWithProgressForDate(today);
    update(s => ({
      ...s,
      goalsWithProgress,
      loading: false,
    }));
  }

  function setFilter(filter: GoalFilter): void {
    update(s => ({ ...s, activeFilter: filter }));
  }

  function selectGoal(goalId: string | null): void {
    update(s => ({ ...s, selectedGoalId: goalId }));
  }

  async function createGoal(params: CreateGoalParams): Promise<void> {
    await repository.createGoal(params);
    await refresh();
  }

  async function updateGoal(id: string, params: UpdateGoalParams): Promise<void> {
    await repository.updateGoal(id, params);
    await refresh();
  }

  async function deactivateGoal(id: string): Promise<void> {
    await repository.deactivateGoal(id);
    if (currentState.selectedGoalId === id) {
      update(s => ({ ...s, selectedGoalId: null }));
    }
    await refresh();
  }

  async function deleteGoal(id: string): Promise<void> {
    await deactivateGoal(id);
  }

  function getFilteredGoals(): GoalWithProgress[] {
    const { goalsWithProgress, activeFilter } = currentState;
    switch (activeFilter) {
      case 'FIXED':
        return goalsWithProgress.filter(g => g.goal.type === 'FIXED_DAILY');
      case 'DAILY':
        return goalsWithProgress.filter(g => g.goal.type === 'DAILY');
      case 'CYCLE':
        return goalsWithProgress.filter(g => g.goal.type === 'CYCLE');
      case 'ALL':
      default:
        return goalsWithProgress;
    }
  }

  return {
    subscribe,
    refresh,
    setFilter,
    selectGoal,
    createGoal,
    updateGoal,
    deactivateGoal,
    deleteGoal,
    getFilteredGoals,
  };
}
