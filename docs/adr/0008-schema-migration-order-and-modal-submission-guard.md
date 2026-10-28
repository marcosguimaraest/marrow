# 0008. Ordem de Migração SQLite, Índices Desacoplados e Trava de Submissão em Modais

- **Status:** Aceito
- **Data:** 2026-10-27
- **Decisores:** Usuário e Antigravity

## Contexto
Após a introdução dos marcos (Milestones, ADR 0007), usuários com bancos de dados SQLite existentes relataram que o botão de salvar marcos e metas parecia inoperante. Ao clicar no botão, o modal permanecia aberto, sem feedback visual, e gerava múltiplos registros duplicados no banco a cada tentativa.

A investigação revelou que:
1. `CREATE_GOALS_TABLE_SQL` tentava criar índices sobre `milestone_id` e `status` imediatamente após o `CREATE TABLE IF NOT EXISTS`, antes da execução de `migrateSchema()`. Em bancos existentes onde as colunas ainda não haviam sido adicionadas via `ALTER TABLE`, o SQLite rejeitava a consulta com `no such column: milestone_id`.
2. O erro abortava a cadeia assíncrona, deixando `this.dbPromise` permanentemente em estado rejeitado e impedindo qualquer consulta ou refresh subsequente.
3. Os modais da interface não possuíam controle de submissão (`isSubmitting`) nem tratamento de erro (`try/catch`), permitindo cliques repetidos e mantendo o modal aberto.

## Decisão
1. **Desacoplamento de Índices em Colunas Migradas:** Os comandos `CREATE INDEX` para colunas adicionadas em migrações posteriores (`milestone_id`, `status`) foram movidos exclusivamente para o método `migrateSchema()` de cada repositório, garantindo que rodem apenas após a adição das colunas via `ALTER TABLE`.
2. **Resiliência de Conexão no Repositório:** O método `getDb()` de todos os repositórios SQLite agora captura exceções e reseta `this.dbPromise = null`, evitando que falhas temporárias inutilizem permanentemente o repositório.
3. **Trava e Feedback em Modais:** Os modais `NewMilestoneModal` e `NewGoalModal` passam a implementar estado `isSubmitting`, desabilitando os botões durante o processamento, capturando erros com mensagem visual e garantindo o fechamento seguro em caso de sucesso.

## Consequências
- Migrações ocorrem de forma 100% segura e retrocompatível com qualquer versão prévia do schema.
- Eliminação definitiva de submissões duplicadas no banco local por cliques repetidos.
- Interface mais robusta e transparente ao usuário.
