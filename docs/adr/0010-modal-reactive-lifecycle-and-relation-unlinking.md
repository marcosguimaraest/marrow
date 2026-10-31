# 0010. Ciclo de Vida Reativo em Modais e Desvinculação de Relações

- **Status:** Aceito
- **Data:** 2026-10-28
- **Decisores:** Usuário e Antigravity

## Contexto
No Svelte 5 (em modo de compatibilidade com sintaxe legada `export let` e `$: `), blocos reativos do tipo `$: if (isOpen)` compilam leituras de variáveis internas como dependências reativas estritas (`$.legacy_pre_effect`).

No modal de criação e edição de metas (`NewGoalModal`), variáveis como `selectedMilestoneId` e chamadas a stores globais (`$milestoneStore`, `$categoryStore`) eram lidas dentro do corpo do bloco `$: if (isOpen)` para configurar valores padrão. Consequentemente:
1. Sempre que o usuário alterava a seleção no dropdown de marco vinculado, a reatividade do Svelte detectava a mutação de `selectedMilestoneId` e re-executava o bloco inteiro, limpando campos recém-digitados (`title`, `description`) e revertendo a seleção do marco para `null`.
2. Além disso, o tipo `UpdateGoalParams` e os repositórios avaliavam `undefined` como ausência de intenção de alteração (`params.milestoneId !== undefined`), impedindo que o valor `null` fosse utilizado para desvincular um marco previamente associado a uma meta.

## Decisão
1. **Isolamento de Inicialização em Modais (`wasOpen` Guard):** O formulário de modais passa a ser inicializado exclusivamente na transição de abertura (`if (isOpen && !wasOpen)` via função `initForm()`), garantindo que alterações em variáveis internas ou emissões externas de stores não provoquem resets involuntários no estado do formulário enquanto ele estiver aberto.
2. **Handlers Explícitos e Sincronização Desacoplada:** Eventos de mudança no `<select>` passam a utilizar handlers explícitos (`onchange`) com valor mapeado (`value={selectedMilestoneId ?? ''}`), desacoplando a sincronização de categoria de loops de reatividade implícitos.
3. **Desvinculação Explícita via `null`:** `UpdateGoalParams` e os repositórios SQLite e In-Memory passam a aceitar `string | null` para chaves estrangeiras opcionais como `milestoneId`, gravando `NULL` no SQLite quando `milestoneId: null` é informado.

## Consequências
- Fim de resets involuntários e reversão de inputs ao interagir com menus suspensos em modais.
- Suporte completo tanto à vinculação quanto à desvinculação intencional de marcos.
- Padrão arquitetural consistente e seguro para todos os modais da aplicação.
