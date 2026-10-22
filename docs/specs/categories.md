# Especificação: Domínio de Categorias de Trabalho & Sub-atividades

## 1. Conceito do Domínio
As **Categorias de Trabalho** organizam os blocos de atenção consciente em grandes territórios temáticos de foco (ex.: `JOURNAL`, `CÓDIGO & DEV`, `ESCRITA & ZINE`, `ESTUDO & LEITURA`).
Cada categoria pode conter **Sub-atividades** (tarefas ou intenções granulares como `Reflexão Semanal`, `Brain Dump`, `Refatoração`, etc.), criadas previamente ou adicionadas em tempo real durante a rotina.

## 2. Entidades de Domínio

```typescript
export interface Category {
  id: string; // Ex: 'cat_dev', 'cat_journal', ou UUID
  name: string; // Nome em maiúsculas (ex: 'CÓDIGO & DEV')
  icon: string; // Identificador de ícone Material Symbols
  colorToken?: string; // Token de cor brutalista opcional
  isDefault?: boolean; // Flag indicando categoria padrão do sistema
  createdAt: string; // ISO 8601
}

export interface Subactivity {
  id: string;
  categoryId: string;
  name: string;
  createdAt: string;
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
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subactivities (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subactivities_category_id ON subactivities (category_id);
```

## 4. Categorias Padrão (Seed)
1. `cat_journal` (`JOURNAL` / `auto_stories`): `Reflexão Semanal`, `Brain Dump`, `Registro de Hábitos`, `Páginas Matinais`.
2. `cat_dev` (`CÓDIGO & DEV` / `terminal`): `Refatoração`, `Implementação`, `Code Review`, `Bugfix`.
3. `cat_writing` (`ESCRITA & ZINE` / `history_edu`): `Draft de Artigo`, `Edição`, `Notas`, `Pesquisa`.
4. `cat_study` (`ESTUDO & LEITURA` / `menu_book`): `Livros Técnicos`, `Artigos`, `Cursos`, `Anotações`.
