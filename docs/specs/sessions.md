# Especificação: Domínio de Sessões & Persistência SQLite

## 1. Conceito do Domínio
Uma **Sessão** representa um bloco deliberado de atenção consciente.
O objetivo central do Marrow é mapear todo o tempo desperto do usuário, contrastando tempo útil rastreado contra tempo não rastreado (*untracked*).

## 2. Entidade de Domínio: `Session`

```typescript
export type LifeTerritory = 'TRABALHO_PROFUNDO' | 'ESTUDO_LEITURA' | 'CRIACAO_BRUTA' | 'OFFLINE_TOTAL';

export type SessionStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'INTERRUPTED';

export interface Session {
  id: string; // UUID v4
  mission: string; // Descrição da missão/entrega
  territory: LifeTerritory; // Território de vida
  plannedDurationSec: number; // Duração almejada (ex: 45 min = 2700s)
  actualFocusSec: number; // Segundos efetivamente focados
  pauseDurationSec: number; // Segundos gastos em pausa técnica
  shieldEnabled: boolean; // Flag do Escudo do Ganso
  status: SessionStatus;
  startedAt: string; // ISO 8601
  completedAt?: string; // ISO 8601
  date: string; // YYYY-MM-DD (para particionamento diário rápido)
  notes?: string;
}
```

## 3. Schema Relacional SQLite

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  mission TEXT NOT NULL,
  territory TEXT NOT NULL,
  planned_duration_sec INTEGER NOT NULL,
  actual_focus_sec INTEGER NOT NULL DEFAULT 0,
  pause_duration_sec INTEGER NOT NULL DEFAULT 0,
  shield_enabled INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL, -- 'RUNNING', 'PAUSED', 'COMPLETED', 'INTERRUPTED'
  started_at TEXT NOT NULL,
  completed_at TEXT,
  date TEXT NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions (date);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions (status);
CREATE INDEX IF NOT EXISTS idx_sessions_territory ON sessions (territory);
```

## 4. Regras de Negócio e Casos de Uso
1. **Selagem de Stamps a Qualquer Momento:**
   - O usuário pode selar o bloco (`COMPLETED`) a qualquer momento, gravando no SQLite o tempo real cumprido (`actualFocusSec`).
2. **Retomar Sessão Interrompida do Mesmo Dia:**
   - Se uma sessão foi interrompida (`INTERRUPTED`), ela é listada nos *Stamps do Dia*.
   - O usuário pode reabrir e retomar a contagem dessa sessão enquanto ela pertencer ao dia atual (`date == hoje`).
3. **Cálculo Diário:**
   - `totalTrackedToday = sum(actualFocusSec)` para a data corrente.
   - `sessionsCount = count(*)` agrupado por status e território.

## 5. Permissões Tauri 2 (Capabilities)
Para que o frontend se comunique com o SQLite via `@tauri-apps/plugin-sql`, o arquivo `src-tauri/capabilities/default.json` precisa declarar explicitamente as seguintes permissões:
- `sql:default`: Habilita leitura (`SELECT`), carregamento (`load`) e fechamento (`close`).
- `sql:allow-execute`: Habilita escrita e execução de instruções DDL/DML (`CREATE TABLE`, `INSERT`, `UPDATE`, `DELETE`). Sem esta capacidade, comandos `db.execute(...)` falham em tempo de execução no IPC do Tauri com o erro `sql.execute not allowed`.
