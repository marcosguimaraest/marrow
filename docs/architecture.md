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
- **Design System:** Organic Collage & Raw Data (Epilogue, Space Grotesk, JetBrains Mono, brutalist offsets, washi tapes)

## 3. Arquitetura em Camadas e Princípios SOLID

```mermaid
graph TD
    subgraph UI ["Camada de Apresentação (Svelte Components)"]
        ExpandedHubView["Janela Expandida: Hub de Início"]
        ActiveSessionView["Janela Expandida: Sessão Ativa"]
        MiniWidgetView["Mini Widget Overlay (Always on Top)"]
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
        TauriWindowManager["TauriWindowManager (Blur / Resize)"]
    end

    ExpandedHubView --> Stores
    ActiveSessionView --> Stores
    MiniWidgetView --> Stores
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

## 4. Modos de Janela e Comportamento de Foco
1. **Janela Expandida (Hub & Sessão Ativa):**
   - Janela padrão para configurar a missão, território e acompanhar o cronômetro monumental.
2. **Mini Widget (Overlay Always on Top):**
   - Janela compacta brutalista flutuante.
   - **Gatilho de Blur:** Quando a sessão está ativa e o usuário clica fora da janela para trabalhar em outro aplicativo, a janela transita automaticamente para o modo Widget Always-on-top.
   - **Minimização:** Permanece ativa em segundo plano emitindo feedback sonoro e notificação ao finalizar.
   - **Restauração/Expansão:** Clique em "EXPANDIR APP" restaura a visão expandida.
