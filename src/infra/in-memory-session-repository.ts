import type { Session } from '../domain/session';
import type { ISessionRepository } from '../domain/session-repository';

export class InMemorySessionRepository implements ISessionRepository {
  private sessions: Map<string, Session> = new Map();

  async save(session: Session): Promise<void> {
    this.sessions.set(session.id, { ...session });
  }

  async findById(id: string): Promise<Session | null> {
    const session = this.sessions.get(id);
    if (!session) return null;
    return { ...session };
  }

  async findTodaySessions(date: string): Promise<Session[]> {
    return Array.from(this.sessions.values())
      .filter((s) => s.date === date)
      .map((s) => ({ ...s }));
  }

  async findByGoalIds(goalIds: string[]): Promise<Session[]> {
    const wanted = new Set(goalIds.filter((id) => id.length > 0));
    if (wanted.size === 0) return [];
    return Array.from(this.sessions.values())
      .filter((session) => session.goalId !== undefined && wanted.has(session.goalId))
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
      .map((session) => ({ ...session }));
  }

  async findAll(): Promise<Session[]> {
    return Array.from(this.sessions.values()).map((s) => ({ ...s }));
  }

  async update(session: Session): Promise<void> {
    if (!this.sessions.has(session.id)) {
      throw new Error(`Session with id ${session.id} does not exist`);
    }
    this.sessions.set(session.id, { ...session });
  }
}
