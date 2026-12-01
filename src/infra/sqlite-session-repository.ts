import type { Session, LifeTerritory, SessionStatus } from '../domain/session';
import type { ISessionRepository } from '../domain/session-repository';
import { CREATE_SESSIONS_TABLE_SQL } from './sqlite-schema';
import { getLocalDateString } from '../domain/date-utils';

/**
 * Chave da migração única que separa as partições locais confiáveis das datas
 * legadas gravadas em UTC. Uma vez aplicada, nenhuma sessão volta a ter a data
 * recalculada no fuso corrente — inclusive após viagens/mudança de fuso.
 */
const SESSION_DATE_MIGRATION_KEY = 'sessions.local-date-partitions.v1';
const FALLBACK_DATE_MIGRATION_STORAGE_KEY = 'marrow_sessions_date_partition_migration_v1';

const CREATE_SESSION_MIGRATIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS marrow_migrations (
  key TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);`;

/**
 * A versão anterior gravava sempre a data civil de UTC. Só um registro que
 * ainda carrega exatamente essa assinatura (date === dia UTC) pode ser
 * atribuído ao bug antigo. Registros locais corretos já divergem do dia UTC e
 * nunca devem ser recalculados.
 */
function deriveLegacyReconciledDate(storedDate: string, startedAt: string): string | null {
  if (!startedAt) return null;
  const started = new Date(startedAt);
  if (Number.isNaN(started.getTime())) return null;

  const utcDate = started.toISOString().slice(0, 10);
  if (storedDate !== utcDate) return null;

  const localDate = getLocalDateString(started);
  return localDate === storedDate ? null : localDate;
}

function isGoalLinked(goalId: string | null | undefined): boolean {
  return typeof goalId === 'string' && goalId.length > 0;
}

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
  category_id?: string | null;
  subactivity_id?: string | null;
  goal_id?: string | null;
}

export class SqliteSessionRepository implements ISessionRepository {
  private dbPromise: Promise<any> | null = null;
  private isTauri: boolean = false;
  private memoryFallback: Map<string, Session> = new Map();
  private fallbackDateMigrationApplied = false;

  constructor(private readonly openDatabase?: () => Promise<any>) {
    this.isTauri = !!openDatabase || (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window);
  }

  private async getDb(): Promise<any> {
    if (!this.isTauri) {
      return null;
    }
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        try {
          const db = this.openDatabase
            ? await this.openDatabase()
            : await (await import('@tauri-apps/plugin-sql')).default.load('sqlite:marrow.db');
          await db.execute(CREATE_SESSIONS_TABLE_SQL);
          await this.migrateSchema(db);
          await this.reconcileDates(db);
          return db;
        } catch (err) {
          this.dbPromise = null;
          throw err;
        }
      })();
    }
    return this.dbPromise;
  }

  private async migrateSchema(db: any): Promise<void> {
    const tableInfo: Array<{ name: string }> = await db.select('PRAGMA table_info(sessions)');
    const existingColumns = new Set(tableInfo.map((col) => col.name));

    if (!existingColumns.has('category_id')) {
      await db.execute('ALTER TABLE sessions ADD COLUMN category_id TEXT');
    }
    if (!existingColumns.has('subactivity_id')) {
      await db.execute('ALTER TABLE sessions ADD COLUMN subactivity_id TEXT');
    }
    if (!existingColumns.has('goal_id')) {
      await db.execute('ALTER TABLE sessions ADD COLUMN goal_id TEXT');
    }

    await db.execute('CREATE INDEX IF NOT EXISTS idx_sessions_category_id ON sessions (category_id)');
    await db.execute('CREATE INDEX IF NOT EXISTS idx_sessions_goal_id ON sessions (goal_id)');

    // Backfill legacy sessions
    await db.execute("UPDATE sessions SET category_id = 'cat_dev' WHERE category_id IS NULL AND territory = 'TRABALHO_PROFUNDO'");
    await db.execute("UPDATE sessions SET category_id = 'cat_study' WHERE category_id IS NULL AND territory = 'ESTUDO_LEITURA'");
    await db.execute("UPDATE sessions SET category_id = 'cat_writing' WHERE category_id IS NULL AND territory = 'CRIACAO_BRUTA'");
    await db.execute("UPDATE sessions SET category_id = 'cat_journal' WHERE category_id IS NULL AND territory = 'OFFLINE_TOTAL'");
  }

  async save(session: Session): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      const sessions = this.accessFallback();
      sessions.set(session.id, { ...session });
      this.persistFallbackSessions(sessions);
      return;
    }

    await db.execute(
      `INSERT INTO sessions (
        id, mission, territory, planned_duration_sec, actual_focus_sec,
        pause_duration_sec, shield_enabled, status, started_at, completed_at, date, notes,
        category_id, subactivity_id, goal_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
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
        session.categoryId ?? null,
        session.subactivityId ?? null,
        session.goalId ?? null,
      ]
    );
  }

  async findById(id: string): Promise<Session | null> {
    const db = await this.getDb();
    if (!db) {
      return this.accessFallback().get(id) ?? null;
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
      return Array.from(this.accessFallback().values()).filter((s) => s.date === date);
    }

    const rows: SqliteRow[] = await db.select(
      'SELECT * FROM sessions WHERE date = $1 ORDER BY started_at ASC',
      [date]
    );
    return rows.map((r) => this.mapRowToSession(r));
  }

  async findByGoalIds(goalIds: string[]): Promise<Session[]> {
    const ids = Array.from(new Set(goalIds.filter((id) => id.length > 0)));
    if (ids.length === 0) return [];

    const db = await this.getDb();
    if (!db) {
      const wanted = new Set(ids);
      return Array.from(this.accessFallback().values())
        .filter((session) => session.goalId !== undefined && wanted.has(session.goalId))
        .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
        .map((session) => ({ ...session }));
    }

    const rows: SqliteRow[] = [];
    for (let offset = 0; offset < ids.length; offset += 500) {
      const chunk = ids.slice(offset, offset + 500);
      const placeholders = chunk.map((_, index) => `$${index + 1}`).join(', ');
      const chunkRows: SqliteRow[] = await db.select(
        `SELECT * FROM sessions WHERE goal_id IN (${placeholders}) ORDER BY started_at ASC`,
        chunk
      );
      rows.push(...chunkRows);
    }

    return rows
      .sort((a, b) => a.started_at.localeCompare(b.started_at))
      .map((row) => this.mapRowToSession(row));
  }

  async findAll(): Promise<Session[]> {
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.accessFallback().values()).map((s) => ({ ...s }));
    }

    const rows: SqliteRow[] = await db.select(
      'SELECT * FROM sessions ORDER BY started_at ASC'
    );
    return rows.map((r) => this.mapRowToSession(r));
  }

  async update(session: Session): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      const sessions = this.accessFallback();
      const stored = sessions.get(session.id);
      // O UPDATE nativo não toca em `date`: o fallback espelha esse contrato,
      // preservando a partição reconciliada já gravada enquanto aplica as
      // mudanças legítimas recebidas (foco, notas, status etc.).
      sessions.set(session.id, stored ? { ...session, date: stored.date } : { ...session });
      this.persistFallbackSessions(sessions);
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
        notes = $9,
        category_id = $10,
        subactivity_id = $11,
        goal_id = $12
      WHERE id = $13`,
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
        session.categoryId ?? null,
        session.subactivityId ?? null,
        session.goalId ?? null,
        session.id,
      ]
    );
  }

  /**
   * Migração única das datas legadas gravadas em UTC (ADR 0004).
   *
   * Sessões novas já nascem com a partição civil local correta e não são
   * tocadas. Só registros que ainda têm a assinatura do bug antigo
   * (`date === dia UTC` e dia local diferente) são corrigidos uma vez. Sessões
   * com `goal_id` são sempre preservadas: o vínculo com metas nasceu junto com
   * as partições locais, então a data delas nunca é assinatura do bug. Depois
   * disso a migração é marcada como aplicada e nenhum restart/mudança de fuso
   * volta a recalcular as datas.
   *
   * No fallback de navegador (sem SQLite) a mesma migração é disparada sob
   * demanda por `accessFallback` na primeira leitura/escrita, pois
   * `reconcileDates` não é chamado pelo caminho Tauri nesse ambiente.
   *
   * Limite intencional: o fuso original de um registro legado arbitrário não é
   * recuperável. A correção usa o fuso da máquina no momento da migração; se o
   * usuário já tiver trocado de fuso antes da primeira execução desta versão,
   * registros ambíguos (cuja data antiga coincidia com o dia UTC) podem ser
   * atribuídos ao fuso atual. Histórico de foco nunca é descartado.
   */
  async reconcileDates(db?: any): Promise<number> {
    if (db) {
      await db.execute(CREATE_SESSION_MIGRATIONS_TABLE_SQL);
      const marker: Array<{ key: string }> = await db.select(
        'SELECT key FROM marrow_migrations WHERE key = $1 LIMIT 1',
        [SESSION_DATE_MIGRATION_KEY]
      );
      if (marker && marker.length > 0) return 0;

      const rows: Array<{ id: string; started_at: string; date: string; goal_id?: string | null }> =
        await db.select('SELECT id, started_at, date, goal_id FROM sessions');
      let updatedCount = 0;
      for (const row of rows) {
        // O vínculo com meta nasceu junto com as partições locais (dcaf93c), então
        // uma sessão com goal_id já era gravada no dia civil local correto e nunca
        // deve ser reatribuída pelo reparo histórico de datas UTC.
        if (isGoalLinked(row.goal_id)) continue;
        const expectedLocalDate = deriveLegacyReconciledDate(row.date, row.started_at);
        if (expectedLocalDate) {
          await db.execute('UPDATE sessions SET date = $1 WHERE id = $2', [
            expectedLocalDate,
            row.id,
          ]);
          updatedCount++;
        }
      }
      await db.execute(
        'INSERT OR IGNORE INTO marrow_migrations (key, applied_at) VALUES ($1, $2)',
        [SESSION_DATE_MIGRATION_KEY, new Date().toISOString()]
      );
      return updatedCount;
    }

    if (this.isFallbackDateMigrationApplied()) return 0;
    const sessions = this.readFallbackSessions();
    const updatedCount = this.migrateFallbackSessions(sessions);
    this.memoryFallback = sessions;
    if (updatedCount > 0) {
      this.persistFallbackSessions(sessions);
    }
    this.markFallbackDateMigrationApplied();
    return updatedCount;
  }

  /**
   * Ponto único do fallback de navegador: carrega o armazenamento preservando o
   * cache em memória, roda a migração única de datas e registra o marcador ANTES
   * de qualquer mutação. Assim toda leitura/escrita enxerga os mesmos registros,
   * uma sessão nova nunca é redatada numa reabertura e nada é apagado por uma
   * instância que só conhecia parte do histórico.
   */
  private accessFallback(): Map<string, Session> {
    const sessions = this.readFallbackSessions();
    if (!this.isFallbackDateMigrationApplied()) {
      const reconciled = this.migrateFallbackSessions(sessions);
      if (reconciled > 0) {
        this.persistFallbackSessions(sessions);
      }
      this.markFallbackDateMigrationApplied();
    }
    this.memoryFallback = sessions;
    return sessions;
  }

  private readFallbackSessions(): Map<string, Session> {
    const sessions = new Map(this.memoryFallback);
    if (typeof localStorage === 'undefined') return sessions;
    try {
      const item = localStorage.getItem('marrow_sessions_backup');
      if (item) {
        const arr: Session[] = JSON.parse(item);
        // Mescla por id (o último registro vence) e mantém gravações só em
        // memória quando o armazenamento falhou.
        arr.forEach((session) => sessions.set(session.id, session));
      }
    } catch {
      // Armazenamento indisponível: o cache em memória continua servindo.
    }
    return sessions;
  }

  private migrateFallbackSessions(sessions: Map<string, Session>): number {
    let updatedCount = 0;
    for (const [id, session] of sessions) {
      // Sessões vinculadas a metas já nasceram com partição local (dcaf93c) e
      // estão imunes ao reparo histórico.
      if (isGoalLinked(session.goalId)) continue;
      const expectedLocalDate = deriveLegacyReconciledDate(session.date, session.startedAt);
      if (expectedLocalDate) {
        sessions.set(id, { ...session, date: expectedLocalDate });
        updatedCount++;
      }
    }
    return updatedCount;
  }

  private persistFallbackSessions(sessions: Map<string, Session>): void {
    if (typeof localStorage === 'undefined') return;
    try {
      // Relê imediatamente antes de gravar e mescla por id: registros que outra
      // instância concorrente acabou de gravar permanecem no armazenamento.
      const merged = new Map<string, Session>();
      const item = localStorage.getItem('marrow_sessions_backup');
      if (item) {
        const arr: Session[] = JSON.parse(item);
        arr.forEach((session) => merged.set(session.id, session));
      }
      for (const [id, session] of sessions) {
        merged.set(id, session);
      }
      localStorage.setItem('marrow_sessions_backup', JSON.stringify(Array.from(merged.values())));
    } catch {
      // Falha de escrita não interrompe a operação (contrato existente).
    }
  }

  private isFallbackDateMigrationApplied(): boolean {
    if (this.fallbackDateMigrationApplied) return true;
    if (typeof localStorage === 'undefined') return false;
    try {
      return localStorage.getItem(FALLBACK_DATE_MIGRATION_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private markFallbackDateMigrationApplied(): void {
    this.fallbackDateMigrationApplied = true;
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(FALLBACK_DATE_MIGRATION_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  }

  private mapRowToSession(row: SqliteRow): Session {
    let categoryId = row.category_id ?? undefined;
    if (!categoryId && row.territory) {
      if (row.territory === 'TRABALHO_PROFUNDO') categoryId = 'cat_dev';
      else if (row.territory === 'ESTUDO_LEITURA') categoryId = 'cat_study';
      else if (row.territory === 'CRIACAO_BRUTA') categoryId = 'cat_writing';
      else if (row.territory === 'OFFLINE_TOTAL') categoryId = 'cat_journal';
    }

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
      categoryId,
      subactivityId: row.subactivity_id ?? undefined,
      goalId: row.goal_id ?? undefined,
    };
  }
}
