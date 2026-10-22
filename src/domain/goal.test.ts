import { describe, it, expect } from 'vitest';
import {
  type Goal,
  createGoalEntity,
  calculateGoalProgress,
} from './goal';
import type { Session } from './session';

describe('Goal Domain Logic & Progress Calculation', () => {
  const dummyGoal: Goal = {
    id: 'goal_1',
    title: 'Refatoração DataStore',
    description: 'Schemas validados e testados',
    categoryId: 'cat_dev',
    type: 'FIXED_DAILY',
    targetDurationSec: 5400, // 1h 30m
    createdAt: '2026-10-21T10:00:00Z',
  };

  it('should calculate 0% progress when no sessions are linked', () => {
    const progress = calculateGoalProgress(dummyGoal, []);
    expect(progress.accumulatedSec).toBe(0);
    expect(progress.percentage).toBe(0);
    expect(progress.isCompleted).toBe(false);
    expect(progress.statusText).toBe('NÃO INICIADA');
  });

  it('should calculate partial progress from linked completed/in-progress sessions', () => {
    const sessions: Session[] = [
      {
        id: 'sess_1',
        mission: 'Trabalhando no schema',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 2700,
        actualFocusSec: 2700, // 45m
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-21T10:00:00Z',
        completedAt: '2026-10-21T10:45:00Z',
        date: '2026-10-21',
        goalId: 'goal_1',
      },
    ];

    const progress = calculateGoalProgress(dummyGoal, sessions);
    expect(progress.accumulatedSec).toBe(2700);
    expect(progress.percentage).toBe(50);
    expect(progress.isCompleted).toBe(false);
    expect(progress.statusText).toBe('EM ANDAMENTO');
    expect(progress.formattedProgress).toBe('45m / 1h 30m');
  });

  it('should cap at 100% and mark completed when target is met or exceeded', () => {
    const sessions: Session[] = [
      {
        id: 'sess_1',
        mission: 'Bloco 1',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 3600,
        actualFocusSec: 3600,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-21T10:00:00Z',
        completedAt: '2026-10-21T11:00:00Z',
        date: '2026-10-21',
        goalId: 'goal_1',
      },
      {
        id: 'sess_2',
        mission: 'Bloco 2',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 2000,
        actualFocusSec: 2000,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-21T12:00:00Z',
        completedAt: '2026-10-21T12:33:20Z',
        date: '2026-10-21',
        goalId: 'goal_1',
      },
    ];

    const progress = calculateGoalProgress(dummyGoal, sessions);
    expect(progress.accumulatedSec).toBe(5600);
    expect(progress.percentage).toBe(100);
    expect(progress.isCompleted).toBe(true);
    expect(progress.statusText).toBe('100% CONCLUÍDA');
  });

  it('should create goal entity with proper defaults and milestoneId', () => {
    const entity = createGoalEntity({
      title: 'Brain Dump & Caderno Analógico',
      categoryId: 'cat_journal',
      type: 'DAILY',
      targetDurationSec: 3000, // 50m
      date: '2026-10-21',
      milestoneId: 'ms_book',
    });

    expect(entity.id).toBeDefined();
    expect(entity.title).toBe('Brain Dump & Caderno Analógico');
    expect(entity.type).toBe('DAILY');
    expect(entity.date).toBe('2026-10-21');
    expect(entity.milestoneId).toBe('ms_book');
    expect(entity.status).toBe('ACTIVE');
    expect(entity.isActive).toBe(true);
  });

  it('should mark goal as 100% completed if status is explicitly COMPLETED', () => {
    const completedGoal: Goal = {
      ...dummyGoal,
      status: 'COMPLETED',
    };

    const progress = calculateGoalProgress(completedGoal, []);
    expect(progress.isCompleted).toBe(true);
    expect(progress.percentage).toBe(100);
    expect(progress.statusText).toBe('100% CONCLUÍDA');
  });
});
