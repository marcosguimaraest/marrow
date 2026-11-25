import { describe, expect, it } from 'vitest';
import { InMemoryCategoryRepository } from '../infra/in-memory-category-repository';
import { InMemorySessionRepository } from '../infra/in-memory-session-repository';
import {
  BOMBADIL_FIXTURE_IDS,
  BOMBADIL_FIXTURES,
  applyBombadilFixture,
  isBombadilFixtureName,
} from './bombadil-fixtures';

const today = '2026-11-25';

function dependencies() {
  return {
    sessionRepository: new InMemorySessionRepository(),
    categoryRepository: new InMemoryCategoryRepository(),
    getCurrentDate: () => today,
  };
}

describe('Bombadil fixtures', () => {
  it('recognizes only the documented fixture names', () => {
    expect(BOMBADIL_FIXTURES).toEqual(['empty', 'interrupted-session', 'session-expiry', 'hub-dense']);
    expect(isBombadilFixtureName('interrupted-session')).toBe(true);
    expect(isBombadilFixtureName('empty')).toBe(true);
    expect(isBombadilFixtureName('random')).toBe(false);
  });

  it('keeps the empty fixture free of sessions', async () => {
    const deps = dependencies();
    await applyBombadilFixture('empty', deps);

    expect(await deps.sessionRepository.findAll()).toEqual([]);
    expect(await deps.categoryRepository.findAll()).toHaveLength(4);
  });

  it('seeds one deterministic same-day interrupted session with accumulated focus', async () => {
    const deps = dependencies();
    await applyBombadilFixture('interrupted-session', deps);

    const sessions = await deps.sessionRepository.findAll();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      id: BOMBADIL_FIXTURE_IDS.interruptedSession,
      status: 'INTERRUPTED',
      date: today,
      plannedDurationSec: 1800,
      actualFocusSec: 600,
      pauseDurationSec: 120,
      categoryId: 'cat_study',
    });
    expect(new Date(sessions[0].startedAt).toISOString()).toBe(sessions[0].startedAt);
    expect(sessions[0].notes).toContain('bombadil');
  });

  it('is idempotent so a reload cannot duplicate fixture records', async () => {
    const deps = dependencies();
    await applyBombadilFixture('interrupted-session', deps);
    await applyBombadilFixture('interrupted-session', deps);

    expect(await deps.sessionRepository.findAll()).toHaveLength(1);
  });

  it('seeds a separate same-day session with ten seconds remaining for real-time expiry', async () => {
    const deps = dependencies();
    await applyBombadilFixture('session-expiry', deps);

    expect(await deps.sessionRepository.findAll()).toEqual([
      expect.objectContaining({
        id: BOMBADIL_FIXTURE_IDS.expirySession,
        date: today,
        status: 'INTERRUPTED',
        plannedDurationSec: 1800,
        actualFocusSec: 1790,
        pauseDurationSec: 120,
      }),
    ]);
  });

  it('rejects an unknown fixture instead of silently running unseeded', async () => {
    await expect(applyBombadilFixture('random' as never, dependencies())).rejects.toThrow(/unknown bombadil fixture/i);
  });
});
