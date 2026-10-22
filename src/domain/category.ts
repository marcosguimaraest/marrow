export interface Category {
  id: string;
  name: string;
  icon: string;
  colorToken?: string;
  isDefault?: boolean;
  isActive?: boolean;
  createdAt: string;
}

export interface CreateCategoryParams {
  id?: string;
  name: string;
  icon: string;
  colorToken?: string;
}

export interface UpdateCategoryParams {
  name?: string;
  icon?: string;
  colorToken?: string;
}

export interface DefaultCategorySeed {
  id: string;
  name: string;
  icon: string;
  colorToken?: string;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  {
    id: 'cat_journal',
    name: 'JOURNAL',
    icon: 'auto_stories',
    colorToken: 'amber-gold',
  },
  {
    id: 'cat_dev',
    name: 'CÓDIGO & DEV',
    icon: 'terminal',
    colorToken: 'forest-dark',
  },
  {
    id: 'cat_writing',
    name: 'ESCRITA & ZINE',
    icon: 'history_edu',
    colorToken: 'terracotta',
  },
  {
    id: 'cat_study',
    name: 'ESTUDO & LEITURA',
    icon: 'menu_book',
    colorToken: 'terracotta-dark',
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
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}
