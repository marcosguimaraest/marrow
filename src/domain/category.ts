export interface Category {
  id: string;
  name: string;
  icon: string;
  colorToken?: string;
  isDefault?: boolean;
  createdAt: string;
}

export interface Subactivity {
  id: string;
  categoryId: string;
  name: string;
  createdAt: string;
}

export interface CreateCategoryParams {
  id?: string;
  name: string;
  icon: string;
  colorToken?: string;
}

export interface CreateSubactivityParams {
  id?: string;
  categoryId: string;
  name: string;
}

export interface DefaultCategorySeed {
  id: string;
  name: string;
  icon: string;
  colorToken?: string;
  defaultSubactivities: string[];
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  {
    id: 'cat_journal',
    name: 'JOURNAL',
    icon: 'auto_stories',
    colorToken: 'amber-gold',
    defaultSubactivities: [
      'Reflexão Semanal',
      'Brain Dump',
      'Registro de Hábitos',
      'Páginas Matinais',
    ],
  },
  {
    id: 'cat_dev',
    name: 'CÓDIGO & DEV',
    icon: 'terminal',
    colorToken: 'forest-dark',
    defaultSubactivities: [
      'Refatoração',
      'Implementação',
      'Code Review',
      'Bugfix',
    ],
  },
  {
    id: 'cat_writing',
    name: 'ESCRITA & ZINE',
    icon: 'history_edu',
    colorToken: 'terracotta',
    defaultSubactivities: [
      'Draft de Artigo',
      'Edição',
      'Notas',
      'Pesquisa',
    ],
  },
  {
    id: 'cat_study',
    name: 'ESTUDO & LEITURA',
    icon: 'menu_book',
    colorToken: 'terracotta-dark',
    defaultSubactivities: [
      'Livros Técnicos',
      'Artigos',
      'Cursos',
      'Anotações',
    ],
  },
];

export function createCategoryEntity(params: CreateCategoryParams): Category {
  const id = params.id || `cat_${crypto.randomUUID()}`;
  return {
    id,
    name: params.name.trim().toUpperCase(),
    icon: params.icon.trim(),
    colorToken: params.colorToken,
    isDefault: false,
    createdAt: new Date().toISOString(),
  };
}

export function createSubactivityEntity(params: CreateSubactivityParams): Subactivity {
  const id = params.id || `sub_${crypto.randomUUID()}`;
  return {
    id,
    categoryId: params.categoryId,
    name: params.name.trim(),
    createdAt: new Date().toISOString(),
  };
}
