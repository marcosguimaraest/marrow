# Especificação: Hub Neo-Brutalism Pure

## Composição

`ExpandedHubView.svelte` conecta stores/serviços, modais, contexto e atalhos. Os componentes em `src/components/hub/` recebem props/callbacks sem estado global ou Tauri:

- `TopBar`/`BottomBar`: saldo, presets, áudio, status, início/retorno ao foco e navegação.
- `KineticClockCluster`/`BrandMonument`: tempo, modo, manifesto e alternância do drawer.
- `SplitPlaneLayout`: centro ou drawer lateral no desktop, empilhamento mobile, reticle e movimento reduzido.
- `PlanningDrawer`/`GoalCard`/`MilestoneCard`: filtros, criação, seleção, progresso sólido, hierarquia e ações de contexto.
- `FocusSetup`/`FocusSummary`/`DailyOverview`/`HubPanel`: configuração, alvo/sessão, estatísticas/histórico e painéis.

O drawer fechado permanece montado para transição, mas fica inerte, invisível e oculto da árvore acessível. Inputs, abas e expansões usam IDs por instância. Nos viewports desktop verificados de 1336×768, 1366×768, 1366×697 e 1920×1080, o Hub ocupa a altura do viewport, reserva TopBar e BottomBar no fluxo normal e limita o stage ao espaço restante; o documento não rola. Tratamento de telas menores continua fora deste escopo.

## Quadro fullscreen e rolagem interna

- O Hub ativo usa um quadro limitado ao viewport nos dois alvos fullscreen avaliados. O relógio e o planejamento preservam a composição desktop; TopBar, ação de foco e navegação no BottomBar permanecem fora da área central limitada.
- SC1: somente a lista de metas/marcos rola dentro do drawer; cards ricos, filtros, abas e controles de criação permanecem no lugar.
- SC2: no milestone expandido, a lista de metas vinculadas possui sua própria região de rolagem contínua. O cabeçalho do milestone e a ação para vincular meta ficam fora dessa região.
- SC4/SC5/SC6: o conteúdo de estatísticas, histórico ou ajustes rola dentro do corpo do HubPanel; seu título e ação Fechar ficam estacionários.
- As regiões usam input nativo contínuo e a apresentação de scrollbar existente. Não há snapping, interceptação de roda, novo efeito de rolagem ou regra de reset de posição.
- Quando o conteúdo central excede a altura disponível no desktop, essa coluna rola independentemente da lista de planejamento. Assim, o relógio, os detalhes e ações da meta ou sessão e Configurar Bloco permanecem alcançáveis. Conteúdo curto permanece centralizado.
- ConfirmModal (SC10) e menu de contexto (SC11) mantêm sua apresentação e comportamento existentes. O layout do Hub não altera ActiveSessionView nem a rolagem do catálogo de componentes de desenvolvimento.

## Interação

- O alvo define categoria e duração restante, bloqueando presets. Mostra o marco pai quando existe; desvincular restaura 45 minutos e seleção livre. Alvo concluído, desativado ou ausente após atualização é desmarcado.
- Ajustes permitem missão, categoria, duração livre de 5 a 180 minutos, escudo e áudio. Categorias podem ser criadas/editadas/desativadas, com proteção para categorias padrão e metas vinculadas.
- Ao abrir um modal sobre Ajustes, o painel fica inerte e suspende sua captura de teclado. O modal superior recebe foco, contém Tab/Shift+Tab e trata Escape. Ao fechar, o foco retorna ao acionador; se a desativação removeu esse botão, retorna a Nova Categoria.
- Iniciar chama `sessionStore.startSession()` e abre `ACTIVE_SESSION` em `main`. Havendo sessão ativa, apenas retorna à concentração.
- Um guard síncrono bloqueia início concorrente. Falha de inicialização bloqueia início por botão/teclado; falhas são exibidas e permitem retry.
- Espaço inicia/retorna somente fora de controles interativos, diálogos e menus, sem modificadores/repetição. Escape fecha o menu de contexto.
- A sessão ativa oferece pausa definida/livre, retomada, conclusão e interrupção confirmada no Hub. Preset/status/escudo refletem a sessão em execução.
- Dashboard/Estatísticas mostram foco por categoria; Histórico mostra sessões de hoje e retoma interrompidas quando nenhuma sessão está ativa. Ciclos abre o filtro de ciclo; Ajustes abre configuração.
- O mute vive no serviço de áudio e sobrevive à remontagem do Hub na execução do app. Todos os sons sintetizados o respeitam.

## Planejamento

O drawer recebe listas completas e filtra metas `ALL/FIXED/DAILY/CYCLE` e marcos `ACTIVE/COMPLETED/ARCHIVED/ALL` (arquivados incluem abandonados). Itens desativados são ocultos. Aba, seleção e expansão são controladas pelo container.

Menus permitem selecionar, concluir/reabrir, editar/desativar metas; vincular metas, editar, alterar status ou desativar marcos. Os modais existentes mantêm a guarda reativa de abertura em bloco único.

A contagem de metas ativas usa o progresso contextual do dia, incluindo metas fixas diárias concluídas ontem. Metas históricas exibidas dentro de marcos podem ser reabertas pelo menu mesmo quando não pertencem à lista de hoje; a atualização também recalcula o progresso do marco.

A alocação soma durações alvo de metas `CYCLE` ativas e não concluídas. O saldo é o disponível **hoje** em `dailyStatsStore`. A barra compara esses valores com limite visual de 100%; não representa capacidade persistida de ciclo.

## Design, Limites e Verificação

Em desenvolvimento, `#preview` ou Ctrl+Shift+P abre `ComponentPreview` por import dinâmico, sem montar o Hub. A página mostra os 12 componentes isolados e uma composição de stage/drawer com dados locais: progresso 0/60/100%, quatro temas, áudio, presets, filtros, seleção, expansão e sessão simulada. Callbacks usam somente estado falso, sem stores ou APIs nativas.

Produção ignora hash/atalho de preview e não inclui seu código JavaScript. Hash, desmontagem e importações atrasadas são tratados; falhas de carregamento têm retry e retorno ao Hub.

`DESIGN.md` fornece cores, fontes/tamanhos, raios, espaçamento, sombras, bordas e movimento para Tailwind/CSS. O Hub não usa kraft, fitas ou medidor ROM de 12 blocos. Schema, progresso e serviços de timer/notificação permanecem existentes.

Redesign de `ActiveSessionView` e decomposição dos modais são trabalhos separados. PiP foi retirado; consulte [janela única](widget-pip.md).

`pnpm test`, `pnpm check`, `pnpm build` e `pnpm test:e2e` verificam componentes, integração, tokens e geometria/renderização do Hub. Playwright roda separado do Vitest/jsdom; seus fixtures importam o URL exato do módulo de stores já carregado para manter a mesma identidade de stores da interface. Para isolar o servidor de outro worktree, defina `MARROW_E2E_PORT` com uma porta livre; o Playwright iniciará seu próprio Vite sem reaproveitar um servidor existente. Testes do Hub usam stores reais com repositórios em memória; componentes puros montam com props sem banco ou APIs nativas.

## Verificação no navegador

A suíte `hub` usa a fixture `hub-dense` em 1336×768 e 1920×1080. Ela verifica rolagem interna, abertura e fechamento de painéis, menus e diálogos, atalhos e restauração do foco. O Playwright complementa a cobertura de clique direito e navegação com Shift+Tab. [Comandos e fixtures](../../bombadil/README.md)
