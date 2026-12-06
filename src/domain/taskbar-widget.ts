import type { Goal } from './goal';
import type { Milestone } from './milestone';
import type { Session } from './session';

export type TaskbarWidgetState = 'idle' | 'running' | 'paused';

/**
 * Shared IPC contract for the minimized focus widget. The Tauri command
 * `set_taskbar_widget` receives exactly `{ payload }` and the native shell owns
 * taskbar placement, monitor state and the animation itself.
 */
export interface TaskbarWidgetPayload {
  state: TaskbarWidgetState;
  title: string | null;
  milestone: string | null;
  seconds: number;
  runningColor: string;
  idleColor: string;
}

/**
 * Headless transport for the widget payload. The Tauri implementation talks to
 * the native command; browser development and tests use a no-op or recording
 * implementation so native invokes are skipped.
 */
export interface ITaskbarWidgetAdapter {
  update(payload: TaskbarWidgetPayload): Promise<void>;
}

export interface TaskbarWidgetProjectionInput {
  session: Session | null;
  isPaused: boolean;
  focusRemainingSec: number;
  currentPauseElapsedSec: number;
  goal: Goal | null;
  milestone: Milestone | null;
  runningColor: string;
  idleColor: string;
}

function resolveTitle(session: Session, goal: Goal | null): string | null {
  const goalTitle = goal?.title?.trim();
  if (goalTitle) return goalTitle;
  const mission = session.mission?.trim();
  return mission ? mission : null;
}

function resolveMilestone(goal: Goal | null, milestone: Milestone | null): string | null {
  if (!goal?.milestoneId) return null;
  const title = milestone?.title?.trim();
  return title ? title : null;
}

function wholeSeconds(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/**
 * Project live store state into the single native payload. Kept pure so the
 * projection can be exercised without a timer, a store or a native adapter.
 * A block without a resolvable goal falls back to its mission, and the
 * milestone line is omitted whenever its title is unavailable.
 */
export function projectTaskbarWidget(input: TaskbarWidgetProjectionInput): TaskbarWidgetPayload {
  const colors = { runningColor: input.runningColor, idleColor: input.idleColor };
  const { session } = input;
  if (!session) {
    return { state: 'idle', title: null, milestone: null, seconds: 0, ...colors };
  }
  return {
    state: input.isPaused ? 'paused' : 'running',
    title: resolveTitle(session, input.goal),
    milestone: resolveMilestone(input.goal, input.milestone),
    seconds: input.isPaused
      ? wholeSeconds(input.currentPauseElapsedSec)
      : wholeSeconds(input.focusRemainingSec),
    ...colors,
  };
}
