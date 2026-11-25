import type { ISessionRepository } from '../domain/session-repository';
import type { ICategoryRepository } from '../domain/category-repository';
import type { Session } from '../domain/session';
import { getLocalDateString } from '../domain/date-utils';

export const BOMBADIL_FIXTURES = ['empty', 'interrupted-session', 'session-expiry'] as const;
export type BombadilFixtureName = (typeof BOMBADIL_FIXTURES)[number];

export const BOMBADIL_FIXTURE_IDS = {
  interruptedSession: 'bombadil-interrupted-1',
  expirySession: 'bombadil-expiry-1',
} as const;

export interface BombadilFixtureDependencies {
  sessionRepository: ISessionRepository;
  categoryRepository: ICategoryRepository;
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
