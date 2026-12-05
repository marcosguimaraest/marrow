import type { ISessionRepository } from '../../../src/domain/session-repository';
import type { ICategoryRepository } from '../../../src/domain/category-repository';
import type { IGoalRepository } from '../../../src/domain/goal-repository';
import type { IMilestoneRepository } from '../../../src/domain/milestone-repository';
import type { Session } from '../../../src/domain/session';
import { getLocalDateString } from '../../../src/domain/date-utils';
import { isPlanningFixture, PLANNING_FIXTURES, seedPlanningFixture } from './bombadil-planning-fixture';

export const BOMBADIL_FIXTURES = ['empty', 'interrupted-session', 'session-expiry', 'hub-dense', ...PLANNING_FIXTURES] as const;
export type BombadilFixtureName = (typeof BOMBADIL_FIXTURES)[number];

export const BOMBADIL_FIXTURE_IDS = {
  interruptedSession: 'bombadil-interrupted-1',
  expirySession: 'bombadil-expiry-1',
} as const;

export interface BombadilFixtureDependencies {
  sessionRepository: ISessionRepository;
  categoryRepository: ICategoryRepository;
  goalRepository?: IGoalRepository;
  milestoneRepository?: IMilestoneRepository;
  getCurrentDate?: () => string;
}

export function isBombadilFixtureName(value: string): value is BombadilFixtureName {
  return (BOMBADIL_FIXTURES as readonly string[]).includes(value);
}

/**
 * Seeds the minimum deterministic state needed by the Bombadil harness.
 * Records use stable ids and are updated when present, so reloads stay idempotent.
 */
export async function applyBombadilFixture(
  name: BombadilFixtureName,
  dependencies: BombadilFixtureDependencies
): Promise<void> {
  if (!isBombadilFixtureName(name)) {
    throw new Error(`Unknown Bombadil fixture: ${String(name)}`);
  }

  await dependencies.categoryRepository.init();
  if (name === 'empty') return;

  const today = dependencies.getCurrentDate?.() ?? getLocalDateString();
  if (name === 'hub-dense') {
    await seedDenseHub(dependencies, today);
    return;
  }
  if (isPlanningFixture(name)) {
    await seedPlanningFixture(dependencies, today);
    return;
  }

  const startedAt = new Date(`${today}T12:00:00`).toISOString();
  const completedAt = new Date(`${today}T12:10:00`).toISOString();

  const expiry = name === 'session-expiry';
  const session: Session = {
    id: expiry ? BOMBADIL_FIXTURE_IDS.expirySession : BOMBADIL_FIXTURE_IDS.interruptedSession,
    mission: expiry ? 'Bombadil fixture: expiração' : 'Bombadil fixture: sessão interrompida',
    territory: 'ESTUDO_LEITURA',
    plannedDurationSec: 1800,
    actualFocusSec: expiry ? 1790 : 600,
    pauseDurationSec: 120,
    shieldEnabled: true,
    status: 'INTERRUPTED',
    startedAt,
    completedAt,
    date: today,
    notes: 'Seeded by the bombadil interrupted-session fixture',
    categoryId: 'cat_study',
  };

  const existing = await dependencies.sessionRepository.findById(session.id);
  if (existing) {
    await dependencies.sessionRepository.update(session);
  } else {
    await dependencies.sessionRepository.save(session);
  }
}

async function seedDenseHub(dependencies: BombadilFixtureDependencies, today: string): Promise<void> {
  const { categoryRepository, goalRepository, milestoneRepository, sessionRepository } = dependencies;
  if (!goalRepository || !milestoneRepository) {
    throw new Error('The dense Hub fixture needs goal and milestone repositories');
  }

  for (let index = 0; index < 24; index++) {
    const categoryId = `bombadil-hub-category-${index}`;
    await categoryRepository.createCategory({ id: categoryId, name: `Categoria de painel ${index}`, icon: 'folder' });
    const startedAt = new Date(`${today}T12:${String(index).padStart(2, '0')}:00`).toISOString();
    await sessionRepository.save({
      id: `bombadil-hub-session-${index}`,
      mission: `Histórico de teste ${index}`,
      territory: 'ESTUDO_LEITURA',
      plannedDurationSec: 1800,
      actualFocusSec: 60 + index,
      pauseDurationSec: 0,
      shieldEnabled: false,
      status: 'COMPLETED',
      startedAt,
      completedAt: startedAt,
      date: today,
      categoryId,
    });
  }

  for (let index = 0; index < 8; index++) {
    await milestoneRepository.create({ id: `bombadil-hub-milestone-${index}`, title: `Marco de painel ${index}`, categoryId: 'cat_study' });
  }
  for (let index = 0; index < 36; index++) {
    await goalRepository.createGoal({
      id: `bombadil-hub-goal-${index}`,
      title: `Meta de painel ${index}`,
      description: 'Conteúdo de fixture para verificar o alcance dos cartões.',
      categoryId: 'cat_study',
      type: index < 12 ? 'CYCLE' : 'FIXED_DAILY',
      targetDurationSec: 3600,
      milestoneId: index < 12 ? 'bombadil-hub-milestone-0' : undefined,
    });
  }
}
