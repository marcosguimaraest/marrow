import { SqliteSessionRepository } from '../infra/sqlite-session-repository';
import { SqliteCategoryRepository } from '../infra/sqlite-category-repository';
import { SqliteGoalRepository } from '../infra/sqlite-goal-repository';
import { SqliteMilestoneRepository } from '../infra/sqlite-milestone-repository';
import { WebAudioService } from '../infra/web-audio-service';
import { TauriNotificationAdapter } from '../infra/tauri-notification-adapter';
import { TauriWindowManager } from '../infra/tauri-window-adapter';
import { TauriTaskbarWidgetAdapter } from '../infra/tauri-taskbar-widget-adapter';
import { LocalStorageTaskbarWidgetPreferences } from '../infra/local-storage-taskbar-widget-preferences';
import { SessionService } from '../services/session-service';
import { createSessionStore } from './session-store';
import { createWindowStore } from './window-store';
import { createDailyStatsStore } from './daily-stats-store';
import { createCategoryStore } from './category-store';
import { createGoalStore } from './goal-store';
import { createMilestoneStore } from './milestone-store';
import { createTaskbarWidgetPreferencesStore } from './taskbar-widget-preferences-store';
import { createTaskbarWidgetPublisher } from './taskbar-widget-publisher';

export const sessionRepository = new SqliteSessionRepository();
export const categoryRepository = new SqliteCategoryRepository();
export const goalRepository = new SqliteGoalRepository(sessionRepository);
export const milestoneRepository = new SqliteMilestoneRepository(goalRepository, sessionRepository);

export const audioService = new WebAudioService();
export const notificationService = new TauriNotificationAdapter();
export const windowManager = new TauriWindowManager();
export const windowStore = createWindowStore(windowManager);

const handleSessionEnd = async () => {
  await dailyStatsStore.refresh();
  await goalStore.refresh();
  await milestoneStore.refresh();
  await windowStore.toHub();
};

export const sessionService = new SessionService({
  repository: sessionRepository,
  audioService,
  notificationService,
  onSessionCompleted: handleSessionEnd,
});

export const sessionStore = createSessionStore(sessionService, handleSessionEnd);
export const dailyStatsStore = createDailyStatsStore(sessionRepository, categoryRepository);
export const categoryStore = createCategoryStore(
  categoryRepository,
  async () => {
    await dailyStatsStore.refresh();
  }
);
export const goalStore = createGoalStore(
  goalRepository,
  undefined,
  async () => {
    await milestoneStore.refresh();
  }
);
export const milestoneStore = createMilestoneStore(
  milestoneRepository,
  undefined,
  async () => {
    await goalStore.refresh();
  }
);

export const taskbarWidgetAdapter = new TauriTaskbarWidgetAdapter();
export const taskbarWidgetPreferencesStore = createTaskbarWidgetPreferencesStore(
  new LocalStorageTaskbarWidgetPreferences()
);
// One view-independent publisher for the minimized focus widget. It reads the
// shared stores and hands a single payload to the native adapter.
export const taskbarWidgetPublisher = createTaskbarWidgetPublisher({
  sessionStore,
  goalStore,
  milestoneStore,
  goalRepository,
  milestoneRepository,
  preferencesStore: taskbarWidgetPreferencesStore,
  adapter: taskbarWidgetAdapter,
});
taskbarWidgetPublisher.start();
