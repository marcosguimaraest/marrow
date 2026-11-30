import type { Session } from './session';

export interface ISessionRepository {
  save(session: Session): Promise<void>;
  findById(id: string): Promise<Session | null>;
  findTodaySessions(date: string): Promise<Session[]>;
  findByGoalIds(goalIds: string[]): Promise<Session[]>;
  findAll(): Promise<Session[]>;
  update(session: Session): Promise<void>;
}
