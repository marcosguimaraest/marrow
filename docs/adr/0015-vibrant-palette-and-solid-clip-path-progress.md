# 0015. Paleta Analógica Vívida e Preenchimento Sólido de Metas com Recorte (Clip-Path)

## Status
Aceito

## Contexto
Anteriormente, o preenchimento de progresso das metas utilizava uma lavagem com opacidade reduzida (`bg-terracotta/25`, `bg-forest-dark/25`, `bg-ink-black/15`), o que resultava em cores visualmente apagadas e desbotadas em contraste com o fundo Kraft. Além disso, os tons base da paleta (`#9b4511` para terracota e `#0d3721` para floresta) apresentavam pouca saturação e luminosidade, aproximando-se excessivamente de tons escuros/acinzentados.

## Decisão
1. **Intensificação da Paleta Cromática:**
   - **Terracota:** atualizado para `#c04b12` (terracota vibrante, quente e expressivo).
   - **Floresta:** atualizado para `#13542e` (verde floresta profundo, esmeralda-pinho vivo e nítido).
   - **Âmbar:** atualizado para `#f2a900` (ouro âmbar luminoso e saturado).
   - **Nanquim:** atualizado para `#181816` (nanquim gráfico profundo e autêntico).
2. **Preenchimento Sólido 100% no Progresso:**
   - O preenchimento da meta em andamento passa a utilizar a cor 100% sólida da meta (`progressFill` sólido), com a mesma força e presença cromática da finalização.
3. **Tipografia Adaptativa de Alto Contraste via `clip-path`:**
   - O card de meta em andamento utiliza uma sobreposição recortada via CSS `clip-path: inset(0 calc(100% - percentage) 0 0)`.
   - A porção sob o preenchimento sólido exibe tipografia clara de alto contraste (`text-surface-bright`) e badges adaptados.
   - A porção restante sobre o papel Kraft preserva a tipografia e badges escuros originais (`text-ink-black`), proporcionando legibilidade perfeita em qualquer percentual de progresso.

## Consequências
- A interface ganha vivacidade, elegância e impacto visual imediato, eliminando o aspecto desbotado das barras de progresso.
- Legibilidade perfeita garantida tanto em 1% quanto em 99% de progresso, sem conflito de contraste entre texto e fundo.
- Coerência total entre as amostras de seleção dos modais e a renderização dos cards no Hub Expandido.
