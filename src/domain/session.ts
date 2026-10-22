export type LifeTerritory =
  | 'TRABALHO_PROFUNDO'
  | 'ESTUDO_LEITURA'
  | 'CRIACAO_BRUTA'
  | 'OFFLINE_TOTAL';

export type SessionStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'INTERRUPTED';

export interface Session {
  id: string;
  mission: string;
  territory: LifeTerritory;
  plannedDurationSec: number;
  actualFocusSec: number;
  pauseDurationSec: number;
  shieldEnabled: boolean;
  status: SessionStatus;
  startedAt: string;
  completedAt?: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  categoryId?: string;
  subactivityId?: string;
  goalId?: string;
}

export interface CreateSessionParams {
  mission: string;
  territory: LifeTerritory;
  plannedDurationSec: number;
  shieldEnabled?: boolean;
  categoryId?: string;
  subactivityId?: string;
  goalId?: string;
}
