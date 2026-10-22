# Especificação: Domínio de Metas (Goals)

## 1. Conceito do Domínio
O **Sistema de Metas** permite que o usuário firme compromissos deliberados de tempo e entregas, organizados em três horizontes temporais:
1. `FIXED_DAILY` (Fixa Diária): Compromisso recorrente diário (ex.: 1h 30m de código todo dia) cujo progresso reinicia a cada novo dia local às 00:00.
2. `DAILY` (Só Hoje): Meta pontual estabelecida especificamente para um dia de trabalho.
3. `CYCLE` (Ciclo Semanal / Longo Prazo): Meta de entrega acumulativa com escopo de múltiplos dias (ex.: 10h no Ciclo 08).

## 2. Entidade de Domínio: `Goal`

```typescript
export type GoalType = 'FIXED_DAILY' | 'DAILY' | 'CYCLE';

export interface Goal {
  id: string;
  title: string;
  description?: string;
  categoryId: string;
  type: GoalType;
  targetDurationSec: number;
  date?: string; // YYYY-MM-DD para DAILY
  cycleId?: string; // para CYCLE
  createdAt: string;
  completedAt?: string;
}

export interface GoalProgress {
  goalId: string;
  accumulatedSec: number;
  targetDurationSec: number;
  percentage: number;
  isCompleted: boolean;
  statusText: 'NÃO INICIADA' | 'EM ANDAMENTO' | '100% CONCLUÍDA';
  formattedAccumulated: string;
  formattedTarget: string;
  formattedProgress: string;
}
```

## 3. Schema Relacional SQLite

```sql
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'FIXED_DAILY', 'DAILY', 'CYCLE'
  target_duration_sec INTEGER NOT NULL,
  date TEXT, -- YYYY-MM-DD
  cycle_id TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE INDEX IF NOT EXISTS idx_goals_date ON goals (date);
CREATE INDEX IF NOT EXISTS idx_goals_type ON goals (type);
CREATE INDEX IF NOT EXISTS idx_goals_category_id ON goals (category_id);
```

## 4. Regras de Negócio e Cálculo de Progresso
- **Atribuição Estrita por Sessão:** Uma meta acumula tempo quando uma sessão é disparada apontando para seu `goal_id`.
- **Cálculo de Progresso Diário:**
  - Para metas `FIXED_DAILY`, soma-se o `actual_focus_sec` das sessões associadas ocorridas na data informada.
  - Para metas `DAILY`, soma-se o `actual_focus_sec` das sessões associadas na data da meta.
  - Para metas `CYCLE`, soma-se o tempo acumulado no ciclo.
- **Percentual e Status:**
  - `percentage = min(100, round((accumulatedSec / targetDurationSec) * 100))`
  - Se `accumulatedSec == 0`: `NÃO INICIADA`
  - Se `0 < accumulatedSec < targetDurationSec`: `EM ANDAMENTO`
  - Se `accumulatedSec >= targetDurationSec`: `100% CONCLUÍDA`
