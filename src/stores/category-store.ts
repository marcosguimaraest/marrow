import { writable, type Readable } from 'svelte/store';
import type { ICategoryRepository } from '../domain/category-repository';
import type { Category, CreateCategoryParams, UpdateCategoryParams } from '../domain/category';

export interface CategoryStoreState {
  categories: Category[];
  selectedCategoryId: string;
  loading: boolean;
}

export interface CategoryStore extends Readable<CategoryStoreState> {
  init(): Promise<void>;
  selectCategory(categoryId: string): void;
  createCategory(params: CreateCategoryParams): Promise<Category>;
  updateCategory(id: string, params: UpdateCategoryParams): Promise<Category>;
  deactivateCategory(id: string): Promise<void>;
  refresh(): Promise<void>;
}

export function createCategoryStore(
  repository: ICategoryRepository,
  onCategoryChanged?: () => Promise<void> | void
): CategoryStore {
  const initialState: CategoryStoreState = {
    categories: [],
    selectedCategoryId: '',
    loading: false,
  };

  const { subscribe, set, update } = writable<CategoryStoreState>(initialState);

  async function notifyChanged(): Promise<void> {
    if (onCategoryChanged) {
      await onCategoryChanged();
    }
  }

  async function init(): Promise<void> {
    update(s => ({ ...s, loading: true }));
    await repository.init();
    const categories = await repository.findAll();
    const firstCat = categories[0];

    set({
      categories,
      selectedCategoryId: firstCat ? firstCat.id : '',
      loading: false,
    });
  }

  function selectCategory(categoryId: string): void {
    update(s => ({
      ...s,
      selectedCategoryId: categoryId,
    }));
  }

  async function createCategory(params: CreateCategoryParams): Promise<Category> {
    const newCat = await repository.createCategory(params);
    const categories = await repository.findAll();

    set({
      categories,
      selectedCategoryId: newCat.id,
      loading: false,
    });

    await notifyChanged();
    return newCat;
  }

  async function updateCategory(id: string, params: UpdateCategoryParams): Promise<Category> {
    const updated = await repository.updateCategory(id, params);
    const categories = await repository.findAll();
    update(s => ({
      ...s,
      categories,
    }));
    await notifyChanged();
    return updated;
  }

  async function deactivateCategory(id: string): Promise<void> {
    await repository.deactivateCategory(id);
    const categories = await repository.findAll();
    let currentCatId = '';
    update(s => {
      currentCatId = s.selectedCategoryId;
      return s;
    });

    if (currentCatId === id) {
      const nextCat = categories[0];
      set({
        categories,
        selectedCategoryId: nextCat ? nextCat.id : '',
        loading: false,
      });
    } else {
      update(s => ({
        ...s,
        categories,
      }));
    }
    await notifyChanged();
  }

  async function refresh(): Promise<void> {
    const categories = await repository.findAll();
    let currentCatId = '';
    update(s => {
      currentCatId = s.selectedCategoryId || (categories[0] ? categories[0].id : '');
      return s;
    });

    update(s => ({
      ...s,
      categories,
      selectedCategoryId: currentCatId,
    }));
  }

  return {
    subscribe,
    init,
    selectCategory,
    createCategory,
    updateCategory,
    deactivateCategory,
    refresh,
  };
}
