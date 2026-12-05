import { describe, it, expect } from 'vitest';
import {
  createMilestoneEntity,
  calculateMilestoneProgress,
  type Milestone,
} from '../../src/domain/milestone';
import type { GoalWithProgress } from '../../src/domain/goal';

describe('Milestone Domain Entity', () => {
  it('should create a valid Milestone entity with defaults', () => {
    const milestone = createMilestoneEntity({
      title: 'Escrever Livro',
      description: 'Primeiro rascunho completo',
      categoryId: 'cat_writing',
      targetDate: '2026-12-31',
    });

    expect(milestone.id).toBeDefined();
    expect(milestone.title).toBe('Escrever Livro');
    expect(milestone.description).toBe('Primeiro rascunho completo');
    expect(milestone.categoryId).toBe('cat_writing');
    expect(milestone.targetDate).toBe('2026-12-31');
    expect(milestone.colorTheme).toBe('FOREST');
    expect(milestone.status).toBe('ACTIVE');
    expect(milestone.isActive).toBe(true);
    expect(milestone.createdAt).toBeDefined();
    expect(milestone.completedAt).toBeUndefined();
  });

  it('should allow custom colorTheme on creation', () => {
    const milestone = createMilestoneEntity({
      title: 'Projeto Especial',
      colorTheme: 'AMBER',
    });

    expect(milestone.colorTheme).toBe('AMBER');
  });

  it('should calculate milestone progress based on linked goals', () => {
    const milestone: Milestone = {
      id: 'ms_1',
      title: 'Aprender Rust',
      status: 'ACTIVE',
      isActive: true,
      createdAt: '2026-10-22T00:00:00.000Z',
    };

    const linkedGoals: GoalWithProgress[] = [
      {
        goal: {
          id: 'goal_1',
          title: 'Ler Capítulos 1 a 5',
          categoryId: 'cat_study',
          type: 'DAILY',
          targetDurationSec: 3600,
          milestoneId: 'ms_1',
          status: 'COMPLETED',
          createdAt: '2026-10-22T00:00:00.000Z',
        },
        progress: {
          goalId: 'goal_1',
          accumulatedSec: 3600,
          targetDurationSec: 3600,
          percentage: 100,
          isCompleted: true,
          statusText: 'CONCLUÍDA',
          formattedAccumulated: '1h',
          formattedTarget: '1h',
          formattedProgress: '1h / 1h',
        },
      },
      {
        goal: {
          id: 'goal_2',
          title: 'Exercícios Práticos',
          categoryId: 'cat_study',
          type: 'CYCLE',
          targetDurationSec: 7200,
          milestoneId: 'ms_1',
          status: 'ACTIVE',
          createdAt: '2026-10-22T00:00:00.000Z',
        },
        progress: {
          goalId: 'goal_2',
          accumulatedSec: 3600,
          targetDurationSec: 7200,
          percentage: 50,
          isCompleted: false,
          statusText: 'EM ANDAMENTO',
          formattedAccumulated: '1h',
          formattedTarget: '2h',
          formattedProgress: '1h / 2h',
        },
      },
    ];

    const progress = calculateMilestoneProgress(milestone, linkedGoals);

    expect(progress.milestoneId).toBe('ms_1');
    expect(progress.totalGoalsCount).toBe(2);
    expect(progress.completedGoalsCount).toBe(1);
    expect(progress.accumulatedSec).toBe(7200); // 3600 + 3600
    expect(progress.formattedAccumulated).toBe('2h');
    // Percentage based on completed goals ratio: 1/2 = 50%
    expect(progress.percentage).toBe(50);
  });

  it('should handle milestone with zero linked goals gracefully', () => {
    const milestone: Milestone = {
      id: 'ms_empty',
      title: 'Sem metas ainda',
      status: 'ACTIVE',
      isActive: true,
      createdAt: '2026-10-22T00:00:00.000Z',
    };

    const progress = calculateMilestoneProgress(milestone, []);

    expect(progress.totalGoalsCount).toBe(0);
    expect(progress.completedGoalsCount).toBe(0);
    expect(progress.accumulatedSec).toBe(0);
    expect(progress.percentage).toBe(0);
    expect(progress.formattedAccumulated).toBe('0m');
  });
});