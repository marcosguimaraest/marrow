import type {
  Category,
  Subactivity,
  CreateCategoryParams,
  CreateSubactivityParams,
} from './category';

export interface ICategoryRepository {
  init(): Promise<void>;
  findAll(): Promise<Category[]>;
  findById(id: string): Promise<Category | null>;
  createCategory(params: CreateCategoryParams): Promise<Category>;
  findSubactivities(categoryId: string): Promise<Subactivity[]>;
  createSubactivity(params: CreateSubactivityParams): Promise<Subactivity>;
}
