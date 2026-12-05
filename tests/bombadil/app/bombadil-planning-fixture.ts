import { getLocalDateString } from '../../../src/domain/date-utils';
import type { BombadilFixtureDependencies } from './bombadil-fixtures';
import { PLANNING_IDS, PLANNING_LABELS } from './bombadil-planning-ids';

export const PLANNING_FIXTURES = ['planning-categories', 'planning-goals', 'planning-milestones'] as const;
export function isPlanningFixture(name: string) {
  return (PLANNING_FIXTURES as readonly string[]).includes(name);
}

export async function seedPlanningFixture(dependencies: BombadilFixtureDependencies, today: string) {
  const { categoryRepository, goalRepository, milestoneRepository, sessionRepository } = dependencies;
  if (!goalRepository || !milestoneRepository) {
    throw new Error('The planning fixture needs goal and milestone repositories');
  }
  const ids = PLANNING_IDS;
  const labels = PLANNING_LABELS;
  const yesterdayDate = new Date(`${today}T12:00:00`);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateString(yesterdayDate);

  await categoryRepository.createCategory({ id: ids.protectedCategory, name: labels.protectedCategory, icon: 'science' });
  await categoryRepository.createCategory({ id: ids.ledgerCategory, name: labels.ledgerCategory, icon: 'menu_book' });
  await milestoneRepository.create({
    id: ids.milestone, title: labels.milestone, description: 'Descrição inicial',
    targetDate: '2030-12-31', categoryId: 'cat_study',
  });
  await goalRepository.createGoal({
    id: ids.protectedGoal, title: 'Meta que protege sua categoria',
    categoryId: ids.protectedCategory, type: 'CYCLE', targetDurationSec: 3600,
  });
  await goalRepository.createGoal({
    id: ids.cycleGoal, title: labels.cycleGoal, categoryId: 'cat_dev', type: 'CYCLE', targetDurationSec: 2400,
  });
  await goalRepository.createGoal({
    id: ids.fixedGoal, title: labels.fixedGoal,
    categoryId: 'cat_study', type: 'FIXED_DAILY', targetDurationSec: 1800, milestoneId: ids.milestone,
  });
  await goalRepository.createGoal({
    id: ids.historicalGoal, title: 'Meta diária histórica', date: yesterday, categoryId: 'cat_study',
    type: 'DAILY', targetDurationSec: 900, milestoneId: ids.milestone,
  });
  await goalRepository.updateStatus(ids.historicalGoal, 'COMPLETED', new Date(`${yesterday}T13:00:00`).toISOString());

  const rows = [
    { id: ids.ledgerSession, date: today, focus: 150, categoryId: ids.ledgerCategory },
    { id: 'bombadil-fixed-today', date: today, focus: 360, categoryId: 'cat_study', goalId: ids.fixedGoal },
    { id: 'bombadil-fixed-yesterday', date: yesterday, focus: 720, categoryId: 'cat_study', goalId: ids.fixedGoal },
    { id: 'bombadil-cycle-today', date: today, focus: 480, categoryId: 'cat_dev', goalId: ids.cycleGoal },
    { id: 'bombadil-cycle-yesterday', date: yesterday, focus: 600, categoryId: 'cat_dev', goalId: ids.cycleGoal },
    { id: 'bombadil-historical-yesterday', date: yesterday, focus: 180, categoryId: 'cat_study', goalId: ids.historicalGoal },
  ];
  for (const { id, date, focus, categoryId, goalId } of rows) {
    const startedAt = new Date(`${date}T12:00:00`).toISOString();
    const completedAt = new Date(Date.parse(startedAt) + focus * 1000).toISOString();
    await sessionRepository.save({
      id, date, goalId, categoryId, startedAt, completedAt, mission: id, territory: 'ESTUDO_LEITURA',
      status: 'COMPLETED', plannedDurationSec: 1800, actualFocusSec: focus, pauseDurationSec: 0, shieldEnabled: false,
    });
  }
}
