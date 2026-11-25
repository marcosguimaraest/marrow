---
title: Visibilidade dos painéis do Hub
date: 2026-11-25
type: fix
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-plan-bootstrap
execution: code
---

# Visibilidade dos painéis do Hub

## Goal Capsule

**Objetivo** — Alcançar todos os cards do planejamento e os detalhes e ações de meta selecionada ou sessão ativa no Hub a 1366×768 e 1366×697, com TopBar e BottomBar sempre acessíveis.

## Product Contract

### Cenário atual

`PlanningDrawer` já tem uma lista rolável. `SplitPlaneLayout` limita a altura do stage, mas sua linha desktop automática pode acompanhar a altura do conteúdo central, e o `overflow-hidden` externo pode recortar os dois lados. Os testes atuais exercitam listas densas a 1336×768 e 1920×1080. A cobertura de continuidade da sessão verifica o estado e a navegação, sem medir o alcance das ações do resumo no Hub.

### Requisitos

- **R1.** Manter o quadro limitado ao viewport, com TopBar e BottomBar estacionários no fluxo do Hub e documento sem rolagem. Preservar a composição desktop e os alvos do [ADR 0017](../adr/0017-fullscreen-hub-frame-and-contained-scroll.md).
- **R2.** Manter cabeçalho, abas, filtros, criação e alocação fora da rolagem da lista. Alcançar o último card das abas Metas e Marcos e, dentro de um marco expandido, a última meta da lista interna. Manter a ação de vínculo fora da lista interna.
- **R3.** Com o drawer aberto ou fechado, alcançar o relógio, o acionador do drawer, os detalhes do alvo (categoria, duração fixa e progresso do marco associado) e Desvincular Meta. Para sessão em andamento ou pausada, alcançar missão, status, ações de pausa/retomada, conclusão e interrupção, além de Configurar Bloco.

## Planning Contract

### Contratos e schema

A correção é de apresentação. Preservar props, snippets, callbacks e semântica acessível, bem como stores, timers, regras de seleção, schema SQLite e janela Tauri. Aplicar os limites do ADR 0017 ao planejamento e ao `HubPanel`. O ajuste de alcance do resumo central, superfície que o ADR deixou fora da decisão, fica restrito ao Hub desktop.

### Arquivos afetados

- `src/components/hub/SplitPlaneLayout.svelte` e `src/components/hub/PlanningDrawer.svelte` — restringir a linha desktop à altura útil do stage e deixar o `tabpanel` ocupar e rolar no espaço restante. Conferir a lista interna em `src/components/hub/MilestoneCard.svelte` antes de ajustar seu limite.
- `src/components/ExpandedHubView.svelte` e `src/components/hub/FocusSummary.svelte` — ajustar a composição e o espaçamento do centro no Hub. Reaproveitar as regras de desktop baixo de `KineticClockCluster.svelte` e `BrandMonument.svelte` se a geometria exigir.
- `e2e/hub-layout.spec.ts` e `e2e/helpers/hub-fixtures.ts` — estender a cobertura com os novos viewports e dados densos. `docs/specs/hub.md` e `docs/architecture.md` — registrar o comportamento verificado no fechamento.

## Implementation Units

### U1. Conter a lista de planejamento (R1, R2)

- [x] **Vermelho.** Em `e2e/hub-layout.spec.ts`, cobrir 1366×768 e 1366×697 com metas e marcos suficientes para transbordar. Com o centro denso e o drawer aberto, usar roda sobre a lista e verificar alcance e interação no último card de cada aba. Em um marco expandido, verificar a rolagem independente da lista vinculada, a última meta e o botão de vínculo. Medir a posição e testar o clique nas barras do Hub e nos controles fixos do drawer antes e depois da rolagem, com documento em zero.
- [x] **Verde.** Encadear o limite de altura do stage, da coluna e do drawer até o `tabpanel`, com mínimo flex/grid de zero onde necessário. Manter a rolagem nativa nessas listas, repetir o cenário de Playwright e rodar `pnpm check`.

### U2. Dar acesso ao resumo central (R1, R3)

- [x] **Vermelho.** Nos dois viewports, selecionar uma meta vinculada a um marco com título longo. Verificar que detalhes e ações são alcançáveis e que Desvincular Meta funciona. Em outro cenário, configurar uma missão longa, iniciar foco e voltar ao Hub. Exercitar a pausa/retomada no Hub e a abertura/cancelamento da confirmação de interrupção. Verificar o alcance das demais ações e a identidade da sessão. Cobrir drawer aberto e fechado, navegação por Tab e estabilidade da lista e do documento ao explorar o centro.
- [x] **Verde.** Compactar os espaçamentos do centro no desktop baixo para que o conteúdo usual caiba. Se o texto longo exceder a altura útil, garantir alcance com rolagem nativa restrita à coluna central do Hub e alinhamento inicial em overflow. Manter o centro estável durante a rolagem do drawer, repetir os cenários de Playwright e rodar `pnpm check`.

## Verification Contract

- Em cada etapa, executar `pnpm test:e2e e2e/hub-layout.spec.ts` para confirmar primeiro a falha pela geometria ou interação esperada e depois a aprovação em Chromium. Reutilizar `frameGeometry`, `seedPlanning` e os helpers de sessão. Ao estender fixtures, importar o URL do módulo de stores já carregado. Verificar interseção com o contêiner e hit testing após a rolagem pelo usuário, antes de cliques que possam acionar o autoscroll do Playwright.
- O grid e o relógio também são usados em `/#preview`. Limitar as regras novas ao Hub e manter os testes existentes de preview, movimento reduzido, drawer fechado, painéis e overlays. Tratar 1366×697 como viewport útil em pixels CSS, pois a área interna da janela Windows pode variar com decoração, barra de tarefas e escala.

## Definition of Done

- [x] Executar `pnpm test:e2e`, `pnpm test`, `pnpm check` e `pnpm build`. A suíte preserva os alvos de 1336×768 e 1920×1080 e confirma os novos alvos; a geometria é validada em Chromium.
- [ ] Atualizar a especificação do Hub e a descrição na arquitetura com o resultado verificado. Registrar decisão técnica nova em ADR separado se houver e remover este plano temporário ao concluir.
