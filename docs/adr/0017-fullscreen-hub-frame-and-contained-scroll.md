# ADR 0017: Quadro Fullscreen do Hub e Rolagem Contida

- **Status:** Aceito
- **Data:** 2026-11-13

## Contexto

Ao abrir o planejamento, o conteúdo podia aumentar a altura do documento e deslocar a ação de foco e a navegação. Os painéis do Hub também precisam continuar utilizáveis com conteúdo denso, preservando os cards e o vocabulário visual existentes no fullscreen.

## Decisão

1. Nos alvos fullscreen de 1336×768 e 1920×1080, o Hub ocupa o viewport. TopBar e BottomBar ficam no fluxo normal e o stage central recebe somente a altura restante.
2. A lista principal de planejamento é uma região contínua de rolagem (SC1 B). A lista de metas vinculadas dentro de milestone expandido recebe sua própria região contínua, com o cabeçalho do milestone e a ação de vínculo fora dela (SC2 C).
3. Estatísticas, histórico e ajustes rolam dentro do conteúdo do HubPanel (SC4–SC6 B); título do painel e ação Fechar permanecem fora da região móvel.
4. O input contínuo e a apresentação de scrollbar existentes são mantidos. Não adicionar snapping, interceptação da roda, novos efeitos, políticas de reset ou outros limites de rolagem.
5. FocusSummary (SC3), ConfirmModal (SC10), menu de contexto (SC11), ActiveSessionView, timers, stores, contratos de domínio e janela nativa ficam fora desta decisão. Telas pequenas e tratamento de janela compacta permanecem adiados.

## Consequências

- O documento e o quadro do Hub não dependem de rolagem de página para manter foco e navegação disponíveis nos dois alvos.
- Conteúdo denso permanece alcançável através dos limites aprovados por superfície, mantendo a composição desktop e os tokens de `DESIGN.md`.
- A prova do layout exige Chromium real; testes jsdom isolados não comprovam geometria.
