# 0007. Introdução de Milestones, Vinculação Flexível e Remoção de Subatividades

## Status
Aceito

## Contexto
O Marrow possuía metas de diferentes horizontes (`FIXED_DAILY`, `DAILY`, `CYCLE`) e sub-atividades granulares associadas a categorias. No entanto, projetos deliberados maiores (como "Ler um livro", "Lançar produto") demandavam uma entidade de nível superior capaz de agregar múltiplas metas (diárias ou pontuais) e consolidar horas acumuladas. Ao mesmo tempo, o conceito de sub-atividades inline adicionava complexidade visual desnecessária e redundância com o papel das metas.

## Decisão
1. **Domínio de Milestones:** Criação da entidade `Milestone` com ciclo de vida formal (`ACTIVE`, `COMPLETED`, `ARCHIVED`, `ABANDONED`), data alvo opcional (`targetDate`) e vínculo opcional a uma categoria temtica.
2. **Atribuição Estrita via Metas:** O fluxo de atribuição de tempo de sessões permanece `Sessão -> Meta -> Milestone`. O tempo de foco acumulado nas metas flui e calcula automaticamente o progresso consolidado do Milestone.
3. **Cascata de Ciclo de Vida:** A transição de estado de um Milestone cascateia automaticamente para todas as suas metas vinculadas. Enquanto o Milestone for `ACTIVE`, metas individuais vinculadas podem ser concluídas de forma independente.
4. **Remoção de Subatividades:** Descontinuação e remoção completa das entidades, repositórios, stores e componentes visuais de sub-atividades. A coluna `subactivity_id` na tabela `sessions` foi preservada como nula para manter compatibilidade com registros históricos.
5. **UI Analog Brutalism com Switcher:** Adição de alternador de visão `[ METAS | MILESTONES ]` na coluna de compromissos do Hub Expandido.

## Consequências
- Interface do Hub mais limpa e focada no início das sessões.
- Capacidade de acompanhar grandes projetos e entregas com métricas agregadas automáticas.
- Total retrocompatibilidade com o banco de dados existente.
