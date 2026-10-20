import type { Session } from './session';

export interface DailyStats {
  totalFocusSec: number;
  completedBlocksCount: number;
  interruptedBlocksCount: number;
  totalBlocksCount: number;
  formattedFocusTime: string;
}

export function formatDurationHoursMinutes(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
}

export function formatDurationMinutesSeconds(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function calculateDailyStats(sessions: Session[]): DailyStats {
  let totalFocusSec = 0;
  let completedBlocksCount = 0;
  let interruptedBlocksCount = 0;

  for (const session of sessions) {
    totalFocusSec += session.actualFocusSec;
    if (session.status === 'COMPLETED') {
      completedBlocksCount += 1;
    } else if (session.status === 'INTERRUPTED') {
      interruptedBlocksCount += 1;
    }
  }

  return {
    totalFocusSec,
    completedBlocksCount,
    interruptedBlocksCount,
    totalBlocksCount: sessions.length,
    formattedFocusTime: formatDurationHoursMinutes(totalFocusSec),
  };
}
