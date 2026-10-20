import type { Session, LifeTerritory, SessionStatus } from '../domain/session';
import type { ISessionRepository } from '../domain/session-repository';
import { CREATE_SESSIONS_TABLE_SQL } from './sqlite-schema';

interface SqliteRow {
  id: string;
  mission: string;
  territory: string;
  planned_duration_sec: number;
  actual_focus_sec: number;
  pause_duration_sec: number;
  shield_enabled: number;
  status: string;
  started_at: string;
  completed_at: string | null;
  date: string;
  notes: string | null;
}

export class SqliteSessionRepository implements ISessionRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryFallback: Map<string, Session> = new Map();

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async getDb(): Promise<any> {
    if (!this.isTauri) {
      return null;
    }
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        const Database = (await import('@tauri-apps/plugin-sql')).default;
        const db = await Database.load('sqlite:marrow.db');
        await db.execute(CREATE_SESSIONS_TABLE_SQL);
        return db;
      })();
    }
    return this.dbPromise;
  }

  async save(session: Session): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryFallback.set(session.id, { ...session });
      this.saveToLocalStorage();
      return;
    }

    await db.execute(
      `INSERT INTO sessions (
        id, mission, territory, planned_duration_sec, actual_focus_sec,
        pause_duration_sec, shield_enabled, status, started_at, completed_at, date, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        session.id,
        session.mission,
        session.territory,
        session.plannedDurationSec,
        session.actualFocusSec,
        session.pauseDurationSec,
        session.shieldEnabled ? 1 : 0,
        session.status,
        session.startedAt,
        session.completedAt ?? null,
        session.date,
        session.notes ?? null,
      ]
    );
  }

  async findById(id: string): Promise<Session | null> {
    const db = await this.getDb();
    if (!db) {
      this.loadFromLocalStorage();
      return this.memoryFallback.get(id) ?? null;
    }

    const rows: SqliteRow[] = await db.select(
      'SELECT * FROM sessions WHERE id = $1 LIMIT 1',
      [id]
    );
    if (!rows || rows.length === 0) return null;
    return this.mapRowToSession(rows[0]);
  }

  async findTodaySessions(date: string): Promise<Session[]> {
    const db = await this.getDb();
    if (!db) {
      this.loadFromLocalStorage();
      return Array.from(this.memoryFallback.values()).filter((s) => s.date === date);
    }

    const rows: SqliteRow[] = await db.select(
      'SELECT * FROM sessions WHERE date = $1 ORDER BY started_at ASC',
      [date]
    );
    return rows.map((r) => this.mapRowToSession(r));
  }

  async update(session: Session): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryFallback.set(session.id, { ...session });
      this.saveToLocalStorage();
      return;
    }

    await db.execute(
      `UPDATE sessions SET
        mission = $1,
        territory = $2,
        planned_duration_sec = $3,
        actual_focus_sec = $4,
        pause_duration_sec = $5,
        shield_enabled = $6,
        status = $7,
        completed_at = $8,
        notes = $9
      WHERE id = $10`,
      [
        session.mission,
        session.territory,
        session.plannedDurationSec,
        session.actualFocusSec,
        session.pauseDurationSec,
        session.shieldEnabled ? 1 : 0,
        session.status,
        session.completedAt ?? null,
        session.notes ?? null,
        session.id,
      ]
    );
  }

  private mapRowToSession(row: SqliteRow): Session {
    return {
      id: row.id,
      mission: row.mission,
      territory: row.territory as LifeTerritory,
      plannedDurationSec: row.planned_duration_sec,
      actualFocusSec: row.actual_focus_sec,
      pauseDurationSec: row.pause_duration_sec,
      shieldEnabled: row.shield_enabled === 1,
      status: row.status as SessionStatus,
      startedAt: row.started_at,
      completedAt: row.completed_at ?? undefined,
      date: row.date,
      notes: row.notes ?? undefined,
    };
  }

  private saveToLocalStorage(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        const arr = Array.from(this.memoryFallback.values());
        localStorage.setItem('marrow_sessions_backup', JSON.stringify(arr));
      } catch {
        // ignore
      }
    }
  }

  private loadFromLocalStorage(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        const item = localStorage.getItem('marrow_sessions_backup');
        if (item) {
          const arr: Session[] = JSON.parse(item);
          arr.forEach((s) => this.memoryFallback.set(s.id, s));
        }
      } catch {
        // ignore
      }
    }
  }
}
