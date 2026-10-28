# Especificação: Janela Secundária do Widget (Picture-in-Picture)

## 1. Visão Geral
O Mini Widget do Marrow é implementado como uma janela secundária dedicada (`WebviewWindow: "widget"`), desacoplada da janela principal (`main`). Ele opera como um overlay Picture-in-Picture (PiP) flutuante com controles brutalistas personalizados.

## 2. Características da Janela
- **Dimensões e Restrições:** 420px de largura por 380px de altura (modo completo, tamanho mínimo 380x340px sem barras de rolagem) e 420px por 56px (modo pílula).
- **Sem Molduras do SO e Cantos Arredondados:** `decorations: false` e `transparent: true`. O card possui bordas arredondadas suaves (`rounded-[18px]`, estilo Picture-in-Picture do WhatsApp), `overflow: hidden`, sombra suave e cabeçalho brutalista próprio com região de arrasto (`data-tauri-drag-region`).
- **Restrições de Janela:** `resizable: false`, `maximizable: false`, `minimizable: false`.
- **Ocultada da Barra de Tarefas:** `skipTaskbar: true`.
- **Prevenção de Roubo de Foco (`WS_EX_NOACTIVATE`):** A janela é configurada com `setFocusable(false)` / `focusable: false`. O usuário pode clicar nos botões de pausa, retomada, conclusão ou arrastar a janela sem que o foco do teclado saia do seu editor ou aplicativo de trabalho.

## 3. Posicionamento e Persistência
- **Posição Inicial PiP:** Calculada dinamicamente no canto inferior direito da tela principal com base na `workArea` do `primaryMonitor` (descontando a barra de tarefas do Windows) com margem de 20px.
- **Movimentação Livre:** O usuário pode arrastar o widget para qualquer monitor ou ponto da tela.
- **Persistência de Coordenadas:** Eventos `onMoved` gravam as coordenadas `(x, y)` em `localStorage` (`marrow_widget_coords`). Reaberturas subsequentes restauram a posição manual do usuário.

## 4. Controles Personalizados
- **Toggle Always-on-Top (Pin):** Botão no cabeçalho com indicador de estado (Amber ativo / Neutro inativo) que chama `setAlwaysOnTop` e persiste a preferência em `localStorage` (`marrow_widget_pin`).
- **Expandir para Janela Principal:** Botão `open_in_full` que oculta o widget (`hide()`), restaura a janela principal (`show()`) e foca (`setFocus()`).
- **Recolher / Expandir Pílula:** Botão de alternância que redimensiona a janela entre 240px e 64px.
- **Fechar (X):** Apenas oculta o widget (`hide()`), mantendo o bloco de foco e temporizador ativos em segundo plano.

## 5. Ciclo de Vida e Reabertura
- **Substituição Visual Mútua (Ativação Imediata):** Ao clicar em "Iniciar Concentração" ou "Retomar Bloco" no Hub, a janela principal é ocultada e o widget é exibido de forma atômica via comando Rust `show_widget_window`. Nunca há duas janelas do Marrow visíveis ao mesmo tempo.
- **Preservação de Estado da Janela Principal:** Durante a execução em modo widget, a janela principal (em background) mantém a visualização `ActiveSessionView`, garantindo que ao retornar via "Expandir" (`expand_from_widget_window`), ela reapareça instantaneamente na sessão ativa sem telas em branco.
- **Bandeja do Sistema (Tray):** Ícone na bandeja do Windows com opções de menu para abrir a janela principal, abrir o modo widget ou sair do app.
- **Single Instance:** Caso o usuário acione o atalho do Marrow enquanto uma sessão estiver ativa, a instância em execução detecta a sessão e exibe o widget. Caso a sessão tenha finalizado, restaura a janela principal.

## 6. Sincronização entre Janelas (DIP)
- **Host Engine:** A janela principal mantém o `SessionService`, SQLite, áudio e notificações.
- **Bridge de Eventos:** Implementada via `ICrossWindowBridge`:
  - `TauriCrossWindowBridge`: Utiliza `@tauri-apps/api/event` (`marrow://session-sync-state` e `marrow://session-sync-action`).
  - `InMemoryCrossWindowBridge`: Permite testes unitários rápidos e determinísticos com Vitest.
