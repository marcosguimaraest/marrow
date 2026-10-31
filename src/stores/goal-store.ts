import { writable, type Readable } from 'svelte/store';
import type { IGoalRepository } from '../domain/goal-repository';
import type { GoalWithProgress, CreateGoalParams, UpdateGoalParams, GoalType, GoalStatus } from '../domain/goal';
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
  updateGoalStatus(id: string, status: GoalStatus): Promise<void>;
  toggleGoalStatus(id: string): Promise<void>;
  deactivateGoal(id: string): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  getFilteredGoals(): GoalWithProgress[];
}

export function createGoalStore(
  repository: IGoalRepository,
  getCurrentDate: () => string = () => getLocalDateString(),
  onGoalChanged?: () => Promise<void>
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

  async function notifyChanged(): Promise<void> {
    if (onGoalChanged) {
      await onGoalChanged();
    }
  }

  async function createGoal(params: CreateGoalParams): Promise<void> {
    await repository.createGoal(params);
    await refresh();
    await notifyChanged();
  }

  async function updateGoal(id: string, params: UpdateGoalParams): Promise<void> {
    await repository.updateGoal(id, params);
    await refresh();
    await notifyChanged();
  }

  async function updateGoalStatus(id: string, status: GoalStatus): Promise<void> {
    const today = getCurrentDate();
    const completedAt = status === 'COMPLETED' ? `${today}T${new Date().toISOString().slice(11)}` : undefined;
    await repository.updateStatus(id, status, completedAt);
    if (status === 'COMPLETED' && currentState.selectedGoalId === id) {
      update(s => ({ ...s, selectedGoalId: null }));
    }
    await refresh();
    await notifyChanged();
  }

  async function toggleGoalStatus(id: string): Promise<void> {
    const item = currentState.goalsWithProgress.find(g => g.goal.id === id);
    const isCurrentlyCompleted = item ? item.progress.isCompleted : false;
    const newStatus: GoalStatus = isCurrentlyCompleted ? 'ACTIVE' : 'COMPLETED';
    await updateGoalStatus(id, newStatus);
  }

  async function deactivateGoal(id: string): Promise<void> {
    await repository.deactivateGoal(id);
    if (currentState.selectedGoalId === id) {
      update(s => ({ ...s, selectedGoalId: null }));
    }
    await refresh();
    await notifyChanged();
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
    updateGoalStatus,
    toggleGoalStatus,
    deactivateGoal,
    deleteGoal,
    getFilteredGoals,
  };
}
