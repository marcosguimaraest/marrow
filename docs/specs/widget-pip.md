# Especificação: Janela Única e Retirada do PiP

O PiP foi retirado conforme [ADR 0016](../adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md). Este arquivo mantém o endereço histórico; os comportamentos anteriores estão nos ADRs 0009 e 0013, agora superados.

## Contrato Atual

- `tauri.conf.json` declara somente `main`; capacidades nativas são concedidas somente a ela.
- `IWindowManager` expõe `toExpandedMode()` e `minimize()`. Restaurar desminimiza, mostra e foca a janela principal.
- `windowStore` mantém `HUB` ou `ACTIVE_SESSION`. Início/retomada abrem a concentração em `main`.
- A sessão continua ao voltar ao Hub, perder foco ou minimizar. Pausa, retomada, conclusão e interrupção usam diretamente `sessionStore` e `SessionService`.
- O menu da bandeja oferece Abrir Marrow e Sair. Clique na bandeja ou reabertura por instância única restaura `main`.
- Não há `MiniWidgetView`, janela `widget`, métodos de PiP, coordenadas/fixação/pílula ou bridge cross-window.

## Verificação

- `tests/single-window-config.test.js`: somente `main` em configuração/capacidades e ausência de caminhos nativos de widget.
- `src/infra/tauri-window-adapter.test.ts`: restauração/minimização, limites nativos e fallback web.
- `src/stores/window-store.test.ts` e `session-store.test.ts`: navegação e ações diretas.
- `cargo check --offline --manifest-path src-tauri/Cargo.toml`: compilação nativa.
- Smoke nativo no Windows (2026-11-13), com identificador e SQLite exclusivos de QA: clique esquerdo na bandeja e Abrir Marrow restauraram/focaram `main`; a segunda instância saiu e restaurou a original sem duplicar a sessão. Um bloco de cinco minutos terminou enquanto minimizado, persistiu 300 segundos como concluído, retornou ao Hub e gerou toast confirmado no histórico de notificações do Windows. Nenhuma janela PiP foi criada.
