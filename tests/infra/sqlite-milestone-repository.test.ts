import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteMilestoneRepository } from '../../src/infra/sqlite-milestone-repository';
import { InMemoryGoalRepository } from '../../src/infra/in-memory-goal-repository';
import { InMemorySessionRepository } from '../../src/infra/in-memory-session-repository';

describe('SqliteMilestoneRepository', () => {
  let sessionRepo: InMemorySessionRepository;
  let goalRepo: InMemoryGoalRepository;
  let milestoneRepo: SqliteMilestoneRepository;

  beforeEach(async () => {
    sessionRepo = new InMemorySessionRepository();
    goalRepo = new InMemoryGoalRepository(sessionRepo);
    milestoneRepo = new SqliteMilestoneRepository(goalRepo, sessionRepo);
    await goalRepo.init();
    await milestoneRepo.init();
  });

  it('should create and retrieve a milestone', async () => {
    const ms = await milestoneRepo.create({
      title: 'Dominar Arquitetura Limpa',
      categoryId: 'cat_study',
      targetDate: '2026-11-30',
    });

    expect(ms.id).toBeDefined();
    expect(ms.title).toBe('Dominar Arquitetura Limpa');
    expect(ms.targetDate).toBe('2026-11-30');
    expect(ms.status).toBe('ACTIVE');

    const found = await milestoneRepo.findById(ms.id);
    expect(found).not.toBeNull();
    expect(found?.title).toBe('Dominar Arquitetura Limpa');
  });

  it('should support unlinking category and clearing description/targetDate with null', async () => {
    const ms = await milestoneRepo.create({
      title: 'Milestone com Categoria',
      description: 'Descrição inicial',
      categoryId: 'cat_study',
      targetDate: '2026-11-20',
    });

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

  it('should update milestone fields and status with cascading to goals', async () => {
    const ms = await milestoneRepo.create({
      title: 'Projeto Marrow V2',
      categoryId: 'cat_dev',
    });

    const goal = await goalRepo.createGoal({
      title: 'Refatorar modais',
      categoryId: 'cat_dev',
      type: 'DAILY',
      targetDurationSec: 1800,
      milestoneId: ms.id,
    });

    // Update title
    const updated = await milestoneRepo.update(ms.id, {
      title: 'Projeto Marrow V2 - Brutalism',
    });
    expect(updated.title).toBe('Projeto Marrow V2 - Brutalism');

    // Cascade status to COMPLETED via update
    await milestoneRepo.update(ms.id, { status: 'COMPLETED' });
    const updatedMsViaUpdate = await milestoneRepo.findById(ms.id);
    expect(updatedMsViaUpdate?.status).toBe('COMPLETED');
    expect(updatedMsViaUpdate?.completedAt).toBeDefined();

    const updatedGoalViaUpdate = await goalRepo.findById(goal.id);
    expect(updatedGoalViaUpdate?.status).toBe('COMPLETED');

    // Cascade status to COMPLETED
    await milestoneRepo.updateStatus(ms.id, 'COMPLETED');
    const updatedMs = await milestoneRepo.findById(ms.id);
    expect(updatedMs?.status).toBe('COMPLETED');
    expect(updatedMs?.completedAt).toBeDefined();

    const updatedGoal = await goalRepo.findById(goal.id);
    expect(updatedGoal?.status).toBe('COMPLETED');
  });

  it('should deactivate a milestone and exclude it from active list', async () => {
    const ms = await milestoneRepo.create({
      title: 'Milestone Descartável',
    });

    await milestoneRepo.deactivate(ms.id);
    const all = await milestoneRepo.findAll();
    expect(all.some(m => m.id === ms.id)).toBe(false);
  });

  it('should find milestones with progress aggregating multi-day sessions for fixed daily and daily goals', async () => {
    const ms = await milestoneRepo.create({
      title: 'Projeto Marrow Desktop',
      categoryId: 'cat_dev',
    });

    const fixedGoal = await goalRepo.createGoal({
      title: 'Codar 1h por dia',
      categoryId: 'cat_dev',
      type: 'FIXED_DAILY',
      targetDurationSec: 3600,
      milestoneId: ms.id,
    });

    // Sessão ontem
    await sessionRepo.save({
      id: 'sess_sqlite_1',
      mission: 'Dev ontem',
      territory: 'TRABALHO_PROFUNDO',
      plannedDurationSec: 3600,
      actualFocusSec: 3600,
      pauseDurationSec: 0,
      shieldEnabled: true,
      status: 'COMPLETED',
      startedAt: '2026-10-21T10:00:00Z',
      date: '2026-10-21',
      goalId: fixedGoal.id,
    });

    // Sessão hoje
    await sessionRepo.save({
      id: 'sess_sqlite_2',
      mission: 'Dev hoje',
      territory: 'TRABALHO_PROFUNDO',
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
    // 1h ontem + 1h hoje = 2h (7200s)
    expect(target!.progress.accumulatedSec).toBe(7200);
    expect(target!.progress.formattedAccumulated).toBe('2h');
    expect(target!.progress.completedGoalsCount).toBe(1);
  });
});