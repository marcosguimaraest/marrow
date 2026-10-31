# 0011. Conclusão Antecipada de Metas e Paleta de Cores de Completude

## Status
Aceito

## Contexto
Anteriormente, as metas do Marrow só atingiam o status de completude quando o tempo de foco acumulado através de sessões atingia ou superava a duração planejada (`accumulatedSec >= targetDurationSec`). No entanto, no trabalho real e deliberado, uma entrega ou compromisso pode ser concluído antes do tempo estimado (por exemplo, terminar um artigo aos 42 minutos de uma meta de 45 minutos, ou concluir um estudo na metade do tempo). Além disso, todas as metas concluídas assumiam obrigatoriamente a cor verde floresta (`forest-dark`), impedindo que o usuário personalize a identidade cromática de suas metas assim como já ocorre com os Milestones.

## Decisão
1. **Conclusão Antecipada via Menu de Contexto:** Adicionar as opções "Concluir Meta" e "Reabrir Meta" ao menu de contexto (clique direito) do card da meta, alinhado ao ADR 0010.
2. **Paleta de Completude Configurável:** Permitir a seleção entre as 4 cores analógicas (`FOREST`, `AMBER`, `TERRACOTTA`, `INK`) no modal de criação e edição da meta, persistida na coluna `color_theme` no SQLite (com valor padrão `FOREST`).
3. **Preenchimento Visual Sólido Total:** Ao ser concluída (por tempo ou antecipadamente), o card preenche 100% de sua superfície com a cor configurada, acompanhado de selo `✓` e texto de rodapé uniforme `✓ CONCLUÍDA`.
4. **Telemetria Limpa do Tempo Real:** Em vez de exibir a barra de fração (`42m / 45m`), quando concluída a telemetria passa a indicar apenas o tempo real acumulado (ex.: `⏱ 42m` ou `⏱ 0m`).
5. **Ciclo Diário para Metas Fixas (`FIXED_DAILY`):** Para metas recorrentes diárias, a conclusão antecipada aplica-se exclusivamente à data local em que foi concluída (`completedAt`). No dia seguinte, a meta reinicia seu ciclo automaticamente como ativa/zerada.
6. **Desmarcação Automática de Alvo:** Caso a meta concluída seja o alvo de foco ativo do aplicativo, o alvo é desmarcado automaticamente para preservar a integridade do próximo bloco de foco.

## Consequências
- Alta flexibilidade para o usuário encerrar suas metas quando o trabalho estiver pronto, sem necessitar rodar sessões "fictícias" para preencher o tempo restante.
- Fidelidade à ergonomia limpa e estética Analog Brutalism com menus de contexto acessíveis.
- Total retrocompatibilidade com o banco existente através da migração idempotente de `color_theme` no SQLite.
