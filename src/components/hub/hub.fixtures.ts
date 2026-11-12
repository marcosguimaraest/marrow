import { calculateGoalProgress, type Goal, type GoalProgress, type GoalWithProgress } from '../../domain/goal';
import { calculateMilestoneProgress, type Milestone, type MilestoneProgress, type MilestoneWithProgress } from '../../domain/milestone';

export function goalFixture(goal: Partial<Goal> = {}, progress: Partial<GoalProgress> = {}): GoalWithProgress {
  const entity: Goal = {
    id: 'goal-code', title: 'Construir o Marrow', description: 'Um bloco de trabalho deliberado.',
    categoryId: 'cat-dev', type: 'CYCLE', targetDurationSec: 3600,
    colorTheme: 'FOREST', status: 'ACTIVE', isActive: true, createdAt: '2026-11-12T12:00:00Z', ...goal,
  };
  return { goal: entity, progress: { ...calculateGoalProgress(entity, []), ...progress } };
}

export function milestoneFixture(
  milestone: Partial<Milestone> = {}, linkedGoals: GoalWithProgress[] = [], progress: Partial<MilestoneProgress> = {},
): MilestoneWithProgress {
  const entity: Milestone = {
    id: 'milestone-launch', title: 'Lançar a nova versão', description: 'Trabalho que atravessa vários dias.',
    categoryId: 'cat-dev', colorTheme: 'FOREST', targetDate: '2026-11-20',
    status: 'ACTIVE', isActive: true, createdAt: '2026-11-12T12:00:00Z', ...milestone,
  };
  return { milestone: entity, progress: { ...calculateMilestoneProgress(entity, linkedGoals), ...progress }, linkedGoals };
}

export const categoryFixtures = [
  { id: 'cat-dev', name: 'CÓDIGO & DEV', icon: 'terminal', createdAt: '2026-11-12T12:00:00Z' },
];
