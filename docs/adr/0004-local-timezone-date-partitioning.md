# ADR 0004: Particionamento Diário por Data Local vs UTC

- **Status:** Aceito
- **Data:** 2026-10-21
- **Decisores:** Usuário e Antigravity

## Contexto
Anteriormente, o cálculo da data do dia corrente (`date: YYYY-MM-DD`) para persistência de sessões e filtragem de estatísticas diárias utilizava `new Date().toISOString().split('T')[0]`.
Como o método `toISOString()` projeta o horário em UTC, em fusos horários com offset negativo (como o Horário Padrão de Brasília, UTC-3), a virada do dia ocorria antecipadamente às 21:00 locais (00:00 UTC).
Isso provocava:
1. Esvaziamento do painel de *Stamps do Dia* no Hub às 21:00.
2. Atribuição de novas sessões iniciadas entre 21:00 e 23:59 à data do dia seguinte.
3. Bloqueio na retomada de sessões interrompidas antes das 21:00.

## Decisão
1. **Utilitário de Domínio `getLocalDateString`:**
   - Criar uma função pura no domínio (`src/domain/date-utils.ts`) que gera strings `YYYY-MM-DD` com base nos métodos locais do objeto `Date` (`getFullYear()`, `getMonth() + 1`, `getDate()`).
   - Adotar `getLocalDateString()` como valor padrão de `getCurrentDate` tanto em `SessionService` quanto em `DailyStatsStore`.
2. **Preservação de UTC em Carimbos de Alta Resolução:**
   - Carimbos temporais pontuais (`started_at`, `completed_at`) continuam armazenados em ISO 8601 UTC para precisão e ordenação cronológica universal.
3. **Conciliação Automática no Repositório SQLite:**
   - O `SqliteSessionRepository` executa rotina de conciliação leve na inicialização (`reconcileDates`), corrigindo o campo `date` de registros legados onde a data foi atribuída incorretamente por UTC.

## Consequências
- **Positivas:**
  - A virada do dia no Marrow ocorre estritamente às 00:00 do fuso horário local do usuário.
  - As estatísticas e blocos do dia permanecem visíveis durante toda a noite desperta.
  - Registros legados no banco de dados local são alinhados sem perda de integridade.
- **Atenção:**
  - Caso o usuário viaje e mude o fuso horário da máquina, as novas sessões refletirão a nova data local, mantendo a consistência com a percepção humana de tempo.
