import type { INotificationService } from '../domain/notification-service';

export class TauriNotificationAdapter implements INotificationService {
  private isTauri: boolean = false;

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  async notify(title: string, body: string): Promise<void> {
    if (this.isTauri) {
      try {
        const { isPermissionGranted, requestPermission, sendNotification } =
          await import('@tauri-apps/plugin-notification');

        let permitted = await isPermissionGranted();
        if (!permitted) {
          const permission = await requestPermission();
          permitted = permission === 'granted';
        }

        if (permitted) {
          sendNotification({ title, body });
          return;
        }
      } catch (err) {
        console.warn('Tauri notification error:', err);
      }
    }

    // Web fallback
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            new Notification(title, { body });
          }
        });
      }
    }
  }
}
