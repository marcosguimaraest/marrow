# Marrow - Instruções e Diretrizes para Agentes

Projeto: **Marrow** - Gerenciador de tempo pessoal para desktop (Windows).
Stack principal: **Tauri 2 + Vite + Svelte (TypeScript)**.

## Protocolo de Memória e Workflow (OBRIGATÓRIO)

1. **Leitura (Cold Memory):**
   - Antes de propor mudanças em um domínio, verifique: `docs/specs/`, `docs/adr/` e `docs/architecture.md`.
   - NUNCA reverta uma decisão documentada em `docs/adr/` sem autorização explícita do usuário.

2. **Planejamento (Working Memory):**
   - Para qualquer feature ou refatoração não-trivial, NÃO escreva código de produção imediatamente.
   - Analise o código existente e tire dúvidas de requisitos.
   - Crie um plano enxuto em `docs/plans/YYYY-MM-DD-<nome-da-tarefa>.md` contendo:
     - Objetivo
     - Arquivos afetados
     - Mudanças de contrato/schema
     - Checklist de etapas testáveis
   - **Pare e aguarde aprovação humana do plano.**

3. **Execução Incremental (TDD):**
   - Após aprovação do plano, execute uma etapa do checklist por vez:
     - Escreva/atualize o teste correspondente e rode o comando de teste para confirmar a falha.
     - Implemente o código mínimo até o teste passar e o typecheck/linter ficarem limpos.
     - Marque o item como concluído (`[x]`) diretamente no arquivo em `docs/plans/`.

4. **Sincronização de Memória (Fechamento):**
   - Ao concluir todas as etapas do plano:
     - Atualize ou crie a especificação correspondente em `docs/specs/<dominio>.md` refletindo o estado final real do sistema.
     - Se uma escolha técnica importante foi tomada, registre um ADR curto em `docs/adr/`.
     - Remova o arquivo temporário de `docs/plans/`.
     - Sugira atualizações neste `AGENTS.md` APENAS se um comando mudou ou se descobrirmos uma armadilha crítica recorrente (mantenha este arquivo abaixo de 150 linhas).

## Comandos Principais

- Instalação: `pnpm install`
- Testes unitários: `pnpm test`
- Typecheck: `pnpm check`
- Executar em desenvolvimento: `pnpm tauri dev`
- Build de produção: `pnpm tauri build`

## Diretrizes de Design e Código
- **Desacoplamento de UI:** O usuário possui design próprio pronto. Mantenha a lógica de estado, timers e serviços totalmente isolados da casca visual (headless / composable stores).
- **Notificações:** Usar API nativa de notificações do Windows via plugin do Tauri (`@tauri-apps/plugin-notification`).
- **Modo Widget:** Janela com suporte a modo widget (compacto, sempre visível/área separada) e modo expandido.
- **Ciclo de Vida em Modais (Svelte 5):** Nunca declare `$: wasOpen = isOpen` separadamente de condicionais reativas (o compilador reordena topologicamente e quebra a inicialização). Isole guards de abertura sempre dentro de um bloco único: `$: if (isOpen) { if (!wasOpen) { initForm(); wasOpen = true; } } else { wasOpen = false; }`.
