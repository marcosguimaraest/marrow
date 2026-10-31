# 0015. Agregação Multi-dia de Tempo de Foco em Milestones

## Status
Aceito

## Contexto
O domínio de Milestones representa compromissos deliberados de longo prazo (projetos, livros, entregas maiores) aos quais metas são vinculadas. No entanto, `findMilestonesWithProgress` carregava exclusivamente sessões do dia corrente (`findTodaySessions(date)`). Com isso, quando uma meta diária (`FIXED_DAILY` ou múltiplas metas `DAILY`) associada a um marco era cumprida em múltiplos dias, o Milestone acumulava apenas o tempo do dia atual, zerando ou perdendo o histórico dos dias anteriores.

## Decisão
1. **Contrato de Sessões (`findAll`):** Adição do método assíncrono `findAll(): Promise<Session[]>` em `ISessionRepository`, implementado no repositório em memória e no SQLite (`SELECT * FROM sessions ORDER BY started_at ASC`).
2. **Carregamento Histórico em Milestones:** `findMilestonesWithProgress` passa a consumir `sessionRepo.findAll()`, agregando o foco de todas as sessões de todos os dias pertencentes às metas vinculadas ao Milestone.
3. **Preservação da Avaliação Diária em Metas Fixas (`FIXED_DAILY`):** Em `calculateGoalProgress`, o campo `accumulatedSec` consolida o tempo total acumulado em todas as sessões fornecidas, enquanto `isCompleted` e `percentage` para metas `FIXED_DAILY` avaliam especificamente o foco do dia alvo (`targetDate`), garantindo que o ciclo diário continue operando de forma correta sem falsos positivos.

## Consequências
- Milestones passam a exibir com fidelidade o esforço real investido acumulado em todos os dias de execução.
- O Daily Hub continua exibindo o progresso do dia atual para metas fixas diárias de forma independente.
- Sem necessidade de alteração de schema SQLite (reutilização eficiente da tabela `sessions` e do índice `idx_sessions_goal_id`).
