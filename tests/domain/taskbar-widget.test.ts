import { describe, expect, it } from 'vitest';
import { projectTaskbarWidget, type TaskbarWidgetProjectionInput } from '../../src/domain/taskbar-widget';
import type { Goal } from '../../src/domain/goal';
import type { Milestone } from '../../src/domain/milestone';
import type { Session } from '../../src/domain/session';

const session: Session = {
  id: 's1',
  mission: 'Ler o capítulo',
  territory: 'ESTUDO_LEITURA',
  plannedDurationSec: 1800,
  actualFocusSec: 0,
  pauseDurationSec: 0,
  shieldEnabled: true,
  status: 'RUNNING',
  startedAt: '2026-12-06T14:00:00.000Z',
  date: '2026-12-06',
  goalId: 'g1',
};

const goal: Goal = {
  id: 'g1',
  title: 'Revisar capítulo',
  categoryId: 'c1',
  type: 'CYCLE',
  targetDurationSec: 3600,
  milestoneId: 'm1',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const milestone: Milestone = {
  id: 'm1',
  title: 'Entregar manuscrito',
  status: 'ACTIVE',
  isActive: true,
  createdAt: '2026-12-01T09:00:00.000Z',
};

function input(overrides: Partial<TaskbarWidgetProjectionInput> = {}): TaskbarWidgetProjectionInput {
  return {
    session,
    isPaused: false,
    focusRemainingSec: 1122,
    currentPauseElapsedSec: 0,
    goal,
    milestone,
    runningColor: '#13542e',
    idleColor: '#c04b12',
    ...overrides,
  };
}

describe('projectTaskbarWidget', () => {
  it('publishes the idle payload when no block is active', () => {
    expect(projectTaskbarWidget(input({ session: null }))).toEqual({
      state: 'idle',
      title: null,
      milestone: null,
      seconds: 0,
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
  });

  it('publishes live remaining focus time with the linked goal and milestone', () => {
    expect(projectTaskbarWidget(input())).toEqual({
      state: 'running',
      title: 'Revisar capítulo',
      milestone: 'Entregar manuscrito',
      seconds: 1122,
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
  });

  it('publishes the elapsed time of the current pause while paused', () => {
    expect(projectTaskbarWidget(input({ isPaused: true, currentPauseElapsedSec: 136 }))).toMatchObject({
      state: 'paused',
      seconds: 136,
    });
  });

  it('starts a fresh pause counter after a resume and a second pause', () => {
    const first = projectTaskbarWidget(input({ isPaused: true, currentPauseElapsedSec: 90 }));
    const second = projectTaskbarWidget(input({ isPaused: true, currentPauseElapsedSec: 3 }));
    expect(first.seconds).toBe(90);
    expect(second.seconds).toBe(3);
  });

  it('falls back to the mission when the linked goal cannot be resolved', () => {
    const free = { ...session, goalId: undefined };
    expect(projectTaskbarWidget(input({ session: free, goal: null }))).toEqual({
      state: 'running',
      title: 'Ler o capítulo',
      milestone: null,
      seconds: 1122,
      runningColor: '#13542e',
      idleColor: '#c04b12',
    });
  });

  it('resolves a recovered session through its stored goal and milestone', () => {
    const recovered: Session = { ...session, status: 'RUNNING' };
    expect(projectTaskbarWidget(input({ session: recovered }))).toMatchObject({
      state: 'running',
      title: 'Revisar capítulo',
      milestone: 'Entregar manuscrito',
    });
  });

  it('omits the milestone line when the goal has none or the title is unavailable', () => {
    const withoutMilestone: Goal = { ...goal, milestoneId: undefined };
    expect(projectTaskbarWidget(input({ goal: withoutMilestone, milestone: null })).milestone).toBeNull();
    expect(projectTaskbarWidget(input({ milestone: null })).milestone).toBeNull();
    expect(projectTaskbarWidget(input({ milestone: { ...milestone, title: '  ' } })).milestone).toBeNull();
  });

  it('keeps seconds a non-negative whole number for display', () => {
    expect(projectTaskbarWidget(input({ focusRemainingSec: 42.9 })).seconds).toBe(42);
    expect(projectTaskbarWidget(input({ focusRemainingSec: -5 })).seconds).toBe(0);
    expect(projectTaskbarWidget(input({ isPaused: true, currentPauseElapsedSec: Number.NaN })).seconds).toBe(0);
  });

  it('carries the chosen colors through every state', () => {
    const colors = { runningColor: '#0a0b0c', idleColor: '#d0d0d0' };
    expect(projectTaskbarWidget(input({ ...colors }))).toMatchObject(colors);
    expect(projectTaskbarWidget(input({ ...colors, isPaused: true }))).toMatchObject(colors);
    expect(projectTaskbarWidget(input({ ...colors, session: null }))).toMatchObject(colors);
  });
});
