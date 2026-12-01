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
  startedAt: string; // ISO 8601 (UTC)
  completedAt?: string; // ISO 8601 (UTC)
  date: string; // YYYY-MM-DD no fuso local do usuário (particionamento diário alinhado às 00:00 locais)
  notes?: string;
  categoryId?: string; // ID da Categoria de Trabalho
  subactivityId?: string; // ID da Sub-atividade vinculada
  goalId?: string; // ID da Meta associada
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
  notes TEXT,
  category_id TEXT,
  subactivity_id TEXT,
  goal_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions (date);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions (status);
CREATE INDEX IF NOT EXISTS idx_sessions_territory ON sessions (territory);
CREATE INDEX IF NOT EXISTS idx_sessions_category_id ON sessions (category_id);
CREATE INDEX IF NOT EXISTS idx_sessions_goal_id ON sessions (goal_id);
```

## 4. Regras de Negócio e Casos de Uso
1. **Selagem de Stamps a Qualquer Momento:**
   - O usuário pode selar o bloco (`COMPLETED`) a qualquer momento, gravando no SQLite o tempo real cumprido (`actualFocusSec`).
2. **Retomar Sessão Interrompida do Mesmo Dia:**
   - Se uma sessão foi interrompida (`INTERRUPTED`), ela é listada nos *Stamps do Dia*.
   - O usuário pode reabrir e retomar a contagem dessa sessão enquanto ela pertencer ao dia atual (`date == hoje`).
3. **Cálculo Diário & Distribuição por Categoria:**
   - `totalTrackedToday = sum(actualFocusSec)` para a data corrente.
   - O tempo de foco é distribuído dinamicamente entre as Categorias de Trabalho ativas hoje (`categoryRepository.findAll()`).
   - Se uma categoria foi desativada hoje mas possui sessões cumpridas no dia (`focusSec > 0`), ela é mantida no ledger diário (`categoryBreakdown`) para assegurar que a soma dos tempos por categoria equivalha exatamente ao total de foco registrado.
   - Sessões sem categoria explícita são agrupadas sob o identificador `SEM CATEGORIA`.
4. **Alimentação de Metas:**
   - Quando uma sessão é iniciada vinculada a um `goal_id`, os segundos focados entram no acumulado histórico da meta. Metas `CYCLE` avaliam todas as sessões ligadas ao `goal_id` em qualquer dia; `FIXED_DAILY` e `DAILY` avaliam o dia consultado ou a data atribuída, sem apagar o histórico.
5. **Fuso Horário e Particionamento por Data Local:**
   - A data do dia corrente (`date`) utiliza estritamente o calendário do fuso horário local do sistema (`getLocalDateString`), virando o dia apenas às 00:00 locais.
   - A partição salva é a fonte de verdade: reiniciar o aplicativo ou mudar o fuso da máquina **não** recalcula a data de uma sessão já gravada. Assim, o esforço de uma meta `DAILY`/`FIXED_DAILY` na data atribuída continua válido após viagem/reabertura.
   - A conciliação (`reconcileDates`) é uma migração única, marcada em `marrow_migrations` (SQLite) ou em chave própria do `localStorage` (fallback). Só são corrigidos, uma vez, registros que ainda carregam a assinatura do bug antigo: `date` igual ao dia UTC de `started_at` e diferente do dia civil local. Depois do marcador, nenhuma data é reescrita.
   - Sessões com `goal_id` são imunes à conciliação: o vínculo com metas foi introduzido junto com as partições locais (`dcaf93c`), então a data de uma sessão vinculada nunca é assinatura do bug UTC e não deve ser reatribuída na primeira execução após uma viagem.
   - No fallback de navegador (sem SQLite) a mesma migração é disparada sob demanda, uma única vez, na primeira leitura ou escrita normal (`find*`, `save`, `update`), sem depender de uma chamada explícita a `reconcileDates` e sem reentrância. O marcador é gravado antes da primeira sessão nova, então uma sessão sem `goal_id` criada no fuso local nunca é redatada numa reabertura após viagem.
   - Toda escrita do fallback carrega o armazenamento mais recente e mescla por `id` antes de persistir: uma instância recém-criada não apaga sessões existentes e instâncias intercaladas preservam registros não relacionados (duplicatas do mesmo `id` são deduplicadas). O `update` preserva a `date` já gravada/reconciliada — como o `UPDATE` nativo — e aplica as demais mudanças recebidas (foco, notas, status).
   - Limite intencional: o fuso original de um registro legado arbitrário não é recuperável. A migração usa o fuso da máquina no momento em que roda; se o usuário já trocou de fuso antes da primeira execução desta versão, um registro ambíguo (cuja data antiga coincidia com o dia UTC) e sem `goal_id` pode ser atribuído ao fuso atual. `actual_focus_sec`, status e demais campos são sempre preservados.
6. **Conclusão de Bloco & Retorno ao Hub Inicial:**
   - Ao esgotar o tempo planejado (`plannedDurationSec`), a sessão é automaticamente persistida como `COMPLETED` com `actualFocusSec = plannedDurationSec`.
   - O aplicativo toca o feedback sonoro de conclusão, emite notificação nativa Windows Toast, recalcula as estatísticas diárias e metas, e transita a janela automaticamente de volta ao Hub Inicial (`HUB`).
   - Durante a pausa técnica, o usuário conta com ação direta para selar o bloco e retornar ao Hub sem necessidade de retomar o foco.
7. **Recuperação por Meta (`findByGoalIds`):**
   - Disponibiliza as sessões ligadas a um conjunto de metas usando o índice `sessions.goal_id`, ordenadas cronologicamente (`ORDER BY started_at ASC`), com IDs duplicados removidos e lotes limitados para listas grandes. Lista vazia retorna `[]`.
   - Permite calcular o histórico multi-dia de metas `CYCLE` visíveis sem carregar todas as sessões do banco e sem contar as sessões do dia duas vezes.
   - `findAll` continua disponível para recuperação global ordenada, usada por agregações de longo prazo.
8. **Controle em Janela Única:**
   - `sessionStore` chama diretamente `SessionService`; não existe bridge nem store de widget.
   - Iniciar/retomar abre a concentração em `main`. Voltar ao Hub preserva a sessão e seus controles.
   - Havendo sessão ativa, iniciar apenas retorna à concentração. Atalhos respeitam carregamento, diálogos e campos de edição.

## Verificação no navegador

A suíte `session` acompanha a identidade e o foco acumulado ao alternar entre Hub e concentração, pausar e retomar. Confere o registro salvo após conclusão antecipada, expiração e interrupção e verifica a retomada do mesmo registro interrompido no dia. [Comandos e fixtures](../../bombadil/README.md)
