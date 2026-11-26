# ADR 0019: Encaixe entre cards no planejamento desktop

- **Status:** Aceito, com autorização explícita do usuário para a exceção ao ADR 0017
- **Data:** 2026-11-25

## Contexto

O usuário solicitou que cada gesto de roda/trackpad termine no card vizinho da lista principal de Metas & Marcos. Isso substitui localmente a rolagem contínua e a proibição de interceptação dos itens 2 e 4 do ADR 0017, apenas na SC1 do Hub aberto em desktop (mínimo 768 px).

## Decisão

- `ExpandedHubView` habilita o comportamento por apresentação; `PlanningDrawer` mantém opt-in desligado por padrão. Um controlador TypeScript headless trata geometria, gestos e frames; a ação DOM local mede raízes diretas, observa mudanças e encaminha input elegível sem dependência nova.
- Medir posições reais de layout, alturas e padding assimétrico, limitar à extensão rolável e deduplicar destinos em até 1 px. Incluir extremos e limites de cards altos.
- Agrupar eventos até 120 ms de silêncio; saldo assinado de pelo menos 16 px escolhe somente o primeiro destino na direção. Acompanhar até 48 px e 45% da distância. Ajustar em 220 ms com ease-out cúbico, sem overshoot. Interrupção recomeça na posição visível.
- Com movimento reduzido, aplicar destino imediatamente após o gesto, sem acompanhamento; mudança para redução durante ajuste finaliza o destino.
- Cards altos permitem rolagem proporcional contínua até o limite do card; o próximo gesto pode sair. Entrar por baixo revela o fim. SC2 conserva rolagem nativa e encadeamento, sem iniciar snap externo.
- Manter teclado, scrollbar e toque nativos. Cancelar ao usar input nativo, fechar, mudar conteúdo/aba/filtro/expansão ou redimensionar; medir novamente no próximo gesto e limpar recursos ao desmontar.

## Consequências

O quadro fullscreen, outras superfícies e decisões restantes do ADR 0017 permanecem vigentes. Schema, stores, timers e APIs nativas não mudam. Testes determinísticos e Chromium cobrem a política e integração; Chrome completo é usado no Bombadil conforme ADR 0018. Verificação física de inércia em trackpad de precisão Windows continua pendente e não é substituída por eventos sintéticos.
