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
