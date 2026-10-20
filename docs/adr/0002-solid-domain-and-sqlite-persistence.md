# ADR 0002: Arquitetura SOLID, Banco SQLite e Ciclo de Vida de Sessões

- **Status:** Aceito
- **Data:** 2026-10-20
- **Decisores:** Usuário e Antigravity

## Contexto
O Marrow precisa evoluir de forma sustentável para suportar um dia completo de rastreamento de tempo consciente, análise futura de dados em dashboards e múltiplas visualizações (Janela Expandida, Sessão Ativa, Mini Widget flutuante com transição automática por evento de *blur* do Windows).
O sistema não deve ser uma solução descartável; requer rigor de engenharia com princípios SOLID, desacoplamento e cobertura de testes unitários via TDD.

## Decisão
1. **Padrões SOLID:**
   - Separação estrita em camadas: Domínio Puro, Serviços de Aplicação, Infraestrutura (Repositórios e Adaptadores Tauri) e Apresentação (Svelte Components & Stores).
   - Inversão de dependência via interfaces (`ISessionRepository`, `INotificationService`, `IWindowManager`, `IAudioService`).
2. **Persistência SQLite:**
   - Adotar SQLite local como banco de dados relacional estruturado desde o início.
   - Criar `InMemorySessionRepository` para garantir execução de testes unitários ultrarrápidos e isolados sem dependência de driver de banco real em ambiente de CI/CD.
3. **Mecânica de Sessão:**
   - Possibilidade de selar stamp a qualquer momento registrando o foco efetivo.
   - Suporte a interromper e retomar sessões interrompidas ocorridas no mesmo dia.
4. **Áudio Nativo Web Audio API:**
   - Sons sintetizados pelo navegador/webview (sem dependência de assets binários pesados), com interface pronta para sons customizados no futuro.
5. **Transição Inteligente de Janela:**
   - Transição automática da Janela de Sessão Ativa para o Mini Widget flutuante Always-on-top quando a janela do Marrow perde o foco (*blur*), garantindo que o usuário tenha o cronômetro visível sem precisar redimensionar manualmente.

## Consequências
- Código altamente escalável, pronto para novos relatórios, gráficos e filtros sem retrabalho.
- Testes 100% automatizados e determinísticos.
