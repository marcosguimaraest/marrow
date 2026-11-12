// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import FocusSummary from './FocusSummary.svelte';
import { calculateGoalProgress, type Goal } from '../../domain/goal';
import type { Session } from '../../domain/session';

describe('FocusSummary (pure target and active controls)', () => {
  it('shows the target category lock and emits unlink', () => {
    const target = document.createElement('div');
    const goal: Goal = { id: 'goal', title: 'Ler contratos', type: 'CYCLE', categoryId: 'study', targetDurationSec: 2700, createdAt: '2026-11-12' };
    const onUnlink = vi.fn();
    const component = mount(FocusSummary, { target, props: { target: { goal, progress: calculateGoalProgress(goal, [], '2026-11-12') }, categoryName: 'ESTUDO', onUnlink } });
    expect(target.textContent).toContain('Ler contratos'); expect(target.textContent).toContain('ESTUDO'); expect(target.textContent).toContain('TEMPO RESTANTE FIXO');
    target.querySelector<HTMLButtonElement>('button')!.click(); expect(onUnlink).toHaveBeenCalledOnce();
    unmount(component);
  });

  it('emits pause, finish and interrupt without services', () => {
    const target = document.createElement('div');
    const activeSession: Session = { id: 's', mission: 'Leitura', territory: 'ESTUDO_LEITURA', plannedDurationSec: 2700, actualFocusSec: 0, pauseDurationSec: 0, shieldEnabled: true, status: 'RUNNING', date: '2026-11-12', startedAt: '2026-11-12' };
    const onPause = vi.fn(), onFinish = vi.fn(), onInterrupt = vi.fn();
    const component = mount(FocusSummary, { target, props: { activeSession, onPause, onFinish, onInterrupt } });
    const buttons = Array.from(target.querySelectorAll('button'));
    buttons.find(button => button.textContent === 'PAUSA 10 MIN')!.click(); expect(onPause).toHaveBeenCalledWith(10);
    buttons.find(button => button.textContent === 'PAUSA LIVRE')!.click(); expect(onPause).toHaveBeenCalledWith();
    buttons.find(button => button.textContent === 'CONCLUIR BLOCO')!.click(); expect(onFinish).toHaveBeenCalledOnce();
    buttons.find(button => button.textContent === 'INTERROMPER')!.click(); expect(onInterrupt).toHaveBeenCalledOnce();
    unmount(component);
  });
});
