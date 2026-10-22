import { SqliteSessionRepository } from '../infra/sqlite-session-repository';
import { SqliteCategoryRepository } from '../infra/sqlite-category-repository';
import { SqliteGoalRepository } from '../infra/sqlite-goal-repository';
import { SqliteMilestoneRepository } from '../infra/sqlite-milestone-repository';
import { WebAudioService } from '../infra/web-audio-service';
import { TauriNotificationAdapter } from '../infra/tauri-notification-adapter';
import { TauriWindowManager } from '../infra/tauri-window-adapter';
import { SessionService } from '../services/session-service';
import { createSessionStore } from './session-store';
import { createWindowStore } from './window-store';
import { createDailyStatsStore } from './daily-stats-store';
import { createCategoryStore } from './category-store';
import { createGoalStore } from './goal-store';
import { createMilestoneStore } from './milestone-store';

export const sessionRepository = new SqliteSessionRepository();
export const categoryRepository = new SqliteCategoryRepository();
export const goalRepository = new SqliteGoalRepository(sessionRepository);
export const milestoneRepository = new SqliteMilestoneRepository(goalRepository, sessionRepository);

export const audioService = new WebAudioService();
export const notificationService = new TauriNotificationAdapter();
export const windowManager = new TauriWindowManager();

export const sessionService = new SessionService({
  repository: sessionRepository,
  audioService,
  notificationService,
});

export const sessionStore = createSessionStore(sessionService);
export const windowStore = createWindowStore(windowManager);
export const dailyStatsStore = createDailyStatsStore(sessionRepository);
export const categoryStore = createCategoryStore(categoryRepository);
export const goalStore = createGoalStore(goalRepository);
export const milestoneStore = createMilestoneStore(
  milestoneRepository,
  undefined,
  async () => {
    await goalStore.refresh();
  }
);
