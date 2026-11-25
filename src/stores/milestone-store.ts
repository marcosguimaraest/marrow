import { writable, type Readable } from 'svelte/store';
import type { IMilestoneRepository } from '../domain/milestone-repository';
import type {
  Milestone,
  MilestoneStatus,
  MilestoneWithProgress,
  CreateMilestoneParams,
  UpdateMilestoneParams,
} from '../domain/milestone';
import { getLocalDateString } from '../domain/date-utils';

export type MilestoneFilter = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ALL';

export interface MilestoneStoreState {
  milestonesWithProgress: MilestoneWithProgress[];
  activeFilter: MilestoneFilter;
  selectedMilestoneId: string | null;
  loading: boolean;
}

export interface MilestoneStore extends Readable<MilestoneStoreState> {
  refresh(): Promise<void>;
  setFilter(filter: MilestoneFilter): void;
  selectMilestone(id: string | null): void;
  createMilestone(params: CreateMilestoneParams): Promise<Milestone>;
  updateMilestone(id: string, params: UpdateMilestoneParams): Promise<Milestone>;
  updateStatus(id: string, status: MilestoneStatus): Promise<Milestone>;
  deactivateMilestone(id: string): Promise<void>;
  getFilteredMilestones(): MilestoneWithProgress[];
}

export function createMilestoneStore(
  repository: IMilestoneRepository,
  getCurrentDate: () => string = () => getLocalDateString(),
  onMilestoneStatusChanged?: () => Promise<void>
): MilestoneStore {
  const initialState: MilestoneStoreState = {
    milestonesWithProgress: [],
    activeFilter: 'ACTIVE',
    selectedMilestoneId: null,
    loading: false,
  };

  const { subscribe, update } = writable<MilestoneStoreState>(initialState);
  let currentState = initialState;
  subscribe(s => {
    currentState = s;
  });

  async function refresh(): Promise<void> {
    update(s => ({ ...s, loading: true }));
    const today = getCurrentDate();
    const milestonesWithProgress = await repository.findMilestonesWithProgress(today);
    update(s => ({
      ...s,
      milestonesWithProgress,
      loading: false,
    }));
  }

  function setFilter(filter: MilestoneFilter): void {
    update(s => ({ ...s, activeFilter: filter }));
  }

  function selectMilestone(id: string | null): void {
    update(s => ({ ...s, selectedMilestoneId: id }));
  }

  async function createMilestone(params: CreateMilestoneParams): Promise<Milestone> {
    const created = await repository.create(params);
    await refresh();
    return created;
  }

  async function updateMilestone(id: string, params: UpdateMilestoneParams): Promise<Milestone> {
    const updated = await repository.update(id, params);
    await refresh();
    if (params.status !== undefined) await onMilestoneStatusChanged?.();
    return updated;
  }

  async function updateStatus(id: string, status: MilestoneStatus): Promise<Milestone> {
    const updated = await repository.updateStatus(id, status);
    await refresh();
    if (onMilestoneStatusChanged) {
      await onMilestoneStatusChanged();
    }
    return updated;
  }

  async function deactivateMilestone(id: string): Promise<void> {
    await repository.deactivate(id);
    if (currentState.selectedMilestoneId === id) {
      update(s => ({ ...s, selectedMilestoneId: null }));
    }
    await refresh();
    if (onMilestoneStatusChanged) {
      await onMilestoneStatusChanged();
    }
  }

  function getFilteredMilestones(): MilestoneWithProgress[] {
    const { milestonesWithProgress, activeFilter } = currentState;
    switch (activeFilter) {
      case 'ACTIVE':
        return milestonesWithProgress.filter(m => m.milestone.status === 'ACTIVE');
      case 'COMPLETED':
        return milestonesWithProgress.filter(m => m.milestone.status === 'COMPLETED');
      case 'ARCHIVED':
        return milestonesWithProgress.filter(
          m => m.milestone.status === 'ARCHIVED' || m.milestone.status === 'ABANDONED'
        );
      case 'ALL':
      default:
        return milestonesWithProgress;
    }
  }

  return {
    subscribe,
    refresh,
    setFilter,
    selectMilestone,
    createMilestone,
    updateMilestone,
    updateStatus,
    deactivateMilestone,
    getFilteredMilestones,
  };
}
