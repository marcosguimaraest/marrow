import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { createGoalStore } from '../../src/stores/goal-store';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';

describe('goalStore', () => {
  let sessionRepo: InMemorySessionRepository;
  let goalRepo: InMemoryGoalRepository;
  let store: ReturnType<typeof createGoalStore>;

  beforeEach(async () => {
    sessionRepo = new InMemorySessionRepository();
    goalRepo = new InMemoryGoalRepository(sessionRepo, () => new Date(2026, 9, 21, 12, 0, 0));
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

  it('should toggle goal completion status and auto-deselect if it was the selected target', async () => {
    const state = get(store);
    const targetItem = state.goalsWithProgress[0];
    const goalId = targetItem.goal.id;

    // Selecionar como alvo
    store.selectGoal(goalId);
    expect(get(store).selectedGoalId).toBe(goalId);

    // Concluir antecipadamente
    await store.toggleGoalStatus(goalId);
    const afterCompletion = get(store);
    const completedItem = afterCompletion.goalsWithProgress.find(g => g.goal.id === goalId);
    expect(completedItem?.progress.isCompleted).toBe(true);
    expect(completedItem?.goal.status).toBe('COMPLETED');
    // Alvo deve ter sido desmarcado automaticamente
    expect(afterCompletion.selectedGoalId).toBeNull();

    // Reabrir meta
    await store.toggleGoalStatus(goalId);
    const afterReopening = get(store);
    const reopenedItem = afterReopening.goalsWithProgress.find(g => g.goal.id === goalId);
    expect(reopenedItem?.progress.isCompleted).toBe(false);
    expect(reopenedItem?.goal.status).toBe('ACTIVE');
  });

  it('should call onGoalChanged callback when goals are created, updated, or toggled', async () => {
    let callCount = 0;
    const storeWithCallback = createGoalStore(goalRepo, () => '2026-10-21', async () => {
      callCount++;
    });

    await storeWithCallback.createGoal({
      title: 'Meta Callback',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });
    expect(callCount).toBe(1);

    const state = get(storeWithCallback);
    const created = state.goalsWithProgress.find(g => g.goal.title === 'Meta Callback')!;
    await storeWithCallback.updateGoal(created.goal.id, { title: 'Meta Callback Renomeada' });
    expect(callCount).toBe(2);

    await storeWithCallback.toggleGoalStatus(created.goal.id);
    expect(callCount).toBe(3);

    await storeWithCallback.deactivateGoal(created.goal.id);
    expect(callCount).toBe(4);
  });

  it('should support selecting a goal and calculating its remaining duration', async () => {
    await store.createGoal({
      title: 'Meta Foco 30m Restante',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 5400, // 90 min
      date: '2026-10-21',
    });

    const state = get(store);
    const created = state.goalsWithProgress.find(g => g.goal.title === 'Meta Foco 30m Restante')!;
    expect(created).toBeDefined();

    // Simular que já foram acumulados 3600s (60 min)
    await sessionRepo.save({
      id: 'sess_done',
      mission: 'Trabalho inicial',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 3600,
      actualFocusSec: 3600,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T08:00:00Z',
      completedAt: '2026-10-21T09:00:00Z',
      date: '2026-10-21',
      goalId: created.goal.id,
      categoryId: 'cat_dev',
    });

    await store.refresh();
    const refreshed = get(store).goalsWithProgress.find(g => g.goal.id === created.goal.id)!;
    expect(refreshed.progress.accumulatedSec).toBe(3600);

    store.selectGoal(created.goal.id);
    expect(get(store).selectedGoalId).toBe(created.goal.id);

    // Calcular o tempo restante esperado
    const remainingSec = Math.max(0, refreshed.goal.targetDurationSec - refreshed.progress.accumulatedSec);
    const remainingMin = Math.ceil(remainingSec / 60);
    expect(remainingSec).toBe(1800); // 30 min
    expect(remainingMin).toBe(30);

    // Desvincular
    store.selectGoal(null);
    expect(get(store).selectedGoalId).toBeNull();
  });
});
