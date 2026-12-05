# Agent Note: PiP em card único e remoção de modos redundantes

Status: implemented
Archived: 2026-12-04

Registro histórico da apresentação da janela PiP já retirada.

- **Status:** Superado pelo [ADR 0016](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md)
- **Data:** 2026-10-28
- **Decisores:** Usuário e Antigravity

## Contexto
O layout inicial da janela secundária de Picture-in-Picture continha uma barra de cabeçalho destacada com borda preta divisória, o título textual "MARROW OVERLAY", botão de Always-on-Top (Pin), badge `ONLINE`, botão de expandir para janela cheia e um botão de recolhimento em modo pílula (`isPillMinimized`).
O usuário identificou que essa composição gerava poluição visual e sensação de controle artificial. O comportamento ideal, alinhado à Sessão de Concentração nativa do Windows e ao PiP do WhatsApp, é uma superfície contínua em formato de card flutuante, sem divisórias de barra de título, contendo apenas dois controles no topo: um para voltar para a janela principal e outro para fechar (ocultando para a bandeja enquanto o timer continua em segundo plano).

## Decisão
1. **Card Único e Superfície Contínua:** Eliminada a faixa de título artificial `MARROW OVERLAY` e a borda divisória superior. O componente `MiniWidgetView.svelte` opera agora como um card único brutalista (`bg-surface-bright border-2 border-ink-black rounded-[18px] shadow-xl`).
2. **Dois Controles de Topo:**
   - **Esquerda:** Botão de restauração (`open_in_full`) que transfere o usuário de volta à janela principal do app.
   - **Direita:** Botão de fechar (X) que oculta a janela para a bandeja (`hide_widget_window`), mantendo a contagem e as regras de sessão ativas no host engine.
3. **Descarte do Modo Pílula:** Removida a alternância de altura e a pílula recolhida, eliminando código morto e simplificando a interface.
4. **Always-on-Top Implícito:** A fixação no topo permanece habilitada por padrão (`alwaysOnTop: true`), dispensando botão de pin na UI.
5. **Ajuste de Dimensões:** Janela padronizada em 380x340px, garantindo visual compacto e proporções sem barras de rolagem.

## Consequências
- **Positivas:**
  - Visual minimalista e moderno, condizente com as referências do sistema operacional.
  - Eliminação de cliques e estados desnecessários (modo pílula descartado).
  - Experiência limpa sem perda de nenhuma funcionalidade de foco ou pausa.
- **Negativas / Atenção:**
  - Sem impacto negativo; retrocompatibilidade mantida com as APIs e testes existentes.
