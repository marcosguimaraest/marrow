import { SqliteSessionRepository } from '../infra/sqlite-session-repository';
import { WebAudioService } from '../infra/web-audio-service';
import { TauriNotificationAdapter } from '../infra/tauri-notification-adapter';
import { TauriWindowManager } from '../infra/tauri-window-adapter';
import { SessionService } from '../services/session-service';
import { createSessionStore } from './session-store';
import { createWindowStore } from './window-store';
import { createDailyStatsStore } from './daily-stats-store';

export const sessionRepository = new SqliteSessionRepository();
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
