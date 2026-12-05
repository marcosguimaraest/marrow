# Agent Note: Paleta de metas aplicada ao progresso e à finalização

Status: implemented
Archived: 2026-12-04

Registro histórico dos preenchimentos translúcidos, anteriores ao progresso sólido.

## Status
Aceito

## Contexto
O Marrow permite que o usuário personalize a identidade cromática das metas selecionando uma das quatro paletas analógicas (`FOREST`, `AMBER`, `TERRACOTTA`, `INK`). No entanto, o preenchimento horizontal do progresso em andamento (`accumulatedSec > 0`) no Hub Expandido utilizava a classe fixa `bg-amber-gold`, gerando uma disparidade visual: metas criadas em Floresta, Terracota ou Nanquim apresentavam barra de progresso em Âmbar e só assumiam a cor atribuída após serem concluídas (`isCompleted`).

## Decisão
1. **Módulo Centralizado de Temas (`src/domain/goal-theme.ts`):** Extrair e tipar as classes visuais de metas em função pura `getGoalThemeClasses`, desacoplando a lógica cromática da camada de componentes e viabilizando testes unitários dedicados.
2. **Preenchimento de Progresso Sincronizado:** O split-fill horizontal da meta passa a utilizar a classe `progressFill` correspondente ao seu `colorTheme`:
   - `FOREST`: tom pine green equilibrado (`bg-forest-dark/25`), preservando a legibilidade da tipografia escura sobre o fundo Kraft.
   - `AMBER`: tom ouro âmbar (`bg-amber-gold`).
   - `TERRACOTTA`: tom terracota equilibrado (`bg-terracotta/25`).
   - `INK`: tom nanquim/grafite técnico (`bg-ink-black/15`).
3. **Pílula de Porcentagem e Indicadores em Andamento:**
   - A pílula de porcentagem (`{percentage}%`) adota a classe `badgeProgress` com a cor e alto contraste do tema (`bg-forest-dark text-surface-bright`, etc.).
   - O ícone do indicador de status em andamento (`⏳`) passa a refletir `progressIndicator` na cor da meta.
4. **Finalização com Preenchimento Total:** Ao ser concluída (`isCompleted`), a meta continua preenchendo 100% da superfície com `cardBg` na cor sólida total e selo circular de checkmark `✓`.

## Consequências
- Fim da inconsistência visual onde metas de cores distintas ficavam amarelas durante o progresso.
- 100% de coerência cromática durante todo o ciclo de vida da meta (em andamento e concluída).
- Tipografia escura analógica preservada com alto contraste sobre o papel de fundo.
- 100% de cobertura por testes automatizados em `goal-theme.test.ts`.
