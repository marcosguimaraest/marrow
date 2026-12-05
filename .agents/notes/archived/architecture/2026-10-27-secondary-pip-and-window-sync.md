# Agent Note: Janela secundária PiP e sincronização entre janelas

Status: implemented
Archived: 2026-12-04

Registro histórico da janela PiP já retirada.

- **Status:** Superado pelo [ADR 0016](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md)
- **Data:** 2026-10-27
- **Decisores:** Usuário e Antigravity

## Contexto
O modo widget anterior redimensionava a janela principal (`main`), o que provocava conflitos de layout, perda de referências visuais da janela maior e roubo de foco do teclado no Windows durante as transições de blur/foco. O usuário necessitava de uma experiência Picture-in-Picture real: janela secundária, tamanho fixo, não-focável (`WS_EX_NOACTIVATE`), oculta na barra de tarefas, com posicionamento manual persistente e Always-on-Top toggleable.

## Decisão
1. **Janela Secundária Independente:** Criada a janela `"widget"` no `tauri.conf.json` como uma `WebviewWindow` separada (`url: "index.html?view=widget"`), mantendo a janela principal (`main`) como o host engine de domínio, persistência SQLite e serviços de som.
2. **Prevenção de Roubo de Foco:** Ativação de `setFocusable(false)` na janela do widget. No Windows, essa diretiva aplica `WS_EX_NOACTIVATE`, permitindo que o usuário interaja com botões e arraste o widget sem desviar o teclado de editores e aplicativos de trabalho.
3. **Posicionamento Relativo e Persistência:** Posicionamento inicial calculado a partir da `workArea` do monitor principal (descontando a barra de tarefas do SO), com persistência automática de coordenadas manuais via `localStorage`.
4. **Sincronização Desacoplada (SOLID/DIP):** Criação da abstração `ICrossWindowBridge`, com implementações `TauriCrossWindowBridge` (via barramento de eventos do Tauri) e `InMemoryCrossWindowBridge` (para testes unitários no Vitest).
5. **Ciclo de Vida PiP e Substituição Atômica:** A troca visual entre janelas é coordenada por comandos nativos Rust (`show_widget_window` e `expand_from_widget_window`) com permissões granulares de ACL (`allow-show`, `allow-hide`, etc.) no Tauri 2. A janela principal oculta (`hide()`) automaticamente e o widget surge no canto PiP, mantendo a regra de que nunca ambas as janelas estão visíveis simultaneamente. O estado interno da janela principal preserva `ActiveSessionView` para evitar telas em branco. O botão fechar (X) apenas oculta o widget mantendo a sessão ativa. A reabertura é garantida via System Tray e plugin `single-instance`.
6. **Dimensões e Tamanho Mínimo:** Janela do widget padronizada em 420x380px (`minWidth: 380`, `minHeight: 340`) com `overflow: hidden`, garantindo que todo o conteúdo — missão, cronômetro, pausas rápidas, botão HONK! e botão Interromper — fique visível confortavelmente sem qualquer barra de rolagem.

## Consequências
- **Positivas:**
  - Experiência PiP autêntica sem distorção da janela principal.
  - Zero interrupções na digitação do usuário enquanto trabalha em outros softwares.
  - Testabilidade preservada (100% dos testes unitários continuam rodando sem necessidade de emular o runtime Tauri).
  - Persistência das preferências visuais e espaciais do usuário.
- **Negativas / Atenção:**
  - Janelas secundárias em Tauri exigem sincronização de mensagens entre instâncias webview via barramento de eventos.
