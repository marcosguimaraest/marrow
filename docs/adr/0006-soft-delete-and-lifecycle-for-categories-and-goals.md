# 0006. Soft Delete e Ciclo de Vida para Categorias, Sub-atividades e Metas

## Status
Aceito

## Contexto
Com o uso contínuo do Marrow, usuários necessitam corrigir nomes, trocar ícones e remover territórios de trabalho, intenções (sub-atividades) e compromissos (metas) que deixaram de fazer sentido na rotina. No entanto, uma exclusão física direta (`HARD DELETE`) em banco de dados destruiria o histórico acumulado de sessões passadas ou causaria inconsistências de integridade referencial em métricas agregadas e estatísticas diárias.

## Decisão
1. **Padrão Soft Delete Universal (`is_active`):**
   - Adicionar a coluna `is_active INTEGER DEFAULT 1` nas tabelas `categories`, `subactivities` e `goals`.
   - Listagens ativas da interface e disparadores filtram estritamente por `is_active = 1` (`isActive !== false`).
   - A desativação não exclui os registros de sessões anteriores (`sessions`), mantendo intactos todos os stamps selados e minutos focados.
2. **Proteção de Categorias Padrão:**
   - As 4 categorias fundamentais de seed (`cat_dev`, `cat_journal`, `cat_writing`, `cat_study`) podem ter seus nomes e ícones customizados, mas não podem ser desativadas.
3. **Bloqueio de Desativação por Dependência de Metas:**
   - Categorias personalizadas não podem ser desativadas se houver metas ativas apontando para elas. O usuário é avisado para desativar ou reatribuir as metas antes de desativar a categoria.
4. **Desativação em Cascata de Sub-atividades:**
   - Ao desativar uma categoria, suas sub-atividades ativas são desativadas automaticamente.
5. **Ações Rápidas na UI (Analog Brutalism):**
   - Cards de metas: botões diretos de editar e desativar no topo do card.
   - Chips de sub-atividades: edição inline e botão de remoção acionados no hover.
   - Cards de categorias: botões sutis no hover para edição e desativação com diálogo de confirmação estilizado.

## Consequências
- Histórico de tempo rastreado e métricas agregadas continuam 100% consistentes e imutáveis.
- Migração transparente em bancos SQLite existentes sem perda de dados.
