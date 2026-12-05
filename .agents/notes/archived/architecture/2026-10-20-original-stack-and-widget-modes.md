# Agent Note: Seleção da stack tecnológica e arquitetura de widget

Status: implemented
Archived: 2026-12-04

Registro histórico da decisão original. A nota de runtime vigente delimita as cláusulas preservadas.

- **Status:** Aceito
- **Data:** 2026-10-20
- **Decisores:** Usuário e Antigravity

> A decisão de modos de janela foi superada pelo [ADR 0016](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md). As demais decisões permanecem vigentes.

## Contexto
O Marrow é um utilitário desktop para gerenciamento pessoal de tempo com processamento e dados locais.
O aplicativo precisa de baixo consumo de memória, inicialização rápida, interface moderna expansível em modo widget (semelhante ao widget de relógio do Windows) e suporte a notificações nativas do sistema operacional.
O usuário já possui um design gráfico pronto e prefere aplicar seus próprios componentes visuais sem que o assistente defina o estilo final.

## Decisão
1. **Shell Desktop:** Tauri 2 (Rust) para binário leve, consumo mínimo de memória RAM e integração direta com APIs nativas do Windows (notificações toast e controle de janela).
2. **Frontend UI:** Vite + Svelte com TypeScript para desenvolvimento ágil, reatividade simplificada e footprint ultraleve.
3. **Padrão Headless / UI Decoupled:** Toda a regra de negócio do timer, contagem regressiva e gatilhos de notificação deve ser encapsulada em módulos e stores desacoplados. A interface visual servirá como casca conectável, viabilizando a integração do design existente do usuário.
4. **Modos de Janela:** Estrutura pronta para modo widget compacto (semelhante ao widget do Windows, área separada da tela) com alternância para modo expandido.
5. **Notificações:** Uso de `@tauri-apps/plugin-notification` para disparar toasts nativos do Windows ao término do timer.

## Consequências
- **Positivas:**
  - Aplicação rápida, leve e com baixíssimo overhead de RAM comparado a Electron.
  - Facilidade de teste de regras de negócio com Vitest sem necessidade de emular o runtime Tauri.
  - Flexibilidade para o usuário aplicar seus próprios estilos CSS e componentes.
- **Negativas / Atenção:**
  - Requer o toolchain de Rust e ferramentas de compilação C++ instaladas no ambiente de desenvolvimento para gerar o binário desktop.
