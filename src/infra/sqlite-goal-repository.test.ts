import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteGoalRepository } from './sqlite-goal-repository';
import { SqliteSessionRepository } from './sqlite-session-repository';
import type { Session } from '../domain/session';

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
});
