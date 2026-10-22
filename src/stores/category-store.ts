import { writable, type Readable } from 'svelte/store';
import type { ICategoryRepository } from '../domain/category-repository';
import type { Category, Subactivity, CreateCategoryParams } from '../domain/category';

export interface CategoryStoreState {
  categories: Category[];
  selectedCategoryId: string;
  subactivities: Subactivity[];
  selectedSubactivityId: string | null;
  loading: boolean;
}

export interface CategoryStore extends Readable<CategoryStoreState> {
  init(): Promise<void>;
  selectCategory(categoryId: string): Promise<void>;
  selectSubactivity(subactivityId: string | null): void;
  createSubactivity(name: string): Promise<Subactivity>;
  createCategory(params: CreateCategoryParams): Promise<Category>;
  refresh(): Promise<void>;
}

export function createCategoryStore(repository: ICategoryRepository): CategoryStore {
  const initialState: CategoryStoreState = {
    categories: [],
    selectedCategoryId: '',
    subactivities: [],
    selectedSubactivityId: null,
    loading: false,
  };

  const { subscribe, set, update } = writable<CategoryStoreState>(initialState);

  async function init(): Promise<void> {
    update(s => ({ ...s, loading: true }));
    await repository.init();
    const categories = await repository.findAll();
    const firstCat = categories[0];
    let subactivities: Subactivity[] = [];
    if (firstCat) {
      subactivities = await repository.findSubactivities(firstCat.id);
    }

    set({
      categories,
      selectedCategoryId: firstCat ? firstCat.id : '',
      subactivities,
      selectedSubactivityId: subactivities[0] ? subactivities[0].id : null,
      loading: false,
    });
  }

  async function selectCategory(categoryId: string): Promise<void> {
    const subactivities = await repository.findSubactivities(categoryId);
    update(s => ({
      ...s,
      selectedCategoryId: categoryId,
      subactivities,
      selectedSubactivityId: subactivities[0] ? subactivities[0].id : null,
    }));
  }

  function selectSubactivity(subactivityId: string | null): void {
    update(s => ({
      ...s,
      selectedSubactivityId: subactivityId,
    }));
  }

  async function createSubactivity(name: string): Promise<Subactivity> {
    let currentCatId = '';
    update(s => {
      currentCatId = s.selectedCategoryId;
      return s;
    });

    const newSub = await repository.createSubactivity({
      categoryId: currentCatId,
      name,
    });

    const subactivities = await repository.findSubactivities(currentCatId);
    update(s => ({
      ...s,
      subactivities,
      selectedSubactivityId: newSub.id,
    }));

    return newSub;
  }

  async function createCategory(params: CreateCategoryParams): Promise<Category> {
    const newCat = await repository.createCategory(params);
    const categories = await repository.findAll();
    const subactivities = await repository.findSubactivities(newCat.id);

    set({
      categories,
      selectedCategoryId: newCat.id,
      subactivities,
      selectedSubactivityId: null,
      loading: false,
    });

    return newCat;
  }

  async function refresh(): Promise<void> {
    const categories = await repository.findAll();
    let currentCatId = '';
    update(s => {
      currentCatId = s.selectedCategoryId || (categories[0] ? categories[0].id : '');
      return s;
    });

    const subactivities = currentCatId ? await repository.findSubactivities(currentCatId) : [];
    update(s => ({
      ...s,
      categories,
      selectedCategoryId: currentCatId,
      subactivities,
    }));
  }

  return {
    subscribe,
    init,
    selectCategory,
    selectSubactivity,
    createSubactivity,
    createCategory,
    refresh,
  };
}
