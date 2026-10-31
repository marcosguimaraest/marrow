# Especificação: Janela Secundária do Widget (Picture-in-Picture)

## 1. Visão Geral
O Mini Widget do Marrow é implementado como uma janela secundária dedicada (`WebviewWindow: "widget"`), desacoplada da janela principal (`main`). Ele opera como um overlay Picture-in-Picture (PiP) flutuante formatado como um card único, minimalista e contínuo, inspirado no estilo da Sessão de Concentração do Windows e do PiP do WhatsApp.

## 2. Características da Janela
- **Dimensões e Restrições:** 380px de largura por 340px de altura (tamanho mínimo 360x320px sem barras de rolagem).
- **Sem Molduras do SO e Cantos Arredondados:** `decorations: false` e `transparent: true`. O card possui bordas arredondadas suaves (`rounded-[18px]`), `overflow: hidden`, sombra suave e superfície contínua integrada (sem divisórias de barra de título artificial), com região de arrasto (`data-tauri-drag-region`).
- **Restrições de Janela:** `resizable: false`, `maximizable: false`, `minimizable: false`.
- **Ocultada da Barra de Tarefas:** `skipTaskbar: true`.
- **Fixação no Topo Permanente:** `alwaysOnTop: true` por padrão, sem poluição de botão manual de pin no layout.
- **Prevenção de Roubo de Foco (`WS_EX_NOACTIVATE`):** A janela é configurada com `setFocusable(false)` / `focusable: false`. O usuário pode interagir com os controles ou arrastar a janela sem desviar o teclado de editores e aplicativos de trabalho.

## 3. Posicionamento e Persistência
- **Posição Inicial PiP:** Calculada dinamicamente no canto inferior direito da tela principal com base na `workArea` do `primaryMonitor` (descontando a barra de tarefas do Windows) com margem de 20px.
- **Movimentação Livre:** O usuário pode arrastar o widget para qualquer monitor ou ponto da tela.
- **Persistência de Coordenadas:** Eventos `onMoved` gravam as coordenadas `(x, y)` em `localStorage` (`marrow_widget_coords`). Reaberturas subsequentes restauram a posição manual do usuário.

## 4. Controles Minimalistas do Card
O topo do card é integrado organicamente à superfície e possui apenas dois controles nas extremidades:
- **Expandir / Voltar para a Janela Principal (Topo Esquerdo):** Botão `open_in_full` que oculta o widget (`hide()`), restaura a janela principal (`show()`) e transfere o foco (`setFocus()`).
- **Título Contextual (Centro):** Indicador visual de pulso e nome da categoria ativa ou 'Sessão de Concentração', com região de arrasto (`data-tauri-drag-region`).
- **Fechar / Ocultar para Bandeja (Topo Direito):** Botão `close` que oculta o widget (`hide()`), mantendo a sessão de foco e o temporizador ativos em segundo plano sem qualquer interrupção.

## 5. Ciclo de Vida e Reabertura
- **Substituição Visual e Coexistência com o Hub:** Ao clicar em "Iniciar Concentração" ou "Retomar Bloco" no Hub, a janela do widget é exibida de forma atômica via comando Rust `show_widget_window`. O usuário tem a flexibilidade de manter a tela principal aberta no Hub Inicial enquanto a secundária (Widget PiP) exibe o cronômetro no canto da tela, através da opção de manter janelas coexistindo (`keep_main` / `keep_widget`).
- **Preservação de Estado da Janela Principal:** Durante a execução em segundo plano, a janela principal pode alternar livremente entre `ExpandedHubView` e `ActiveSessionView` sem interromper a contagem do foco. Ao retornar via "Expandir" (`expand_from_widget_window`), ela reaparece instantaneamente na sessão ativa (`ActiveSessionView`) sem telas em branco.
- **Bandeja do Sistema (Tray):** Ícone na bandeja do Windows com opções de menu para abrir a janela principal, abrir o modo widget ou sair do app.
- **Single Instance:** Caso o usuário acione o atalho do Marrow enquanto uma sessão estiver ativa, a instância em execução detecta a sessão e exibe o widget. Caso a sessão tenha finalizado, restaura a janela principal.

## 6. Sincronização entre Janelas (DIP)
- **Host Engine:** A janela principal mantém o `SessionService`, SQLite, áudio e notificações.
- **Bridge de Eventos:** Implementada via `ICrossWindowBridge`:
  - `TauriCrossWindowBridge`: Utiliza `@tauri-apps/api/event` (`marrow://session-sync-state` e `marrow://session-sync-action`).
  - `InMemoryCrossWindowBridge`: Permite testes unitários rápidos e determinísticos com Vitest.
