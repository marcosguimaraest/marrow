# 0012. Ciclo de Vida Reativo em Bloco Único no Svelte 5 e Sincronização Cruzada de Stores

- **Status:** Aceito
- **Data:** 2026-10-28
- **Decisores:** Usuário e Antigravity

## Contexto
Após a introdução da paleta selecionável e redesenho de cards, usuários relataram que o botão "Salvar Alterações" no modal de edição de marcos (milestones) permanecia inoperante e os campos apareciam vazios.

A auditoria técnica revelou que:
1. No Svelte 5, declarações reativas legadas (`$:`) são organizadas em um grafo de dependência ordenado topologicamente. Nos modais `NewMilestoneModal` e `NewGoalModal`, a separação entre `$: if (isOpen && !wasOpen) { initForm(); }` e `$: wasOpen = isOpen;` fazia com que o compilador executasse `wasOpen = isOpen` **antes** da condicional. Ao abrir o modal (`isOpen = true`), `wasOpen` tornava-se `true` imediatamente, resultando em `isOpen && !wasOpen === false`. Consequentemente, `initForm()` nunca era executada, mantendo o título vazio e desabilitando o botão de submissão (`disabled={!title.trim()}`).
2. `UpdateMilestoneParams` não aceitava `null` para `categoryId`, `description` e `targetDate`, impossibilitando desvincular categorias ou limpar dados.
3. Repositórios SQLite não garantiam a presença de `completed_at` e `target_date` em migrações retrocompatíveis.
4. Alterações em metas não disparavam notificação reativa para o `milestoneStore` recalcular o progresso agregado dos marcos.

## Decisão
1. **Guarda Reativa em Bloco Único Determinístico:** Todos os modais passam a adotar um bloco condicional reativo único com verificação e mutação internas de `wasOpen`:
   ```svelte
   $: if (isOpen) {
     if (!wasOpen) {
       initForm();
       wasOpen = true;
     }
   } else {
     wasOpen = false;
   }
   ```
   Isso compila para uma única rotina `legacy_pre_effect` no Svelte 5, garantindo que `initForm()` sempre execute no momento da abertura e apenas uma vez.
2. **Desvinculação e Limpeza Explícitas com `null`:** `UpdateMilestoneParams` e os repositórios passam a aceitar `string | null` para `categoryId`, `description` e `targetDate`, gravando `NULL` no SQLite quando intencionalmente limpos pelo usuário.
3. **Cascata Unificada de Status:** `SqliteMilestoneRepository.update` passa a propagar automaticamente a mudança de status para as metas vinculadas quando `params.status` é modificado.
4. **Sincronização Cruzada entre Stores:** `createGoalStore` passa a aceitar o callback `onGoalChanged`, conectando a atualização de metas diretamente ao `milestoneStore.refresh()`.

## Consequências
- Modais abrem com 100% dos dados preenchidos corretamente e o botão "Salvar Alterações" ativo.
- Suporte total à limpeza de datas e desvinculação de categorias.
- Agregação de tempo e metas em marcos atualizada em tempo real sem necessidade de reload.
