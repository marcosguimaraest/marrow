# Plano de Implementação: Configuração do Orçamento Diário de Foco (Dia a Dia)

**Data:** 2026-10-28  
**Domínio:** Estatísticas Diárias / Orçamento Diário (`daily-stats`, `daily-budgets`)  
**Design Escolhido:** Opção A — Inline Card Flip (Sem popups, com Modo Livre e ajuste direto no card)

---

## 1. Objetivo
Permitir que o usuário configure o tempo diário de foco ("orçamento diário de energia") de forma flexível para cada dia do calendário individualmente ou opte pelo "Modo Livre" (sem meta/alarme, exibindo apenas o tempo acumulado no dia), realizando a interação diretamente através de um modo inline expansível no próprio card monumental de "Tempo Restante", sem popups intrusivos.

---

## 2. Decisões de Design e Requisitos Alinhados
- **Granularidade:** Cada dia do calendário (`YYYY-MM-DD`) possui seu próprio registro de orçamento ou estado "Livre".
- **Comportamento inicial/padrão:** Ao abrir o app em um novo dia sem meta previamente definida, o sistema inicia no modo padrão sem alarme (exibindo tempo total gasto e atalho para definir meta se desejar).
- **Interação (Opção A - Inline Card Flip):**
  - O card de Tempo Restante possui um estado de visualização normal e um estado de edição inline (gaveta embutida no próprio card).
  - Atalhos rápidos em botões táteis: `2h`, `4h`, `6h`, `8h`.
  - Ajuste fino: botões `- 15m` e `+ 15m` com mostrador central em mono.
  - Ações: `Salvar Meta` (ativa contagem regressiva de energia) e `Modo Livre` (desativa meta e alarme no dia).
- **Desacoplamento de UI:** Toda persistência e cálculo ficam isolados em entidades de domínio, repositórios SQLite e stores reativas.

---

## 3. Arquivos Afetados

| Arquivo | Papel / Mudança |
| :--- | :--- |
| `src/domain/daily-budget.ts` | **[NOVO]** Tipos e interface de domínio `DailyBudget` (`date`, `targetDurationSec`, `mode`, timestamps). |
| `src/domain/daily-budget-repository.ts` | **[NOVO]** Interface `IDailyBudgetRepository` (`findByDate`, `save`, `delete`). |
| `src/domain/daily-stats.ts` | **[MODIFICAR]** Atualização de `calculateDailyStats` para suportar `hasBudget`, `budgetSec`, `formattedBudget` e modo sem teto/livre. |
| `tests/domain/daily-stats.test.ts` | **[MODIFICAR]** Novos testes unitários para cálculo com meta vs modo livre/sem meta. |
| `src/infra/sqlite-schema.ts` | **[MODIFICAR]** Tabela `daily_budgets` (`date TEXT PRIMARY KEY`, `target_duration_sec`, `mode`, timestamps). |
| `src/infra/in-memory-daily-budget-repository.ts` | **[NOVO]** Implementação em memória para testes unitários rápidos. |
| `tests/infra/in-memory-daily-budget-repository.test.ts` | **[NOVO]** Testes de repositório em memória. |
| `src/infra/sqlite-daily-budget-repository.ts` | **[NOVO]** Implementação com SQLite via Tauri SQL. |
| `tests/infra/sqlite-daily-budget-repository.test.ts` | **[NOVO]** Testes de repositório SQLite mockado. |
| `src/stores/daily-stats-store.ts` | **[MODIFICAR]** Injetar `dailyBudgetRepository`, expor métodos `setBudget(sec)`, `setFreeMode()`, `clearBudget()`. |
| `tests/stores/daily-stats-store.test.ts` | **[MODIFICAR]** Testes da store com orçamentos por data e transição de modos. |
| `src/stores/index.ts` | **[MODIFICAR]** Instanciar e integrar `SqliteDailyBudgetRepository` no `dailyStatsStore`. |
| `src/components/ExpandedHubView.svelte` | **[MODIFICAR]** Implementar o design Inline Card Flip no Painel 3 (Tempo Restante). |

---

## 4. Mudanças de Contrato e Schema

### 4.1 Schema SQLite (`daily_budgets`)
```sql
CREATE TABLE IF NOT EXISTS daily_budgets (
  date TEXT PRIMARY KEY,
  target_duration_sec INTEGER,
  mode TEXT NOT NULL DEFAULT 'BUDGET', -- 'BUDGET' | 'FREE'
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### 4.2 Entidade de Domínio (`DailyBudget`)
```typescript
export type DailyBudgetMode = 'BUDGET' | 'FREE';

export interface DailyBudget {
  date: string; // YYYY-MM-DD no fuso local
  targetDurationSec: number | null; // ex: 21600 (6h) ou null se FREE
  mode: DailyBudgetMode;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}
```

### 4.3 Extensão do `DailyStats`
```typescript
export interface DailyStats {
  totalFocusSec: number;
  completedBlocksCount: number;
  interruptedBlocksCount: number;
  totalBlocksCount: number;
  formattedFocusTime: string;
  categoryBreakdown: CategoryBreakdownItem[];
  remainingEnergySec: number;
  formattedRemainingEnergy: string;
  dailyTargetPercentage: number;
  // Novos campos para suporte à flexibilidade diária:
  hasBudget: boolean;
  budgetSec: number | null;
  formattedBudget: string; // ex: "06h 00m", "04h 00m" ou "Livre"
}
```

---

## 5. Checklist de Etapas Testáveis (TDD)

- [ ] **Etapa 1: Domínio DailyBudget e Cálculo de Stats**
  - Criar `src/domain/daily-budget.ts` e `src/domain/daily-budget-repository.ts`.
  - Atualizar `calculateDailyStats` em `src/domain/daily-stats.ts` para suportar orçamentos nulos ou explicitamente modo livre.
  - Escrever testes em `tests/domain/daily-stats.test.ts` cobrindo dias com meta definida e dias em modo livre.
  - Validar com `pnpm test`.

- [ ] **Etapa 2: Repositórios de Infraestrutura (In-Memory & SQLite)**
  - Adicionar `CREATE_DAILY_BUDGETS_TABLE_SQL` em `src/infra/sqlite-schema.ts`.
  - Implementar `InMemoryDailyBudgetRepository` e testar em `in-memory-daily-budget-repository.test.ts`.
  - Implementar `SqliteDailyBudgetRepository` e testar em `sqlite-daily-budget-repository.test.ts`.
  - Validar com `pnpm test`.

- [ ] **Etapa 3: DailyStatsStore Reativa**
  - Atualizar `src/stores/daily-stats-store.ts` para aceitar `IDailyBudgetRepository`.
  - Adicionar métodos de ação: `setBudget(sec: number)`, `setFreeMode()`, `clearBudget()`.
  - Integrar em `src/stores/index.ts`.
  - Escrever testes de store em `tests/stores/daily-stats-store.test.ts`.
  - Validar com `pnpm test`.

- [ ] **Etapa 4: Interface do Usuário (Inline Card Flip no ExpandedHubView)**
  - Implementar transição de visualização / edição inline no card do Painel 3.
  - Implementar atalhos táteis (`2h`, `4h`, `6h`, `8h`) e ajuste fino de `+/- 15m`.
  - Implementar botões de ação `Salvar Meta` e `Modo Livre`.
  - Integrar estados dinâmicos (washi-tape e títulos que alternam entre *TEMPO ÚTIL / RESTANTE* e *TEMPO FOCADO / FOCO DE HOJE*).
  - Executar typecheck e testes: `pnpm check` e `pnpm test`.

- [ ] **Etapa 5: Fechamento e Sincronização de Memória**
  - Atualizar documentação de especificações em `docs/specs/sessions.md` e criar/atualizar ADR se pertinente.
  - Remover o arquivo temporário de `docs/plans/`.
