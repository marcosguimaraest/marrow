# ADR 0016: Neo-Brutalism Pure, Hub Componível e Janela Única

- **Status:** Aceito
- **Data:** 2026-11-12

## Contexto

O Hub reunia apresentação e integração em cerca de 1.740 linhas. Tokens duplicados divergiam do design, e o PiP exigia outra webview e sincronização. O fluxo solicitado passa a controlar sessões pela janela principal, preservando os cards ricos existentes.

## Decisão

1. `DESIGN.md` fornece tokens e regras Neo-Brutalism Pure: branco, Clash Display e Plus Jakarta Sans substituem kraft, fitas e telemetria retrô no Hub.
2. Tailwind e PostCSS leem o frontmatter no build. PostCSS declara a dependência e recarrega a fonte; variáveis CSS também entram na chave de configuração para evitar cache obsoleto.
3. Componentes do Hub são puros, com props/callbacks, sem stores nem APIs nativas. `ExpandedHubView` conecta estado, serviços, modais e ações.
4. Existe somente `main`. Foram retirados PiP, comandos/menu de widget, posicionamento/fixação/pílula e bridge. Bandeja e instância única restauram a janela principal.
5. Permanecem a navegação não destrutiva, a proteção contra temporizadores concorrentes, o vínculo categoria/duração do alvo e as paletas/progresso sólido por `clip-path`.

## Decisões Superadas

- ADR 0001: somente modos de janela; stack, notificações e separação headless permanecem.
- ADR 0005: somente identidade visual; contratos de metas/categorias permanecem.
- ADRs 0009 e 0013: arquitetura e apresentação PiP retiradas.
- ADR 0014 de coexistência Hub/widget: partes de PiP retiradas; navegação em segundo plano e proteção do motor preservadas.
- ADRs de ciclo de vida dos modais, cores/progresso e vínculo do alvo continuam vigentes.

## Consequências

- Componentes montam com dados falsos, sem SQLite/Tauri, e podem ser testados isoladamente.
- A mesma sessão continua ao navegar/minimizar, sem IPC ou segunda instância de UI.
- Não houve mudança de schema. O resumo compara alocação das metas do ciclo com saldo diário existente, sem criar capacidade persistida de ciclo.
- Redesign da tela ativa e decomposição interna dos modais continuam adiados.
