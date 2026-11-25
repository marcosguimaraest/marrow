import {
  categoryRepository,
  categoryStore,
  dailyStatsStore,
  goalRepository,
  goalStore,
  milestoneRepository,
  milestoneStore,
  sessionRepository,
} from '../stores';
import { applyBombadilFixture, isBombadilFixtureName } from './bombadil-fixtures';
import { installBombadilObservation, parseBombadilSearch } from './bombadil-observation';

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

  installBombadilObservation({ fixture });

  document.documentElement.dataset.bombadilReady = '1';
  document.documentElement.dataset.bombadilFixture = fixture;
  return true;
}
