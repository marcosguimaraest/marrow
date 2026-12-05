import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';
import type { Session } from '../../src/domain/session';

describe('InMemoryGoalRepository', () => {
  let sessionRepo: InMemorySessionRepository;
  let goalRepo: InMemoryGoalRepository;

  beforeEach(async () => {
    sessionRepo = new InMemorySessionRepository();
    goalRepo = new InMemoryGoalRepository(sessionRepo);
    await goalRepo.init();
  });

  it('should seed default goals on init', async () => {
    const goals = await goalRepo.findAll();
    expect(goals.length).toBeGreaterThan(0);
  });

  it('should calculate progress for goals on a specific date', async () => {
    const today = '2026-10-21';
    const goal = await goalRepo.createGoal({
      title: 'Ensaio Zine',
      categoryId: 'cat_writing',
      type: 'DAILY',
      targetDurationSec: 3600, // 1h
      date: today,
    });

    const session: Session = {
      id: 'sess_zine_1',
      mission: 'Draft manifesto',
      territory: 'CRIACAO_BRUTA',
      plannedDurationSec: 1800,
      actualFocusSec: 1800,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: `${today}T14:00:00Z`,
      completedAt: `${today}T14:30:00Z`,
      date: today,
      goalId: goal.id,
      categoryId: 'cat_writing',
    };
    await sessionRepo.save(session);

    const goalsWithProgress = await goalRepo.findGoalsWithProgressForDate(today);
    const zineGoalProgress = goalsWithProgress.find(g => g.goal.id === goal.id);

    expect(zineGoalProgress).toBeDefined();
    expect(zineGoalProgress?.progress.accumulatedSec).toBe(1800);
    expect(zineGoalProgress?.progress.percentage).toBe(50);
    expect(zineGoalProgress?.progress.statusText).toBe('EM ANDAMENTO');
  });

  it('should deactivate a goal on deleteGoal', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Temp Goal',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });

    await goalRepo.deleteGoal(goal.id);
    const all = await goalRepo.findAll();
    expect(all.some(g => g.id === goal.id)).toBe(false);

    const found = await goalRepo.findById(goal.id);
    expect(found?.isActive).toBe(false);
  });

  it('should allow updating an existing goal', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Original Title',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });

    const updated = await goalRepo.updateGoal(goal.id, {
      title: 'Updated Title',
      targetDurationSec: 3600,
    });

    expect(updated.title).toBe('Updated Title');
    expect(updated.targetDurationSec).toBe(3600);
    expect(updated.categoryId).toBe('cat_dev');
  });

  it('should deactivate a goal and exclude it from active listings', async () => {
    const today = '2026-10-21';
    const goal = await goalRepo.createGoal({
      title: 'Goal to Deactivate',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: today,
    });

    await goalRepo.deactivateGoal(goal.id);

    const all = await goalRepo.findAll();
    expect(all.some(g => g.id === goal.id)).toBe(false);

    const activeWithProgress = await goalRepo.findGoalsWithProgressForDate(today);
    expect(activeWithProgress.some(g => g.goal.id === goal.id)).toBe(false);

    // findById still retrieves it (or has isActive = false)
    const found = await goalRepo.findById(goal.id);
    expect(found?.isActive).toBe(false);
  });

  it('should support linking, updating and unlinking a milestone on a goal', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Goal with milestone',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      milestoneId: 'ms_initial',
    });
    expect(goal.milestoneId).toBe('ms_initial');

    const updated = await goalRepo.updateGoal(goal.id, {
      milestoneId: 'ms_updated',
    });
    expect(updated.milestoneId).toBe('ms_updated');

    const unlinked = await goalRepo.updateGoal(goal.id, {
      milestoneId: null,
    });
    expect(unlinked.milestoneId).toBeUndefined();

    const retrieved = await goalRepo.findById(goal.id);
    expect(retrieved?.milestoneId).toBeUndefined();
  });

  it('should support colorTheme and status update via updateStatus', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Meta com Tema',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      colorTheme: 'TERRACOTTA',
    });
    expect(goal.colorTheme).toBe('TERRACOTTA');
    expect(goal.status).toBe('ACTIVE');
    expect(goal.completedAt).toBeUndefined();

    const completed = await goalRepo.updateStatus(goal.id, 'COMPLETED');
    expect(completed.status).toBe('COMPLETED');
    expect(completed.completedAt).toBeDefined();

    const reopened = await goalRepo.updateStatus(goal.id, 'ACTIVE');
    expect(reopened.status).toBe('ACTIVE');
    expect(reopened.completedAt).toBeUndefined();
  });
});
