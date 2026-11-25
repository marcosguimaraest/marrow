# Especificação: Domínio de Categorias de Trabalho

## 1. Conceito do Domínio
As **Categorias de Trabalho** organizam os blocos de atenção consciente em grandes territórios temáticos de foco (ex.: `JOURNAL`, `CÓDIGO & DEV`, `ESCRITA & ZINE`, `ESTUDO & LEITURA`).
*(Nota: O conceito legado de sub-atividades granulares foi descontinuado em favor da vinculação explícita de Metas e Milestones).*

## 2. Entidades de Domínio

```typescript
export interface Category {
  id: string; // Ex: 'cat_dev', 'cat_journal', ou UUID
  name: string; // Nome em maiúsculas (ex: 'CÓDIGO & DEV')
  icon: string; // Identificador de ícone Material Symbols
  colorToken?: string; // Token de cor brutalista opcional
  isDefault?: boolean; // Flag indicando categoria padrão do sistema
  isActive?: boolean; // Flag de soft delete (padrão true)
  createdAt: string; // ISO 8601
}

export interface UpdateCategoryParams {
  name?: string;
  icon?: string;
  colorToken?: string;
}
```

## 3. Schema Relacional SQLite

```sql
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color_token TEXT,
  is_default INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL
);
```

## 4. Regras de Negócio e Ciclo de Vida
1. **Edição:** Categorias (nome, ícone) podem ser editadas a qualquer momento. Categorias padrão do sistema também podem ser renomeadas e ter seus ícones atualizados.
2. **Desativação (Soft Delete):** A remoção de categorias é realizada através de desativação (`is_active = 0`), preservando integralmente o histórico de tempo e stamps de sessões passadas.
3. **Proteção de Categorias Padrão:** Categorias fundamentais do sistema (`isDefault: true` / `is_default: 1`) não podem ser desativadas.
4. **Validação de Metas Ativas:** Uma categoria personalizada não pode ser desativada se houver metas ativas vinculadas a ela. O usuário deve desativar as metas associadas previamente.

## 5. Categorias Padrão (Seed)
1. `cat_journal` (`JOURNAL` / `auto_stories`)
2. `cat_dev` (`CÓDIGO & DEV` / `terminal`)
3. `cat_writing` (`ESCRITA & ZINE` / `history_edu`)
4. `cat_study` (`ESTUDO & LEITURA` / `menu_book`)

## 6. Apresentação do Formulário de Criação e Edição
- O modal tem duas etapas explícitas: informar o nome e escolher um ícone entre os quinze identificadores já disponíveis.
- Avançar, voltar e escolher um ícone preservam o rascunho sem salvar. A gravação acontece apenas pela ação de salvar na etapa de ícone.
- Edição inicia com os valores atuais da categoria. A navegação das etapas não adiciona confirmação nem uma região própria de rolagem.

## Verificação no navegador

A suíte `planning` usa `planning-categories` para criar e editar categorias pela interface e verificar as proteções de desativação no repositório do navegador. [Comandos e fixtures](../../bombadil/README.md)
