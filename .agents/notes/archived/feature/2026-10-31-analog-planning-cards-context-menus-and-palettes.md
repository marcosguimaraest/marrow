# Agent Note: Redesign de cards, menus de contexto e paletas para marcos

Status: implemented
Archived: 2026-12-04

Registro histórico da apresentação anterior dos cards.

## Status
Aceito

## Contexto
Os cards de Metas e Milestones do Hub Expandido apresentavam pequenos botões de ação na face do card (editar, excluir, atalhos) e elementos de telemetria envoltos em cápsulas/pílulas redundantes, causando ruído visual e densidade excessiva. Ao mesmo tempo, inspirando-se em interfaces de produtividade modernas com blocos de progresso horizontais e datas em estilo contínuo, surgiu a necessidade de simplificar e elevar a ergonomia visual do Marrow sem perder sua essência **Analog Brutalism** (bordas carimbo, sombras duras, cores autênticas e tipografia artesanal).

## Decisão
1. **Tipografia Harmônica:** Inclusão da família **Plus Jakarta Sans** para os títulos, datas e telemetria limpa em sentence-case, complementando os títulos e numerais de impacto em **Clash Display**.
2. **Split Progress Fill Sólido e Contínuo:** As metas em andamento preenchem o fundo do card da esquerda para a direita na cor original âmbar ouro (`amber-gold`), sem linha divisória preta, enquanto metas concluídas assumem preenchimento total em verde floresta denso (`forest-dark`).
3. **Telemetria de Tempo Desencapsulada:** O tempo investido e a meta (`⏱ 35 min / 1h 20 min` ou `⏱ 1h 20 min`) passam a ser exibidos diretamente como texto puro com ícone de cronômetro no rodapé à direita, sem cápsulas ou bordas arredondadas.
4. **Ergonomia Desacoplada com Menu de Contexto (Opção C):** Remoção de todos os botões de ação da face do card. O clique esquerdo seleciona o alvo de foco, enquanto o clique direito (`contextmenu`) abre um menu suspenso nativo e acessível para edição, conclusão e desativação.
5. **Milestones Bicolores com Paleta Curada:** Adoção de cabeçalhos bicolores para os Milestones com escolha do usuário entre 4 combinações recomendadas da paleta do Marrow (`FOREST`, `AMBER`, `TERRACOTTA`, `INK`), acompanhados de datas em formato contínuo (`25 out — 02 nov`).
6. **Telemetria Diária nas Categorias:** Exibição do tempo investido no dia de hoje no canto inferior direito de cada território de trabalho no Disparador de Hiperfoco.

## Consequências
- A interface ganha respiro, legibilidade e elegância imediatos, mantendo 100% da identidade Analog Brutalism.
- O Bento Grid de 3 colunas permanece estruturalmente intacto, com sincronização automática entre categorias, metas e marcos.
- Retrocompatibilidade total garantida pelo valor padrão `FOREST` na migração do schema SQLite.
