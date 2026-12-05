import { describe, it, expect } from 'vitest';
import {
  type Goal,
  createGoalEntity,
  updateGoalEntity,
  calculateGoalProgress,
  calculateGoalRemainingSec,
  calculateGoalRemainingMin,
} from '../../src/domain/goal';
import { getLocalDateString } from '../../src/domain/date-utils';
import type { Session } from '../../src/domain/session';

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

describe('Goal horizon metadata contract', () => {
  const fixedNow = new Date(2026, 10, 30, 12, 0, 0);
  const today = getLocalDateString(fixedNow);

  it('assigns the local day to a new DAILY goal and stores a deterministic creation instant', () => {
    const goal = createGoalEntity({
      id: 'goal_daily_today',
      title: 'Meta de hoje',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
    }, fixedNow);

    expect(goal.date).toBe(today);
    expect(goal.cycleId).toBeUndefined();
    expect(goal.createdAt).toBe(fixedNow.toISOString());
  });

  it('accepts a valid explicit DAILY date and rejects an impossible one', () => {
    const explicit = createGoalEntity({
      id: 'goal_daily_explicit',
      title: 'Meta explícita',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    }, fixedNow);
    expect(explicit.date).toBe('2026-10-21');

    expect(() => createGoalEntity({
      title: 'Meta inválida',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-02-30',
    }, fixedNow)).toThrow(/data/i);
  });

  it('does not keep fields that do not apply to the created horizon', () => {
    const fixed = createGoalEntity({
      title: 'Fixa',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
      cycleId: 'cycle_08',
    }, fixedNow);
    expect(fixed.date).toBeUndefined();
    expect(fixed.cycleId).toBeUndefined();

    const daily = createGoalEntity({
      title: 'Diária',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      cycleId: 'cycle_08',
    }, fixedNow);
    expect(daily.date).toBe(today);
    expect(daily.cycleId).toBeUndefined();

    const cycle = createGoalEntity({
      title: 'Ciclo sem vínculo',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      date: '2026-10-21',
    }, fixedNow);
    expect(cycle.date).toBeUndefined();
    expect(cycle.cycleId).toBeUndefined();
  });

  it('converts horizons by clearing incompatible fields and re-resolving a DAILY date', () => {
    const daily = createGoalEntity({
      id: 'goal_convert',
      title: 'Converter',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    }, fixedNow);

    const asCycle = updateGoalEntity(daily, { type: 'CYCLE' }, fixedNow);
    expect(asCycle.id).toBe('goal_convert');
    expect(asCycle.createdAt).toBe(daily.createdAt);
    expect(asCycle.date).toBeUndefined();
    expect(asCycle.cycleId).toBeUndefined();

    const backToDaily = updateGoalEntity(asCycle, { type: 'DAILY' }, fixedNow);
    expect(backToDaily.date).toBe(today);
    expect(backToDaily.cycleId).toBeUndefined();

    const asFixed = updateGoalEntity(backToDaily, { type: 'FIXED_DAILY' }, fixedNow);
    expect(asFixed.date).toBeUndefined();
    expect(asFixed.cycleId).toBeUndefined();
  });

  it('preserves an existing CYCLE identifier on ordinary edits and removes it with null', () => {
    const cycle = createGoalEntity({
      id: 'goal_cycle',
      title: 'Ciclo 08',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: 'cycle_08',
    }, fixedNow);

    const renamed = updateGoalEntity(cycle, { title: 'Ciclo renomeado' }, fixedNow);
    expect(renamed.cycleId).toBe('cycle_08');

    const removed = updateGoalEntity(renamed, { cycleId: null }, fixedNow);
    expect(removed.cycleId).toBeUndefined();
  });

  it('preserves an existing DAILY date on ordinary edits and rejects an invalid explicit update', () => {
    const daily = createGoalEntity({
      id: 'goal_daily_edit',
      title: 'Diária histórica',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
    }, fixedNow);

    const renamed = updateGoalEntity(daily, { title: 'Renomeada' }, fixedNow);
    expect(renamed.date).toBe('2026-10-21');

    const moved = updateGoalEntity(renamed, { date: '2026-10-22' }, fixedNow);
    expect(moved.date).toBe('2026-10-22');

    expect(() => updateGoalEntity(moved, { date: '2026-12-32' }, fixedNow)).toThrow(/data/i);
  });

  it('rejects an explicit null DAILY date on create, edit and conversion', () => {
    expect(() => createGoalEntity({
      title: 'Anular data',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: null as unknown as string,
    }, fixedNow)).toThrow(/data/i);

    const daily: Goal = {
      id: 'goal_null_edit',
      title: 'Diária histórica',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      date: '2026-10-21',
      createdAt: fixedNow.toISOString(),
    };

    expect(() => updateGoalEntity(daily, { date: null }, fixedNow)).toThrow(/data/i);
    expect(daily.date).toBe('2026-10-21');

    const fixed: Goal = {
      id: 'goal_null_convert',
      title: 'Fixa',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 1800,
      createdAt: fixedNow.toISOString(),
    };

    expect(() => updateGoalEntity(fixed, { type: 'DAILY', date: null }, fixedNow)).toThrow(/data/i);
    expect(fixed.date).toBeUndefined();
    expect(fixed.type).toBe('FIXED_DAILY');
  });

  it('preserves an opaque cycle identifier byte-for-byte on ordinary edits', () => {
    const opaque = '  cycle 08 opaco  ';
    const existing: Goal = {
      id: 'goal_opaque_cycle',
      title: 'Ciclo opaco',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: opaque,
      createdAt: fixedNow.toISOString(),
    };

    const updated = updateGoalEntity(existing, { title: 'Renomeado' }, fixedNow);
    expect(updated.cycleId).toBe(opaque);
    expect(updated.cycleId).toHaveLength(opaque.length);
  });

  it('preserves a supplied opaque cycle identifier byte-for-byte on create and update', () => {
    const supplied = '  cycle 08 opaco  ';
    const created = createGoalEntity({
      id: 'goal_opaque_cycle_supplied',
      title: 'Ciclo opaco criado',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: supplied,
    }, fixedNow);
    expect(created.cycleId).toBe(supplied);
    expect(created.cycleId).toHaveLength(supplied.length);

    const replacement = ' cycle 09 ';
    const replaced = updateGoalEntity(created, { cycleId: replacement }, fixedNow);
    expect(replaced.cycleId).toBe(replacement);
    expect(replaced.cycleId).toHaveLength(replacement.length);
  });

  it('treats a blank-only supplied cycle identifier as absent', () => {
    const created = createGoalEntity({
      id: 'goal_blank_cycle',
      title: 'Ciclo em branco',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: '   ',
    }, fixedNow);
    expect(created.cycleId).toBeUndefined();

    const existing = createGoalEntity({
      id: 'goal_cycle_to_clear',
      title: 'Ciclo a limpar',
      categoryId: 'cat_dev',
      type: 'CYCLE',
      targetDurationSec: 1800,
      cycleId: 'cycle_08',
    }, fixedNow);
    const cleared = updateGoalEntity(existing, { cycleId: '   ' }, fixedNow);
    expect(cleared.cycleId).toBeUndefined();
  });
});
