import type {
  Category,
  CreateCategoryParams,
  UpdateCategoryParams,
} from './category';

export interface ICategoryRepository {
  init(): Promise<void>;
  findAll(): Promise<Category[]>;
  findById(id: string): Promise<Category | null>;
  createCategory(params: CreateCategoryParams): Promise<Category>;
  updateCategory(id: string, params: UpdateCategoryParams): Promise<Category>;
  deactivateCategory(id: string): Promise<void>;
}
