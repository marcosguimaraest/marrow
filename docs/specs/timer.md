# Especificação: Domínio Timer, Pausa Técnica & Mini Widget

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

## 4. Modos de Janela e Transição Automática
- **Hub Expandido:** Janela principal para seleção de território de vida, duração, missão e inspeção de stamps diários.
  - **Sessão Ativa em Segundo Plano:** O usuário pode retornar ao Hub Inicial a qualquer momento durante uma concentração ativa sem que a contagem seja interrompida ou perdida.
  - **Card de Controle de Sessão Ativa:** Enquanto houver foco ativo, o painel central do Hub substitui o formulário de início por um card de controle com display monumental do timer, chip no cabeçalho, botão destacado `[ ⤢ IR PARA O MENU CONCENTRAÇÃO ]`, botão `[ ⧉ ABRIR MINI WIDGET ]` e controles rápidos (Pausar, Retomar, Selar [HONK!] e Interromper).
  - **Bloqueio de Sessão Concorrente:** O início de novas sessões é protegido enquanto houver bloco ativo, impedindo corrupção de estado ou duplicidade de timers.
- **Sessão Ativa Expandida:** Cronômetro monumental com giz, barra de progresso híbrida (foco + pausa hachurada) e botões táteis de selagem e pausa.
- **Mini Widget Overlay (Always on Top):** Janela compacta flutuante (card 380x340px).
  - **Coexistência com o Hub:** Permite que a janela principal permaneça aberta no Hub Inicial enquanto a secundária (Widget PiP) conta o tempo no canto da tela.
  - **Transição por Blur:** Se o Marrow está em `ACTIVE_SESSION` e o usuário clica fora para interagir com outro aplicativo no Windows, a aplicação transita automaticamente para o modo Mini Widget Always-on-top.
  - Permite pausar, retomar, interromper e selar o stamp diretamente pelo widget.
  - **Transição por Conclusão de Bloco:** Ao expirar a contagem regressiva (`TimerEngine` em `COMPLETED`), o Marrow sela a sessão, atualiza os stores do dia e transita a janela automaticamente de volta para o Hub Inicial (`HUB`), tanto a partir da sessão expandida quanto do mini widget.
