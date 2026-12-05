import {
  categoryRepository,
  categoryStore,
  dailyStatsStore,
  goalRepository,
  goalStore,
  milestoneRepository,
  milestoneStore,
  sessionRepository,
} from '../../../src/stores';
import { applyBombadilFixture, isBombadilFixtureName } from './bombadil-fixtures';
import { installBombadilObservation, parseBombadilSearch, type PlanningRecords } from './bombadil-observation';
import { isPlanningFixture } from './bombadil-planning-fixture';
import { PLANNING_IDS } from './bombadil-planning-ids';

async function observePlanningRecords(): Promise<() => PlanningRecords> {
  let records: PlanningRecords = { ledgerCategory: null, fixedGoal: null, historicalGoal: null, milestone: null };
  let revision = 0;
  const refresh = async () => {
    const current = ++revision;
    const [ledgerCategory, fixedGoal, historicalGoal, milestone] = await Promise.all([
      categoryRepository.findById(PLANNING_IDS.ledgerCategory),
      goalRepository.findById(PLANNING_IDS.fixedGoal),
      goalRepository.findById(PLANNING_IDS.historicalGoal),
      milestoneRepository.findById(PLANNING_IDS.milestone),
    ]);
    if (current === revision) records = { ledgerCategory, fixedGoal, historicalGoal, milestone };
  };
  await refresh();
  categoryStore.subscribe(() => void refresh());
  goalStore.subscribe(() => void refresh());
  milestoneStore.subscribe(() => void refresh());
  return () => records;
}

/**
 * Test-only entry point used exclusively by the `bombadil` Vite build mode.
 * It seeds an isolated fixture, refreshes the stores, and exposes a frozen,
 * read-only observation API for Bombadil extractors.
 */
export async function installBombadilHarness(): Promise<boolean> {
  const options = parseBombadilSearch(window.location.search);
  if (!options.enabled) return false;

  const fixture = options.fixture ?? 'empty';
  if (!isBombadilFixtureName(fixture)) {
    throw new Error(`Unknown Bombadil fixture: ${fixture}`);
  }

  await applyBombadilFixture(fixture, { sessionRepository, categoryRepository, goalRepository, milestoneRepository });
  await categoryStore.init();
  await dailyStatsStore.refresh();
  await goalStore.refresh();
  await milestoneStore.refresh();

  const planningRecords = isPlanningFixture(fixture) ? await observePlanningRecords() : undefined;
  installBombadilObservation({ fixture, planningRecords });

  document.documentElement.dataset.bombadilReady = '1';
  document.documentElement.dataset.bombadilFixture = fixture;
  return true;
}
