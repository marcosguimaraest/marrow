import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { createMilestoneStore } from '../../src/stores/milestone-store';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';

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

  it('should reflect accumulated multi-day time in store state when daily sessions exist across dates', async () => {
    const ms = await store.createMilestone({ title: 'Leitura Contínua' });

    const goal = await goalRepo.createGoal({
      title: 'Ler 45m por dia',
      categoryId: 'cat_study',
      type: 'FIXED_DAILY',
      targetDurationSec: 2700,
      milestoneId: ms.id,
    });

    // Sessão ontem
    await sessionRepo.save({
      id: 'sess_ms_1',
      mission: 'Leitura ontem',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 2700,
      actualFocusSec: 2700,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T10:00:00Z',
      date: '2026-10-21',
      goalId: goal.id,
    });

    // Sessão hoje
    await sessionRepo.save({
      id: 'sess_ms_2',
      mission: 'Leitura hoje',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 2700,
      actualFocusSec: 2700,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-22T10:00:00Z',
      date: '2026-10-22',
      goalId: goal.id,
    });

    await store.refresh();
    const state = get(store);
    const target = state.milestonesWithProgress.find(m => m.milestone.id === ms.id);

    expect(target).toBeDefined();
    // 45m ontem + 45m hoje = 1h 30m (5400s)
    expect(target!.progress.accumulatedSec).toBe(5400);
    expect(target!.progress.formattedAccumulated).toBe('1h 30m');
    expect(target!.progress.completedGoalsCount).toBe(1);
  });
});