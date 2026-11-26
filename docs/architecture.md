# Arquitetura do Sistema - Marrow

## 1. Visão Geral e Filosofia
O **Marrow** é um utilitário desktop pessoal para rastreamento de tempo consciente ao longo de todo o dia desperto, ajudando a contrapor tempo deliberado em territórios essenciais de vida contra o tempo não rastreado (*untracked* / *doomscrolling*).
Princípio: *"Sua atenção é o osso. Não entregue aos algoritmos."*

## 2. Stack Tecnológica
- **Shell Desktop:** Tauri 2 (Rust)
- **Frontend Core:** Vite + Svelte (TypeScript)
- **Banco de Dados Local:** SQLite estruturado via Tauri SQL plugin (`tauri-plugin-sql`)
- **Notificações:** `@tauri-apps/plugin-notification` (Toasts nativos do Windows)
- **Áudio:** Web Audio API (sintetizador nativo para chimes e HONK!)
- **Testes:** Vitest (TDD rigoroso para domínio, repositórios e serviços)
- **Design System:** Neo-Brutalism Pure; tokens em `DESIGN.md`, Clash Display para títulos/rótulos/métricas e Plus Jakarta Sans para texto.

## 3. Arquitetura em Camadas e Princípios SOLID

```mermaid
graph TD
    subgraph UI ["Camada de Apresentação (Svelte Components)"]
        ExpandedHubView["Janela Expandida: Hub de Início"]
        ActiveSessionView["Janela Expandida: Sessão Ativa"]
        HubComponents["Componentes puros: periféricos, relógio, drawer e cards"]
        Stores["Svelte Reactive Stores (Facade)"]
    end

    subgraph Domain ["Camada de Domínio & Aplicação (TypeScript Puro)"]
        TimerEngine["TimerEngine (SRP: Contagem e Ticks)"]
        SessionService["SessionService (Ciclo de Vida de Sessões)"]
        DailyStatsService["DailyStatsService (Mapeamento de Tempo Diário)"]
        AudioService["AudioService (Web Audio API)"]
    end

    subgraph Infrastructure ["Camada de Infraestrutura / Abstrações (DIP)"]
        ISessionRepo["ISessionRepository (Interface)"]
        SqliteSessionRepo["SqliteSessionRepository (SQLite)"]
        InMemorySessionRepo["InMemorySessionRepository (Testes)"]
        INotificationService["INotificationService (Interface)"]
        TauriNotificationAdapter["TauriNotificationAdapter (Windows Toast)"]
        IWindowManager["IWindowManager (Interface)"]
        TauriWindowManager["TauriWindowManager (Restaurar / Minimizar main)"]
    end

    ExpandedHubView --> Stores
    ActiveSessionView --> Stores
    ExpandedHubView --> HubComponents
    Stores --> TimerEngine
    Stores --> SessionService
    Stores --> DailyStatsService
    Stores --> AudioService
    Stores --> IWindowManager
    SessionService --> ISessionRepo
    SessionService --> INotificationService
    ISessionRepo <|.. SqliteSessionRepo
    ISessionRepo <|.. InMemorySessionRepo
    INotificationService <|.. TauriNotificationAdapter
    IWindowManager <|.. TauriWindowManager
```

### Princípios SOLID Aplicados:
1. **Single Responsibility (SRP):**
   - `TimerEngine`: Responsável estritamente pelo relógio e temporização.
   - `SessionService`: Gerencia transições de estado das sessões (iniciar, pausar, selar stamp, interromper).
   - `DailyStatsService`: Agrega blocos e calcula tempo consciente acumulado vs tempo não rastreado do dia.
   - `AudioService`: Responsável apenas pela síntese e reprodução sonora.
2. **Open/Closed (OCP):**
   - Novos territórios de vida, metas ou fontes de som podem ser estendidos sem modificar a lógica existente.
3. **Liskov Substitution (LSP):**
   - `InMemorySessionRepository` pode substituir perfeitamente `SqliteSessionRepository` em qualquer suite de teste.
4. **Interface Segregation (ISP):**
   - Interfaces enxutas e focadas: `ITimer`, `ISessionRepository`, `INotificationService`, `IWindowManager`.
5. **Dependency Inversion (DIP):**
   - O núcleo do sistema depende exclusivamente de abstrações (interfaces), nunca de implementações concretas do Tauri ou do navegador.

## 4. Janela Única e Comportamento de Foco

- Existe somente `main`. `windowStore` alterna entre `HUB` e `ACTIVE_SESSION`.
- Iniciar/retomar leva à concentração na janela principal. Voltar ao Hub preserva a sessão, com controles de pausa, retomada, conclusão e interrupção.
- Perder foco não exibe outra janela. Minimizar mantém o motor de sessão e as notificações funcionando.
- Bandeja e instância única desminimizam, mostram e focam `main`; o menu oferece abrir o aplicativo e sair.
- Não existem PiP, fixação/pílula, coordenadas de widget ou bridge entre webviews. Ver [ADR 0016](adr/0016-neo-brutalism-pure-composable-hub-and-single-window.md).

## 5. Composição do Hub e Tokens

- `ExpandedHubView` conecta stores/serviços, modais, atalhos, contexto e estados de carregamento/erro.
- Um modal sobre o painel de Ajustes suspende a captura de teclado do painel e o torna inerte; a ação pura `modalFocus` controla foco inicial, Tab/Shift+Tab, Escape e retorno ao acionador.
- `src/components/hub/` contém apresentação pura: props/callbacks, sem imports de stores, serviços ou Tauri.
- `SplitPlaneLayout` centraliza o relógio ou abre o drawer em duas colunas no desktop e empilhado no mobile. O drawer fechado fica inerte/oculto da árvore acessível; movimento reduzido é respeitado.
- No Hub desktop, `ExpandedHubView` mantém TopBar e BottomBar no fluxo normal e restringe `SplitPlaneLayout` à altura restante; o documento não rola nos viewports verificados de 1336×768, 1366×768, 1366×697 e 1920×1080. O drawer limita a rolagem à lista, com uma região separada para metas vinculadas dentro de milestones expandidos; a coluna central rola independentemente quando necessário. HubPanel mantém título/fechamento fora da rolagem de seu conteúdo. Veja ADR 0017 e a exceção de encaixe da SC1 em desktop no ADR 0019; breakpoints menores e janela compacta não fazem parte dessa decisão.
- O alvo define categoria e duração restante. Um guard síncrono impede início concorrente. Timer, persistência, progresso e notificações continuam nas camadas existentes.
- Tailwind lê o frontmatter de `DESIGN.md` para gerar utilitários e variáveis CSS. PostCSS declara a dependência e recarrega os tokens a cada rebuild; tokens somente de CSS também invalidam o cache.
- Testes do pipeline ficam em `tests/*.test.js`, fora do typecheck do frontend em `src`.
- O redesign de `ActiveSessionView` e a decomposição interna dos modais continuam adiados.
