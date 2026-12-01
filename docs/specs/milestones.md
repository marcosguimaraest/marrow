# Especificação: Domínio de Milestones (Marcos & Projetos)

## 1. Conceito do Domínio
O **Sistema de Milestones** permite organizar grandes compromissos e projetos deliberados de longo prazo (ex.: "Ler Livro Deep Work", "Lançar Marrow v2"), aos quais metas diárias, fixas ou de ciclo podem ser vinculadas de forma flexível ou desvinculada (metas avulsas).

O progresso de um Milestone agrega automaticamente o tempo de foco e a contagem de metas cumpridas, possuindo um ciclo de vida estruturado com sincronização em cascata para suas metas vinculadas.

## 2. Entidades de Domínio

```typescript
export type MilestoneStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' | 'ABANDONED';
export type MilestoneColorTheme = 'FOREST' | 'AMBER' | 'TERRACOTTA' | 'INK';

export interface Milestone {
  id: string;
  title: string;
  description?: string;
  categoryId?: string; // Território associado (opcional)
  targetDate?: string; // YYYY-MM-DD (prazo alvo opcional)
  colorTheme?: MilestoneColorTheme; // Paleta de cor recomendada (FOREST, AMBER, TERRACOTTA, INK)
  status: MilestoneStatus;
  isActive: boolean; // Flag de soft delete (padrão true)
  createdAt: string;
  completedAt?: string;
}

export interface MilestoneProgress {
  milestoneId: string;
  accumulatedSec: number;
  formattedAccumulated: string;
  totalGoalsCount: number;
  completedGoalsCount: number;
  percentage: number;
  status: MilestoneStatus;
}

export interface MilestoneWithProgress {
  milestone: Milestone;
  progress: MilestoneProgress;
  linkedGoals: GoalWithProgress[];
}

export interface UpdateMilestoneParams {
  title?: string;
  description?: string | null;
  categoryId?: string | null;
  targetDate?: string | null;
  colorTheme?: MilestoneColorTheme;
  status?: MilestoneStatus;
}
```

## 3. Schema SQLite

```sql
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
  completed_local_date TEXT,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE INDEX IF NOT EXISTS idx_milestones_status ON milestones (status);
CREATE INDEX IF NOT EXISTS idx_milestones_category_id ON milestones (category_id);
```

> [!NOTE]
> Os índices em `status` e `category_id` são criados em tempo de inicialização dentro de `migrateSchema` após a verificação de sanidade das colunas.

## 4. Regras de Negócio e Ciclo de Vida em Cascata
1. **Atribuição Indireta por Sessão e Agregação Multi-dia:** Sessões de foco continuam associadas a metas (`goal_id`). O tempo de foco acumulado nas metas vinculadas flui automaticamente para o progresso do Milestone correspondente (`Sessão -> Meta -> Milestone`), somando as sessões de todos os dias de execução (histórico multi-dia), independentemente do tipo de meta (`FIXED_DAILY`, `DAILY` ou `CYCLE`). A contagem de metas cumpridas usa o progresso avaliado para a data consultada: uma recorrência concluída ontem volta a pendente hoje sem perder o esforço histórico. Um marco explicitamente `COMPLETED` permanece em 100%.
2. **Independência de Metas:** Dentro de um Milestone `ACTIVE`, metas individuais podem ser cumpridas de forma autônoma sem finalizar o Milestone pai.
3. **Cascata de estado.** Cada transição do marco se aplica a todas as metas vinculadas que ainda estão habilitadas, inclusive às concluídas independentemente. Uma edição que mantém o estado do marco preserva a situação de cada meta. No SQLite, um gatilho aplica a transição na mesma instrução que salva o marco. Se a gravação de uma filha falhar, toda a edição é revertida, inclusive uma mudança de título feita junto com a transição. Na conclusão, marco e filhas compartilham o instante e o dia civil local.
4. **Ocultação de Metas Desativadas:** Metas vinculadas a marcos arquivados ou abandonados são automaticamente omitidas da listagem ativa do dia.

## 5. Apresentação Visual Bicolor e Paleta Recomendada
- **Cabeçalho Bicolor com Paleta Selecionada:** Cor configurável no modal com tokens Neo-Brutalism Pure de `DESIGN.md`:
  - `FOREST` (Verde Floresta `#13542e`)
  - `AMBER` (Âmbar Ouro `#f2a900`)
  - `TERRACOTTA` (Terracota `#c04b12`)
  - `INK` (Preto Nanquim `#181816`)
- **Prazo Contínuo Elegante:** A data do marco é exibida em tipografia limpa no cabeçalho (ex.: `25 out — 02 nov` ou `15 nov`), sem molduras ou emojis excessivos.
- **Corpo Inferior Branco com Barra Slim:** Exibe total acumulado (`⏱ 14h 20m`), metas cumpridas (`3 / 5 metas`) e progresso slim. `MilestoneCard.svelte` é puro; o container controla expansão e ações por callbacks.
- **Interação Desacoplada (Menu de Contexto):** Clique esquerdo expande/recolhe a lista de metas vinculadas. Clique direito (`contextmenu`) abre o menu com "Vincular Meta", "Editar Marco", "Concluir Marco" e "Desativar Marco".

## 6. Apresentação do Formulário de Criação e Edição
- O editor usa duas colunas: título, descrição, categoria opcional e prazo ficam na principal; as quatro cores ficam na lateral.
- Durante a edição, os quatro estados de ciclo de vida ficam na lateral, junto ao aviso de que a mudança é aplicada às metas vinculadas. Na criação, esses controles não aparecem.
- As ações ficam no rodapé do cartão e os campos não recebem uma região própria de rolagem.
- A apresentação não consulta progresso adicional nem cria uma prévia de progresso; mostra apenas valores já presentes no formulário.

## Verificação no navegador

A suíte `planning` usa `planning-milestones` para exercitar edição, vínculos e mudanças de estado. Ao salvar uma mudança de estado pelo editor, o Hub atualiza as metas vinculadas e libera o alvo selecionado quando ele deixa de ser elegível. A fixture de planejamento confirma que 600 s de ontem mais 480 s de hoje, para um alvo de 2400 s, exibem 45% e preservam o saldo de 22 min ao vincular ou desvincular o marco. [Comandos e fixtures](../../bombadil/README.md)
