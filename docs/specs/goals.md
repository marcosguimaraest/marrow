# Especificação: Domínio de Metas (Goals)

## 1. Conceito do Domínio
O **Sistema de Metas** permite que o usuário firme compromissos deliberados de tempo e entregas, organizados em três horizontes temporais:
1. `FIXED_DAILY` (Fixa Diária): Compromisso recorrente diário (ex.: 1h 30m de código todo dia) cujo progresso reinicia a cada novo dia local às 00:00.
2. `DAILY` (Só Hoje): Meta pontual estabelecida especificamente para um dia de trabalho.
3. `CYCLE` (Ciclo Semanal / Longo Prazo): Meta de entrega acumulativa com escopo de múltiplos dias (ex.: 10h no Ciclo 08).

## 2. Entidade de Domínio: `Goal`

```typescript
export type GoalType = 'FIXED_DAILY' | 'DAILY' | 'CYCLE';
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ABANDONED';
export type GoalColorTheme = 'FOREST' | 'AMBER' | 'TERRACOTTA' | 'INK';

export interface Goal {
  id: string;
  title: string;
  description?: string;
  categoryId: string;
  type: GoalType;
  targetDurationSec: number;
  date?: string; // YYYY-MM-DD para DAILY
  cycleId?: string; // para CYCLE
  milestoneId?: string; // Vínculo com Milestone pai (opcional)
  colorTheme?: GoalColorTheme; // Paleta de completude ('FOREST', 'AMBER', 'TERRACOTTA', 'INK')
  status?: GoalStatus; // Ciclo de vida (ACTIVE, COMPLETED, ARCHIVED, ABANDONED)
  isActive?: boolean; // Flag de soft delete (padrão true)
  createdAt: string;
  completedAt?: string; // instante UTC real da conclusão
  completedLocalDate?: string; // YYYY-MM-DD no fuso local da conclusão
}

export interface UpdateGoalParams {
  title?: string;
  description?: string;
  categoryId?: string;
  type?: GoalType;
  targetDurationSec?: number;
  date?: string | null;
  cycleId?: string | null;
  milestoneId?: string | null;
  colorTheme?: GoalColorTheme;
  status?: GoalStatus;
}

export interface GoalProgress {
  goalId: string;
  accumulatedSec: number;
  targetDurationSec: number;
  percentage: number;
  isCompleted: boolean;
  statusText: 'NÃO INICIADA' | 'EM ANDAMENTO' | 'CONCLUÍDA';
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
  milestone_id TEXT,
  color_theme TEXT DEFAULT 'FOREST', -- 'FOREST', 'AMBER', 'TERRACOTTA', 'INK'
  status TEXT DEFAULT 'ACTIVE', -- 'ACTIVE', 'COMPLETED', 'ARCHIVED', 'ABANDONED'
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  completed_at TEXT, -- instante UTC real
  completed_local_date TEXT, -- YYYY-MM-DD local da conclusão
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE INDEX IF NOT EXISTS idx_goals_date ON goals (date);
CREATE INDEX IF NOT EXISTS idx_goals_type ON goals (type);
CREATE INDEX IF NOT EXISTS idx_goals_category_id ON goals (category_id);
-- Índices para colunas migradas (criados com segurança em migrateSchema):
CREATE INDEX IF NOT EXISTS idx_goals_milestone_id ON goals (milestone_id);
CREATE INDEX IF NOT EXISTS idx_goals_status ON goals (status);
```

> [!NOTE]
> Para compatibilidade retroativa com bancos pré-existentes, as colunas migradas (`milestone_id`, `status`, `color_theme`, `completed_local_date`) são criadas de forma idempotente via `ALTER TABLE` no método `migrateSchema` do repositório SQLite.

## 4. Regras de Negócio e Cálculo de Progresso
- **Atribuição Estrita por Sessão:** Uma meta acumula tempo quando uma sessão é disparada apontando para seu `goal_id`.
- **Cálculo de Progresso Diário:**
  - No Hub, `accumulatedSec` soma as sessões do dia para metas diárias e as de todo o histórico para metas de ciclo. Na lista de metas vinculadas do marco, o campo inclui todo o histórico atribuído à meta.
  - Para metas `FIXED_DAILY`, a porcentagem, o status e o tempo restante usam apenas as sessões ocorridas na data consultada; o dia seguinte reavalia a recorrência sem apagar o esforço anterior.
  - Para metas `DAILY`, a avaliação usa as sessões da data atribuída à meta. Uma data ausente ou inválida não participa da consulta por dia.
  - Para metas `CYCLE`, a avaliação usa o total histórico de todas as sessões ligadas ao `goal_id`, de qualquer dia, inclusive quando a meta está avulsa (sem marco).
- **Percentual e Status:**
  - `percentage = min(100, round((avaliação / targetDurationSec) * 100))`
  - Se a avaliação for 0 e não concluída: `NÃO INICIADA`
  - Se `0 < avaliação < targetDurationSec` e não concluída: `EM ANDAMENTO`
  - Se a avaliação atingir `targetDurationSec` ou houver conclusão explícita válida para a data: `CONCLUÍDA` com `percentage = 100` e rodapé `✓ CONCLUÍDA`.
- **Conclusão Antecipada e Ciclo Diário:**
  - Qualquer meta pode ser concluída antecipadamente através do menu de contexto. A conclusão direta e a cascata a partir do marco gravam `completed_at` UTC real e `completed_local_date` a partir da mesma leitura de relógio.
  - Uma edição comum conserva as marcas. Reabrir, arquivar ou abandonar limpa ambas. A cascata reverte o estado do marco se a atualização das metas falhar, permitindo repetir a operação sem divergência entre pai e filhas.
  - Para metas `FIXED_DAILY`, a conclusão manual vale exclusivamente para o dia civil local registrado em `completed_local_date`. No dia seguinte, a meta volta a apresentar status ativo/zerado. Marcos antigos sem essa coluna usam o prefixo de data válido de `completed_at`; uma marca inutilizável não comprova conclusão manual em nenhum dia.
  - Para metas `DAILY` ou `CYCLE`, a conclusão manual persiste até eventual reabertura pelo usuário.
  - Ao ser concluída, a telemetria passa a exibir estritamente o tempo real acumulado (ex.: `⏱ 42m` ou `⏱ 0m`), omitindo o tempo planejado.
  - Se a meta concluída for o `ALVO` atualmente selecionado, ela é desmarcada automaticamente.

## 4.1 Criação, Edição e Compatibilidade
- Ao criar uma meta `DAILY` ou converter outro tipo para `DAILY`, usa-se a data civil explícita válida ou o dia local da operação. Uma edição comum conserva a data original.
- Na atualização parcial, omissão conserva um valor aplicável, `null` remove um vínculo opcional e uma data diária explícita inválida falha antes da gravação. Representar ausência como `NULL` no SQLite.
- Uma mudança de tipo limpa os campos que deixaram de se aplicar. O identificador de uma meta `CYCLE` é opcional. O formulário preserva vínculos existentes. A meta inicial de exemplo `goal_seed_3` declara explicitamente seu vínculo com `cycle_08`.
- Para uma meta diária legada sem data utilizável, deriva-se a data uma vez de `created_at` válido no fuso local da migração. Sem instante confiável, o registro e o histórico são mantidos, a meta fica fora da consulta por dia e aceita correção explícita. Reexecutar a migração preserva as datas já reparadas.
- Para metas antigas concluídas, `completed_at` é preservado e seu prefixo de data válido é materializado em `completed_local_date`. A migração é idempotente e não reescreve o instante original.

## 5. Edição e Desativação (Soft Delete)
- **Edição:** Título, descrição, categoria vinculada, tipo, duração alvo e cor de completude podem ser editados a qualquer momento pelo modal preenchido com dados existentes.
- **Desativação:** A remoção é realizada marcando `is_active = 0`, ocultando a meta das listagens ativas e desmarcando-a como alvo ativo caso esteja selecionada, enquanto todo o histórico de sessões anteriores permanece intacto.

## 6. Apresentação Visual e Ergonomia (Neo-Brutalism Pure)
- **Preenchimento Horizontal de Progresso (Split Fill):**
  - Em andamento: preenchimento sólido da cor configurada (`FOREST`: `#13542e`, `AMBER`: `#f2a900`, `TERRACOTTA`: `#c04b12`, `INK`: `#181816`) por `clip-path`. O texto adapta-se ao contraste do tema: claro em floresta/terracota/nanquim e escuro em âmbar. A área branca restante preserva texto escuro.
  - Concluída: preenchimento completo na cor de completude configurada (`FOREST`, `AMBER`, `TERRACOTTA`, `INK`) com selo circular de checkmark `✓`.
  - Não iniciada: superfície branca com badge `0%`.
- **Top Header do Card:** Pílulas de alto contraste com cantos arredondados contendo categoria e horizonte temporal.
- **Rodapé:** Linha divisória carimbada separando o status à esquerda (`◯ NÃO INICIADA`, `⏳ EM ANDAMENTO`, `✓ CONCLUÍDA`) e a telemetria de tempo limpa à direita (`⏱ 35 min / 1h 20 min` em andamento, ou `⏱ 42 min` quando concluída) sem cápsula arredondada.
- **Interação Desacoplada (Menu de Contexto):** Clique esquerdo, Enter ou Espaço alternam o alvo. Clique direito ou botão de menu acessível oferecem conclusão/reabertura, edição e desativação. `GoalCard.svelte` é puro, controlado por props/callbacks no drawer.

## 7. Integração com o Disparador de Hiperfoco
- **Card de Alvo e Categoria Travada:** Ao selecionar uma meta (`selectedGoalId`), o centro do Hub mostra o Card de Compromisso Alvo. A categoria fica estritamente travada à meta, com indicador de cadeado; os ajustes mantêm a seleção de categoria desabilitada enquanto houver alvo.
- **Exibição Contextual do Milestone Pai:** Caso a meta esteja vinculada a um marco/milestone (`goal.milestoneId`), exibe-se um box lateral integrado com o título, percentual de conclusão e contador de metas do marco.
- **Amarração de Duração ao Tempo Restante:** O bloco usa `goalRemainingMin = ceil(max(0, targetDurationSec - accumulatedSec) / 60)`. O botão reflete a duração (`INICIAR FOCO (X MIN)`), e os presets ficam bloqueados.
- **Desvinculação Rápida:** Um botão "Desvincular Meta" restaura a qualquer momento o seletor padrão de categorias e a duração padrão de 45 minutos.

## 8. Apresentação do Formulário de Criação e Edição
- O modal distribui título, descrição, milestone e categoria na coluna esquerda; tipo, duração alvo e as quatro cores de meta ficam na coluna direita.
- Milestone e categoria usam seletores compactos. Escolher um milestone que tenha categoria aplica a categoria correspondente, preservando o comportamento existente.
- Ações de salvar e cancelar permanecem juntas no rodapé do cartão, fora das colunas do formulário. O conteúdo não cria uma região própria de rolagem.

## Verificação no navegador

A suíte `planning` usa `planning-goals` para exercitar formulários e seleção de metas. As verificações comparam o alvo e o progresso apresentados com os dados da fixture após as mudanças. [Comandos e fixtures](../../bombadil/README.md)
