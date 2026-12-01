export const CREATE_SESSIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  mission TEXT NOT NULL,
  territory TEXT NOT NULL,
  planned_duration_sec INTEGER NOT NULL,
  actual_focus_sec INTEGER NOT NULL DEFAULT 0,
  pause_duration_sec INTEGER NOT NULL DEFAULT 0,
  shield_enabled INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  date TEXT NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions (date);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions (status);
CREATE INDEX IF NOT EXISTS idx_sessions_territory ON sessions (territory);
`;

export const CREATE_CATEGORIES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color_token TEXT,
  is_default INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL
);
`;

export const CREATE_SUBACTIVITIES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS subactivities (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL,
  name TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subactivities_category_id ON subactivities (category_id);
`;

export const CREATE_GOALS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'FIXED_DAILY', 'DAILY', 'CYCLE'
  target_duration_sec INTEGER NOT NULL,
  date TEXT, -- YYYY-MM-DD
  cycle_id TEXT,
  milestone_id TEXT,
  color_theme TEXT DEFAULT 'FOREST', -- 'FOREST', 'AMBER', 'TERRACOTTA', 'INK'
  status TEXT DEFAULT 'ACTIVE', -- 'ACTIVE', 'COMPLETED', 'ARCHIVED', 'ABANDONED'
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  completed_local_date TEXT, -- YYYY-MM-DD local da conclusão
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE INDEX IF NOT EXISTS idx_goals_date ON goals (date);
CREATE INDEX IF NOT EXISTS idx_goals_type ON goals (type);
CREATE INDEX IF NOT EXISTS idx_goals_category_id ON goals (category_id);
`;

export const CREATE_MILESTONES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS milestones (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category_id TEXT,
  target_date TEXT, -- YYYY-MM-DD
  color_theme TEXT DEFAULT 'FOREST', -- 'FOREST', 'AMBER', 'TERRACOTTA', 'INK'
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'COMPLETED', 'ARCHIVED', 'ABANDONED'
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  completed_local_date TEXT, -- YYYY-MM-DD local da conclusão
  FOREIGN KEY (category_id) REFERENCES categories(id)
);
`;

/**
 * Cascata atômica de status do marco para as metas filhas.
 *
 * Roda dentro da mesma instrução SQLite que altera `milestones.status`, então
 * o pool do Tauri não precisa (e não consegue) fixar uma conexão entre BEGIN e
 * COMMIT. O `WHEN` e a lista `UPDATE OF status` impedem que edições de
 * metadados disparem a cascata. Durante uma transição explícita, todas as
 * metas vinculadas ativas acompanham o marco, conforme o ADR 0007; metas
 * desativadas (soft-deleted) não são tocadas.
 */
export const CREATE_MILESTONE_STATUS_CASCADE_TRIGGER_SQL = `
CREATE TRIGGER IF NOT EXISTS trg_milestone_status_cascade
AFTER UPDATE OF status ON milestones
WHEN OLD.status IS NOT NEW.status
BEGIN
  UPDATE goals
  SET status = NEW.status,
      completed_at = CASE WHEN NEW.status = 'COMPLETED' THEN NEW.completed_at ELSE NULL END,
      completed_local_date = CASE WHEN NEW.status = 'COMPLETED' THEN NEW.completed_local_date ELSE NULL END
  WHERE milestone_id = NEW.id
    AND COALESCE(is_active, 1) != 0;
END;
`;
