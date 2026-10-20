export interface INotificationService {
  notify(title: string, body: string): Promise<void>;
}
