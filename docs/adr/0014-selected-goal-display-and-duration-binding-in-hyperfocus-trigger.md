# ADR 0014: Exibição da Meta Selecionada e Amarração de Duração no Disparador de Hiperfoco

## Contexto
Anteriormente, ao selecionar uma meta na coluna lateral de compromissos, a meta recebia uma borda e indicador `ALVO`, mas o Disparador de Hiperfoco (Painel Central) mantinha seu estado genérico, exibindo o seletor 2x2 de categorias e a duração padrão de 45 minutos. O usuário precisava lembrar que havia uma meta vinculada e a categoria podia parecer dessincronizada ou ambígua.

## Decisão
1. **Substituição da Seção de Categorias pelo Card de Meta Vinculada:**
   - Quando uma meta é selecionada (`selectedGoalId`), o grid manual de categorias é substituído pelo Card de Compromisso Alvo.
   - A categoria da sessão é estritamente travada à categoria da meta, com badge padronizado do Marrow e ícone de cadeado 🔒.
   - O usuário não pode selecionar uma categoria divergente da meta enquanto ela estiver selecionada.
2. **Exibição do Milestone Pai Integrado:**
   - Caso a meta possua `milestoneId`, um box lateral é renderizado exibindo o título do marco, percentual de conclusão e contador de metas (`X de Y metas concluídas`).
3. **Amarração de Duração ao Tempo Restante da Meta:**
   - A duração do bloco passa a ser calculada a partir do tempo restante: `Math.ceil(Math.max(0, targetDurationSec - accumulatedSec) / 60)`.
   - Se faltam 30 minutos, o bloco é fixado em 30 minutos com selo de `TEMPO RESTANTE FIXO` e indicação `100% AO CONCLUIR`.
   - O botão principal de início reflete a duração: `INICIAR CONCENTRAÇÃO (30 MIN)`.
4. **Desvinculação Rápida:**
   - Um botão "Desvincular Meta" no cabeçalho do disparador desmarca a meta com um clique, restaurando o seletor padrão de categorias e a duração padrão de 45 minutos.

## Consequências
- **Positivas:**
  - Clareza absoluta do objetivo do bloco de hiperfoco antes do disparo.
  - Eliminação de conflitos de categoria entre a meta e a sessão.
  - Menor ocupação vertical no painel central (o ticket da meta substitui o seletor 2x2 de categorias + botão de nova categoria).
- **Negativas:**
  - Nenhuma identificada. A desvinculação em 1 clique preserva total flexibilidade para sessões livres.
