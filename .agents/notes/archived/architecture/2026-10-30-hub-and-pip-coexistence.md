# Agent Note: Coexistência do Hub e Widget e foco em segundo plano

Status: implemented
Archived: 2026-12-04

Registro histórico da coexistência que motivou a separação entre sessão e navegação.

- **Status:** Aceito
- **Data:** 2026-10-30
- **Decisores:** Usuário e Antigravity

> As partes de PiP/coexistência foram superadas pelo [ADR 0016](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md). Navegação não destrutiva e proteção contra timers concorrentes permanecem vigentes.

## Contexto
Anteriormente ([decisão da janela PiP](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0009-pip-secondary-window-and-cross-window-sync.md)), havia a regra estrita de que a janela principal (`main`) e a secundária (`widget`) nunca deveriam estar visíveis simultaneamente. Na prática diária de uso, essa restrição gerava atrito:
1. O usuário desejava manter a tela principal aberta no Hub Inicial (inspecionando notas, metas e stamps do dia) enquanto a janela secundária do Mini Widget contava o tempo no canto da tela.
2. Clicar em "HUB INICIAL" na tela de concentração provocava o retorno visual ao Hub sem persistir o tempo focado e sem indicar no Hub que a sessão continuava em execução.
3. Ao disparar uma nova sessão a partir do Hub, a instância anterior de `TimerEngine` não era cancelada, causando o glitch de tempos concorrentes piscando no widget.

O usuário solicitou explicitamente a alteração da regra de negócio para permitir a coexistência das janelas e a navegação fluida entre o Hub e a Concentração.

## Decisão
1. **Coexistência de Janelas:**
   - Atualizados os comandos Rust `show_widget_window(app, keep_main: Option<bool>)` e `expand_from_widget_window(app, keep_widget: Option<bool>)`.
   - A janela principal pode permanecer aberta no Hub Inicial enquanto o Mini Widget PiP permanece visível e contando o tempo no canto da tela.
2. **Card de Sessão Ativa no Hub Inicial:**
   - No Hub Inicial (`ExpandedHubView`), enquanto houver uma sessão ativa, o formulário de "Começar os Trabalhos" é substituído pelo **Card de Controle de Sessão Ativa**.
   - Esse card traz o cronômetro em tempo real sincronizado, barra de progresso, botão de destaque `[ ⤢ IR PARA O MENU CONCENTRAÇÃO ]` (que leva à tela monumental de foco), botão `[ ⧉ ABRIR MINI WIDGET (PiP) ]` e ações rápidas de Pausa, Selagem (`HONK!`) e Interrupção.
   - Um chip luminoso reativo é exibido no cabeçalho do Hub para navegação rápida de retorno ao foco.
3. **Navegação Não-Destrutiva:**
   - Clicar em `< HUB INICIAL` na tela de concentração apenas altera a visualização da janela principal, mantendo a sessão de foco perfeitamente ativa em segundo plano sem perda de tempo ou corrupção de dados.
4. **Proteção Contra Múltiplos Temporizadores:**
   - `TimerEngine` recebeu método `destroy()` com garantia de limpeza de `setInterval`.
   - `SessionService.startSession` e `resumeInterruptedSession` realizam a limpeza defensiva de qualquer timer ou intervalo de pausa pendente antes de instanciar novo relógio, eliminando de forma definitiva o glitch de tempos duplicados piscando no widget.

## Consequências
- **Positivas:**
  - Experiência fluida: o usuário pode consultar qualquer informação no Hub sem medo de perder sua contagem de tempo.
  - O Mini Widget pode ficar fixado no canto da tela enquanto a tela principal continua útil no Hub.
  - Eliminação completa de glitches visuais e de concorrência no temporizador.
- **Negativas / Atenção:**
  - Como ambas as janelas podem estar visíveis ao mesmo tempo, a reatividade e a sincronização via `ICrossWindowBridge` devem ser rigorosamente preservadas.
