import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { createGoalStore } from './goal-store';
import { InMemoryGoalRepository } from '../infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../infra/in-memory-session-repository';

describe('goalStore', () => {
  let sessionRepo: InMemorySessionRepository;
  let goalRepo: InMemoryGoalRepository;
  let store: ReturnType<typeof createGoalStore>;

  beforeEach(async () => {
    sessionRepo = new InMemorySessionRepository();
    goalRepo = new InMemoryGoalRepository(sessionRepo);
    await goalRepo.init();
    store = createGoalStore(goalRepo, () => '2026-10-21');
    await store.refresh();
  });

  it('should load initial goals and allow filtering', async () => {
    const state = get(store);
    expect(state.goalsWithProgress.length).toBeGreaterThan(0);

    store.setFilter('FIXED');
    const filtered = store.getFilteredGoals();
    expect(filtered.every(g => g.goal.type === 'FIXED_DAILY')).toBe(true);
  });

  it('should create a new goal and refresh the store', async () => {
    await store.createGoal({
      title: 'Meta Teste Store',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 3600,
      date: '2026-10-21',
    });

    const state = get(store);
    const created = state.goalsWithProgress.find(g => g.goal.title === 'Meta Teste Store');
    expect(created).toBeDefined();
  });

  it('should update a goal and refresh the store', async () => {
    const state = get(store);
    const firstGoal = state.goalsWithProgress[0].goal;
    await store.updateGoal(firstGoal.id, { title: 'Título Atualizado' });
    const updated = get(store);
    const found = updated.goalsWithProgress.find(g => g.goal.id === firstGoal.id);
    expect(found?.goal.title).toBe('Título Atualizado');
  });

  it('should deactivate a goal and unselect if selected', async () => {
    const state = get(store);
    const firstGoal = state.goalsWithProgress[0].goal;
    store.selectGoal(firstGoal.id);
    expect(get(store).selectedGoalId).toBe(firstGoal.id);

    await store.deactivateGoal(firstGoal.id);
    const updated = get(store);
    expect(updated.goalsWithProgress.some(g => g.goal.id === firstGoal.id)).toBe(false);
    expect(updated.selectedGoalId).toBeNull();
  });
});
