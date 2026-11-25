# Especificação: Timer e pausa técnica

## 1. Escopo
O domínio do **Timer** é responsável pelo controle de contagem regressiva, gerenciamento de estado do temporizador, pausas técnicas estruturadas e acionamento de alertas sonoros (Web Audio API) e notificações nativas do Windows.

## 2. Máquina de Estados do TimerEngine
- `IDLE`: Temporizador parado. Aguardando disparo com duração definida.
- `RUNNING`: Contagem regressiva ativa (disparando ticks a cada segundo).
- `PAUSED`: Contagem de foco congelada.
- `COMPLETED`: Contagem zerada. Notificação disparada.

## 3. Pausa Técnica
- **Pausa Definida:** Temporizada em minutos pré-fixados (ex: 15 min, ajustável via steppers ▲ ▼). Ao expirar, emite alerta sonoro de pausa.
- **Pausa Livre / Indeterminada (`∞`):** Cronômetro de tempo decorrido, mantendo o foco congelado até que o usuário clique em `[ ▶ RETOMAR TRABALHO ]`.

## 4. Navegação e conclusão

O Hub e a concentração usam a janela principal. Retornar ao Hub preserva o bloco ativo e a contagem. O card da sessão permite pausar, retomar, concluir ou interromper o bloco e voltar à concentração. Uma sessão ativa impede iniciar outro temporizador. Ao expirar, o bloco é concluído e a interface volta ao Hub. [ADR 0016](../adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md)

A suíte `session` verifica que o foco permanece congelado nas duas pausas. A fixture `session-expiry` retoma um registro perto do fim e aguarda a expiração real. O histórico deve estabilizar com 1.800 segundos de foco.
