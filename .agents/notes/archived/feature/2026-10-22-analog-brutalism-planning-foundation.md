# Agent Note: Analog Brutalism, metas e categorias de trabalho

Status: implemented
Archived: 2026-12-04

Registro histórico da fundação visual e do planejamento original.

## Status
Aceito

> A identidade visual foi superada pelo [ADR 0016](https://github.com/marcosguimaraest/marrow/blob/18fcff8b0a65df3d8df839e9440f573af77b4df8/docs/adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md). Os contratos de metas/categorias permanecem vigentes.

## Contexto
O design original do Marrow evoluiu para a fundação **Analog Brutalism** (definida em `marrow_design/stitch_design_system_foundation`), integrando uma estética de caderno artesanal zine e papel milimetrado com alta disciplina tipográfica. Além da identidade visual, o produto necessitava de suporte para categorização dinâmica do tempo de trabalho (substituindo o enum rígido de 4 territórios fixos) e de um sistema de metas deliberadas com diferentes horizontes de tempo (fixas diárias, diárias pontuais e de ciclo).

## Decisão
1. **Tipografia Universal:** Adoção de **Clash Display** como fonte universal da aplicação (títulos, corpo de texto, botões e telemetria), complementada por ícones **Material Symbols Outlined**.
2. **Design Tokens Brutalistas:** Uso de sombras duras sem desfoque (`brutal-shadow`), bordas stamp pretas (`1.5px` e `2px`), textura milimetrada (`grid-paper`) e washi tapes táteis com rotações sutis (`-rotate-2`, `rotate-1`).
3. **Categorias e Sub-atividades:** Criação das tabelas relacionais `categories` e `subactivities` no SQLite, seedadas com as 4 categorias fundamentais (`JOURNAL`, `CÓDIGO & DEV`, `ESCRITA & ZINE`, `ESTUDO & LEITURA`) e suporte à criação dinâmica de novas categorias e sub-atividades inline.
4. **Vínculo Estrito Sessão -> Meta:** As metas acumulam progresso com base na seleção explícita da meta (`goal_id`) na sessão de foco.
5. **Horizontes de Metas:** Suporte aos tipos `FIXED_DAILY` (recorrente diário), `DAILY` (pontual) e `CYCLE` (semanal / longo prazo).

## Consequências
- A interface passa a refletir fielmente o protótipo Analog Brutalism com visual tátil e mecânico.
- As sessões tornam-se muito mais ricas e contextuais sem perder a compatibilidade com registros legados de `territory`.
- A arquitetura SOLID com inversão de dependências (DIP) foi mantida rigorosamente com interfaces de repositório e versões in-memory para testes unitários rápidos.
