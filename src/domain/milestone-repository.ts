import type {
  Milestone,
  MilestoneStatus,
  MilestoneWithProgress,
  CreateMilestoneParams,
  UpdateMilestoneParams,
} from './milestone';

export interface IMilestoneRepository {
  init(): Promise<void>;
  findAll(): Promise<Milestone[]>;
  findById(id: string): Promise<Milestone | null>;
  create(params: CreateMilestoneParams): Promise<Milestone>;
  update(id: string, params: UpdateMilestoneParams): Promise<Milestone>;
  updateStatus(id: string, status: MilestoneStatus): Promise<Milestone>;
  deactivate(id: string): Promise<void>;
  findMilestonesWithProgress(date?: string): Promise<MilestoneWithProgress[]>;
}