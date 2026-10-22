import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteMilestoneRepository } from './sqlite-milestone-repository';
import { InMemoryGoalRepository } from './in-memory-goal-repository';
import { InMemorySessionRepository } from './in-memory-session-repository';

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
});