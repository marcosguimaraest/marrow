import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { createMilestoneStore } from './milestone-store';
import { InMemoryMilestoneRepository } from '../infra/in-memory-milestone-repository';
import { InMemoryGoalRepository } from '../infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../infra/in-memory-session-repository';

describe('milestoneStore', () => {
  let sessionRepo: InMemorySessionRepository;
  let goalRepo: InMemoryGoalRepository;
  let repo: InMemoryMilestoneRepository;
  let onStatusChangedMock: ReturnType<typeof vi.fn>;
  let store: ReturnType<typeof createMilestoneStore>;

  beforeEach(async () => {
    sessionRepo = new InMemorySessionRepository();
    goalRepo = new InMemoryGoalRepository(sessionRepo);
    repo = new InMemoryMilestoneRepository(goalRepo, sessionRepo);
    await goalRepo.init();
    await repo.init();

    onStatusChangedMock = vi.fn().mockResolvedValue(undefined);
    store = createMilestoneStore(repo, () => '2026-10-22', onStatusChangedMock);
    await store.refresh();
  });

  it('should initialize with empty or loaded milestones and default filter ACTIVE', () => {
    const state = get(store);
    expect(state.activeFilter).toBe('ACTIVE');
    expect(state.selectedMilestoneId).toBeNull();
    expect(state.loading).toBe(false);
  });

  it('should create milestone and refresh the store list', async () => {
    await store.createMilestone({
      title: 'Aprender Elixir',
      categoryId: 'cat_dev',
    });

    const state = get(store);
    expect(state.milestonesWithProgress).toHaveLength(1);
    expect(state.milestonesWithProgress[0].milestone.title).toBe('Aprender Elixir');
  });

  it('should filter milestones by status', async () => {
    const ms1 = await store.createMilestone({ title: 'Ativo 1' });
    const ms2 = await store.createMilestone({ title: 'Para Concluir' });

    await store.updateStatus(ms2.id, 'COMPLETED');

    store.setFilter('ACTIVE');
    const active = store.getFilteredMilestones();
    expect(active.map(m => m.milestone.id)).toContain(ms1.id);
    expect(active.map(m => m.milestone.id)).not.toContain(ms2.id);

    store.setFilter('COMPLETED');
    const completed = store.getFilteredMilestones();
    expect(completed.map(m => m.milestone.id)).toContain(ms2.id);
    expect(completed.map(m => m.milestone.id)).not.toContain(ms1.id);
  });

  it('should trigger onStatusChanged callback when updating status', async () => {
    const ms = await store.createMilestone({ title: 'Com Cascata' });
    await store.updateStatus(ms.id, 'ARCHIVED');

    expect(onStatusChangedMock).toHaveBeenCalledTimes(1);
    const updated = get(store).milestonesWithProgress.find(m => m.milestone.id === ms.id);
    expect(updated?.milestone.status).toBe('ARCHIVED');
  });

  it('should deactivate milestone and deselect if selected', async () => {
    const ms = await store.createMilestone({ title: 'A Desativar' });
    store.selectMilestone(ms.id);
    expect(get(store).selectedMilestoneId).toBe(ms.id);

    await store.deactivateMilestone(ms.id);
    const state = get(store);
    expect(state.selectedMilestoneId).toBeNull();
    expect(state.milestonesWithProgress.some(m => m.milestone.id === ms.id)).toBe(false);
  });
});