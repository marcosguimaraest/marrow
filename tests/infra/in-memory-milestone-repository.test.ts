import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryMilestoneRepository } from '../../src/infra/in-memory-milestone-repository';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';

describe('InMemoryMilestoneRepository', () => {
  let sessionRepo: InMemorySessionRepository;
  let goalRepo: InMemoryGoalRepository;
  let milestoneRepo: InMemoryMilestoneRepository;

  beforeEach(async () => {
    sessionRepo = new InMemorySessionRepository();
    goalRepo = new InMemoryGoalRepository(sessionRepo);
    milestoneRepo = new InMemoryMilestoneRepository(goalRepo, sessionRepo);
    await goalRepo.init();
    await milestoneRepo.init();
  });

  it('should create and retrieve a milestone', async () => {
    const ms = await milestoneRepo.create({
      title: 'Ler Livro Deep Work',
      categoryId: 'cat_study',
      colorTheme: 'AMBER',
    });

    expect(ms.id).toBeDefined();
    expect(ms.title).toBe('Ler Livro Deep Work');
    expect(ms.status).toBe('ACTIVE');
    expect(ms.colorTheme).toBe('AMBER');

    const found = await milestoneRepo.findById(ms.id);
    expect(found?.title).toBe('Ler Livro Deep Work');
    expect(found?.colorTheme).toBe('AMBER');

    const updated = await milestoneRepo.update(ms.id, { colorTheme: 'TERRACOTTA' });
    expect(updated.colorTheme).toBe('TERRACOTTA');
  });

  it('should support unlinking category and clearing description/targetDate with null', async () => {
    const ms = await milestoneRepo.create({
      title: 'Livro com Categoria',
      description: 'Descrição inicial',
      categoryId: 'cat_study',
      targetDate: '2026-11-20',
    });

    expect(ms.categoryId).toBe('cat_study');
    expect(ms.description).toBe('Descrição inicial');
    expect(ms.targetDate).toBe('2026-11-20');

    const updated = await milestoneRepo.update(ms.id, {
      categoryId: null,
      description: null,
      targetDate: null,
    });

    expect(updated.categoryId).toBeUndefined();
    expect(updated.description).toBeUndefined();
    expect(updated.targetDate).toBeUndefined();

    const fetched = await milestoneRepo.findById(ms.id);
    expect(fetched?.categoryId).toBeUndefined();
    expect(fetched?.description).toBeUndefined();
    expect(fetched?.targetDate).toBeUndefined();
  });

  it('should find milestones with progress aggregating linked goals', async () => {
    const ms = await milestoneRepo.create({
      title: 'Projeto Marrow Desktop',
      categoryId: 'cat_dev',
    });

    // Create a goal linked to this milestone
    const goal = await goalRepo.createGoal({
      title: 'Implementar Milestones',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 3600,
      milestoneId: ms.id,
      date: '2026-10-22',
    });

    // Add a completed session for this goal
    await sessionRepo.save({
      id: 'sess_1',
      mission: 'Desenvolvendo milestones',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
      actualFocusSec: 1800, // 30m
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-22T10:00:00Z',
      date: '2026-10-22',
      goalId: goal.id,
    });

    const milestonesWithProgress = await milestoneRepo.findMilestonesWithProgress('2026-10-22');
    const target = milestonesWithProgress.find(m => m.milestone.id === ms.id);

    expect(target).toBeDefined();
    expect(target!.linkedGoals).toHaveLength(1);
    expect(target!.progress.accumulatedSec).toBe(1800);
    expect(target!.progress.formattedAccumulated).toBe('30m');
    expect(target!.progress.totalGoalsCount).toBe(1);
    expect(target!.progress.completedGoalsCount).toBe(0);
  });

  it('should accumulate focus time from all days when milestone has a FIXED_DAILY goal', async () => {
    const ms = await milestoneRepo.create({
      title: 'Hábito de Estudo Diário',
      categoryId: 'cat_study',
    });

    const fixedGoal = await goalRepo.createGoal({
      title: 'Estudar 1h por dia',
      categoryId: 'cat_study',
      type: 'FIXED_DAILY',
      targetDurationSec: 3600, // 1h / dia
      milestoneId: ms.id,
    });

    // Sessão ontem (3600s = 1h)
    await sessionRepo.save({
      id: 'sess_yesterday',
      mission: 'Estudo ontem',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 3600,
      actualFocusSec: 3600,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T10:00:00Z',
      date: '2026-10-21',
      goalId: fixedGoal.id,
    });

    // Sessão hoje (3600s = 1h)
    await sessionRepo.save({
      id: 'sess_today',
      mission: 'Estudo hoje',
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 3600,
      actualFocusSec: 3600,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-22T10:00:00Z',
      date: '2026-10-22',
      goalId: fixedGoal.id,
    });

    const milestonesWithProgress = await milestoneRepo.findMilestonesWithProgress('2026-10-22');
    const target = milestonesWithProgress.find(m => m.milestone.id === ms.id);

    expect(target).toBeDefined();
    // Tempo acumulado do milestone deve ser a soma de todos os dias: 1h + 1h = 2h (7200s)
    expect(target!.progress.accumulatedSec).toBe(7200);
    expect(target!.progress.formattedAccumulated).toBe('2h');
    expect(target!.progress.totalGoalsCount).toBe(1);
    expect(target!.progress.completedGoalsCount).toBe(1);
  });

  it('should accumulate focus time from all days when milestone has multiple DAILY goals across different dates', async () => {
    const ms = await milestoneRepo.create({
      title: 'Lançamento V1',
      categoryId: 'cat_dev',
    });

    const goalYesterday = await goalRepo.createGoal({
      title: 'Entrega Ontem',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      milestoneId: ms.id,
      date: '2026-10-21',
    });

    const goalToday = await goalRepo.createGoal({
      title: 'Entrega Hoje',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      milestoneId: ms.id,
      date: '2026-10-22',
    });

    await sessionRepo.save({
      id: 'sess_g_yesterday',
      mission: 'Trabalho ontem',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
      actualFocusSec: 1800,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T14:00:00Z',
      date: '2026-10-21',
      goalId: goalYesterday.id,
    });

    await sessionRepo.save({
      id: 'sess_g_today',
      mission: 'Trabalho hoje',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 1800,
      actualFocusSec: 1800,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-22T14:00:00Z',
      date: '2026-10-22',
      goalId: goalToday.id,
    });

    const milestonesWithProgress = await milestoneRepo.findMilestonesWithProgress('2026-10-22');
    const target = milestonesWithProgress.find(m => m.milestone.id === ms.id);

    expect(target).toBeDefined();
    // Tempo acumulado deve somar ontem (30m) + hoje (30m) = 1h (3600s)
    expect(target!.progress.accumulatedSec).toBe(3600);
    expect(target!.progress.formattedAccumulated).toBe('1h');
    expect(target!.progress.totalGoalsCount).toBe(2);
    expect(target!.progress.completedGoalsCount).toBe(2);
  });

  it('should cascade status update from milestone to linked goals', async () => {
    const ms = await milestoneRepo.create({
      title: 'Aprender Rust',
      categoryId: 'cat_study',
    });

    const goal1 = await goalRepo.createGoal({
      title: 'Capítulo 1 a 3',
      categoryId: 'cat_study',
      type: 'DAILY',
      targetDurationSec: 3600,
      milestoneId: ms.id,
    });

    const goal2 = await goalRepo.createGoal({
      title: 'Capítulo 4 a 6',
      categoryId: 'cat_study',
      type: 'DAILY',
      targetDurationSec: 3600,
      milestoneId: ms.id,
    });

    // Cascade ARCHIVED
    await milestoneRepo.updateStatus(ms.id, 'ARCHIVED');

    const updatedMs = await milestoneRepo.findById(ms.id);
    expect(updatedMs?.status).toBe('ARCHIVED');

    const updatedGoal1 = await goalRepo.findById(goal1.id);
    const updatedGoal2 = await goalRepo.findById(goal2.id);
    expect(updatedGoal1?.status).toBe('ARCHIVED');
    expect(updatedGoal2?.status).toBe('ARCHIVED');
  });

  it('should deactivate a milestone and exclude it from active list', async () => {
    const ms = await milestoneRepo.create({
      title: 'Temporário',
      categoryId: 'cat_dev',
    });

    await milestoneRepo.deactivate(ms.id);
    const all = await milestoneRepo.findAll();
    expect(all.some(m => m.id === ms.id)).toBe(false);
  });
});