import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteGoalRepository } from '../../src/infra/sqlite-goal-repository';
import { SqliteSessionRepository } from '../../src/infra/sqlite-session-repository';
import type { Session } from '../../src/domain/session';

describe('SqliteGoalRepository', () => {
  let sessionRepo: SqliteSessionRepository;
  let goalRepo: SqliteGoalRepository;

  beforeEach(async () => {
    sessionRepo = new SqliteSessionRepository();
    goalRepo = new SqliteGoalRepository(sessionRepo);
    await goalRepo.init();
  });

  it('should seed default goals on init', async () => {
    const goals = await goalRepo.findAll();
    expect(goals.length).toBeGreaterThanOrEqual(4);
  });

  it('should find goals with progress for a specific date', async () => {
    const today = '2026-10-21';
    const goal = await goalRepo.createGoal({
      title: 'Dev Test Goal',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 3600,
      date: today,
    });

    const session: Session = {
      id: 'sess_sqlite_goal_1',
      mission: 'Test Dev Focus',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
      actualFocusSec: 1800,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: `${today}T09:00:00Z`,
      completedAt: `${today}T09:30:00Z`,
      date: today,
      goalId: goal.id,
      categoryId: 'cat_dev',
    };
    await sessionRepo.save(session);

    const goalsWithProgress = await goalRepo.findGoalsWithProgressForDate(today);
    const target = goalsWithProgress.find(g => g.goal.id === goal.id);
    expect(target).toBeDefined();
    expect(target?.progress.percentage).toBe(50);
  });

  it('should support updating and deactivating goals', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Meta Inicial',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    });

    const updated = await goalRepo.updateGoal(goal.id, {
      title: 'Meta Atualizada',
      targetDurationSec: 3600,
    });
    expect(updated.title).toBe('Meta Atualizada');
    expect(updated.targetDurationSec).toBe(3600);

    await goalRepo.deactivateGoal(goal.id);
    const all = await goalRepo.findAll();
    expect(all.some(g => g.id === goal.id)).toBe(false);
  });

  it('should find goals by milestoneId and update status by milestoneId', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Meta do Marco',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      milestoneId: 'ms_test_123',
    });

    const linked = await goalRepo.findByMilestoneId('ms_test_123');
    expect(linked.length).toBe(1);
    expect(linked[0].id).toBe(goal.id);

    await goalRepo.updateStatusByMilestoneId('ms_test_123', 'COMPLETED');
    const updated = await goalRepo.findById(goal.id);
    expect(updated?.status).toBe('COMPLETED');
  });

  it('should support linking, updating and unlinking a milestone on a goal', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Sqlite goal with milestone',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      milestoneId: 'ms_sql_1',
    });
    expect(goal.milestoneId).toBe('ms_sql_1');

    const updated = await goalRepo.updateGoal(goal.id, {
      milestoneId: 'ms_sql_2',
    });
    expect(updated.milestoneId).toBe('ms_sql_2');

    const unlinked = await goalRepo.updateGoal(goal.id, {
      milestoneId: null,
    });
    expect(unlinked.milestoneId).toBeUndefined();

    const retrieved = await goalRepo.findById(goal.id);
    expect(retrieved?.milestoneId).toBeUndefined();
  });

  it('should support colorTheme and status update via updateStatus', async () => {
    const goal = await goalRepo.createGoal({
      title: 'Sqlite Meta com Tema',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      colorTheme: 'AMBER',
    });
    expect(goal.colorTheme).toBe('AMBER');
    expect(goal.status).toBe('ACTIVE');

    const completed = await goalRepo.updateStatus(goal.id, 'COMPLETED');
    expect(completed.status).toBe('COMPLETED');
    expect(completed.completedAt).toBeDefined();

    const reopened = await goalRepo.updateStatus(goal.id, 'ACTIVE');
    expect(reopened.status).toBe('ACTIVE');
    expect(reopened.completedAt).toBeUndefined();
  });
});
