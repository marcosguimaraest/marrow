import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryMilestoneRepository } from './in-memory-milestone-repository';
import { InMemoryGoalRepository } from './in-memory-goal-repository';
import { InMemorySessionRepository } from './in-memory-session-repository';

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
    });

    expect(ms.id).toBeDefined();
    expect(ms.title).toBe('Ler Livro Deep Work');
    expect(ms.status).toBe('ACTIVE');

    const found = await milestoneRepo.findById(ms.id);
    expect(found?.title).toBe('Ler Livro Deep Work');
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