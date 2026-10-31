import { describe, it, expect } from 'vitest';
import {
  type Goal,
  createGoalEntity,
  calculateGoalProgress,
  calculateGoalRemainingSec,
  calculateGoalRemainingMin,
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
    expect(progress.statusText).toBe('CONCLUÍDA');
    expect(progress.formattedProgress).toBe('1h 33m');
  });

  it('should create goal entity with proper defaults, milestoneId and colorTheme', () => {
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
    expect(entity.colorTheme).toBe('FOREST');
    expect(entity.status).toBe('ACTIVE');
    expect(entity.isActive).toBe(true);
  });

  it('should allow custom colorTheme on creation', () => {
    const entity = createGoalEntity({
      title: 'Meta Terracota',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      colorTheme: 'TERRACOTTA',
    });

    expect(entity.colorTheme).toBe('TERRACOTTA');
  });

  it('should mark goal as completed early when status is COMPLETED even with partial time', () => {
    const earlyCompletedGoal: Goal = {
      ...dummyGoal,
      type: 'DAILY',
      targetDurationSec: 3600, // 60m
      status: 'COMPLETED',
      completedAt: '2026-10-28T12:00:00Z',
    };

    const sessions: Session[] = [
      {
        id: 's_early',
        mission: 'Foco inicial',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 1500,
        actualFocusSec: 1500, // 25m
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-28T10:00:00Z',
        completedAt: '2026-10-28T10:25:00Z',
        date: '2026-10-28',
        goalId: 'goal_1',
      },
    ];

    const progress = calculateGoalProgress(earlyCompletedGoal, sessions, '2026-10-28');
    expect(progress.isCompleted).toBe(true);
    expect(progress.percentage).toBe(100);
    expect(progress.statusText).toBe('CONCLUÍDA');
    // Telemetria simplificada de conclusão exibe apenas o tempo investido: 25m
    expect(progress.formattedProgress).toBe('25m');
  });

  it('should show 0m telemetry when completed early with no sessions', () => {
    const earlyCompletedGoal: Goal = {
      ...dummyGoal,
      type: 'DAILY',
      targetDurationSec: 3600,
      status: 'COMPLETED',
      completedAt: '2026-10-28T12:00:00Z',
    };

    const progress = calculateGoalProgress(earlyCompletedGoal, [], '2026-10-28');
    expect(progress.isCompleted).toBe(true);
    expect(progress.percentage).toBe(100);
    expect(progress.statusText).toBe('CONCLUÍDA');
    expect(progress.formattedProgress).toBe('0m');
  });

  it('should reset FIXED_DAILY goal on a new date if completed on a previous date', () => {
    const fixedGoal: Goal = {
      ...dummyGoal,
      type: 'FIXED_DAILY',
      targetDurationSec: 3600,
      status: 'COMPLETED',
      completedAt: '2026-10-27T15:00:00Z', // concluída ontem
    };

    // Hoje é 2026-10-28 e ainda não há sessões hoje
    const progressToday = calculateGoalProgress(fixedGoal, [], '2026-10-28');
    expect(progressToday.isCompleted).toBe(false);
    expect(progressToday.statusText).toBe('NÃO INICIADA');
    expect(progressToday.percentage).toBe(0);

    // Se consultada para a data de ontem (2026-10-27), permanece concluída
    const progressYesterday = calculateGoalProgress(fixedGoal, [], '2026-10-27');
    expect(progressYesterday.isCompleted).toBe(true);
    expect(progressYesterday.statusText).toBe('CONCLUÍDA');
  });

  it('should accumulate total focus time across multiple days while evaluating daily completion for targetDate', () => {
    const fixedGoal: Goal = {
      ...dummyGoal,
      type: 'FIXED_DAILY',
      targetDurationSec: 3600, // 1h / dia
    };

    const multiDaySessions: Session[] = [
      {
        id: 'sess-yesterday',
        mission: 'Trabalho de ontem',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 3600,
        actualFocusSec: 3600, // 1h ontem
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-27T10:00:00Z',
        date: '2026-10-27',
        goalId: fixedGoal.id,
      },
      {
        id: 'sess-today',
        mission: 'Trabalho de hoje',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 1800,
        actualFocusSec: 1800, // 30m hoje
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-28T10:00:00Z',
        date: '2026-10-28',
        goalId: fixedGoal.id,
      },
    ];

    // Consulta para hoje (2026-10-28):
    // accumulatedSec deve somar ontem + hoje = 3600 + 1800 = 5400 (1h 30m)
    // isCompleted para hoje deve ser false pois hoje foram feitos apenas 1800s dos 3600s planejados
    const progressToday = calculateGoalProgress(fixedGoal, multiDaySessions, '2026-10-28');
    expect(progressToday.accumulatedSec).toBe(5400);
    expect(progressToday.formattedAccumulated).toBe('1h 30m');
    expect(progressToday.isCompleted).toBe(false);
    expect(progressToday.percentage).toBe(50);
    expect(progressToday.statusText).toBe('EM ANDAMENTO');

    // Se hoje adicionar mais 1800s completando a meta de 1h hoje:
    const completedMultiDaySessions: Session[] = [
      ...multiDaySessions,
      {
        id: 'sess-today-2',
        mission: 'Trabalho de hoje parte 2',
        territory: 'TRABALHO_PROFUNDO',
        plannedDurationSec: 1800,
        actualFocusSec: 1800, // +30m hoje
        pauseDurationSec: 0,
        shieldEnabled: true,
        status: 'COMPLETED',
        startedAt: '2026-10-28T11:00:00Z',
        date: '2026-10-28',
        goalId: fixedGoal.id,
      },
    ];

    const progressTodayCompleted = calculateGoalProgress(fixedGoal, completedMultiDaySessions, '2026-10-28');
    expect(progressTodayCompleted.accumulatedSec).toBe(7200); // 3600 + 1800 + 1800 = 2h
    expect(progressTodayCompleted.formattedAccumulated).toBe('2h');
    expect(progressTodayCompleted.isCompleted).toBe(true);
    expect(progressTodayCompleted.percentage).toBe(100);
    expect(progressTodayCompleted.statusText).toBe('CONCLUÍDA');
  });

  it('should calculate remaining seconds and minutes safely', () => {
    // 5400s target (90m), 3600s accumulated (60m) => remaining 1800s (30m)
    expect(calculateGoalRemainingSec(5400, 3600)).toBe(1800);
    expect(calculateGoalRemainingMin(5400, 3600)).toBe(30);

    // Partial minute ceil: 1810s target, 0s accumulated => 31m
    expect(calculateGoalRemainingMin(1810, 0)).toBe(31);

    // Completed or over-accumulated: clamped to 0
    expect(calculateGoalRemainingSec(3600, 3600)).toBe(0);
    expect(calculateGoalRemainingMin(3600, 3600)).toBe(0);
    expect(calculateGoalRemainingSec(3600, 4000)).toBe(0);
    expect(calculateGoalRemainingMin(3600, 4000)).toBe(0);
  });
});
