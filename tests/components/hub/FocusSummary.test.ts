// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import FocusSummary from '../../../src/components/hub/FocusSummary.svelte';
import { calculateGoalProgress, type Goal } from '../../../src/domain/goal';
import type { Session } from '../../../src/domain/session';

const activeSession: Session = { id: 's', mission: 'Leitura', territory: 'ESTUDO_LEITURA', plannedDurationSec: 2700, actualFocusSec: 0, pauseDurationSec: 0, shieldEnabled: true, status: 'RUNNING', date: '2026-11-12', startedAt: '2026-11-12' };

describe('FocusSummary (pure target and active summary)', () => {
  it('shows the target category lock and emits unlink', () => {
    const target = document.createElement('div');
    const goal: Goal = { id: 'goal', title: 'Ler contratos', type: 'CYCLE', categoryId: 'study', targetDurationSec: 2700, createdAt: '2026-11-12' };
    const onUnlink = vi.fn();
    const component = mount(FocusSummary, { target, props: { target: { goal, progress: calculateGoalProgress(goal, [], '2026-11-12') }, categoryName: 'ESTUDO', onUnlink } });
    expect(target.textContent).toContain('Ler contratos'); expect(target.textContent).toContain('ESTUDO'); expect(target.textContent).toContain('TEMPO RESTANTE FIXO');
    target.querySelector<HTMLButtonElement>('button')!.click(); expect(onUnlink).toHaveBeenCalledOnce();
    unmount(component);
  });

  it('keeps mission, category and arbitrary pause details reachable without duplicate pause controls', () => {
    const target = document.createElement('div');
    const onFinish = vi.fn(), onInterrupt = vi.fn();
    const component = mount(FocusSummary, {
      target,
      props: { activeSession, categoryName: 'ESTUDO', isPaused: true, pauseMode: 'arbitrary', pauseElapsedSec: 90, onFinish, onInterrupt },
    });

    expect(target.querySelector('[aria-label="Controles da sessão ativa"]')).not.toBeNull();
    expect(target.textContent).toContain('EM PAUSA');
    expect(target.textContent).toContain('ESTUDO');
    expect(target.textContent).toContain('Leitura');
    expect(target.textContent).toContain('Tempo em pausa: 01:30');
    expect(target.textContent).not.toContain('RETOMAR');
    expect(target.textContent).not.toContain('PAUSA LIVRE');
    expect(target.textContent).not.toContain('PAUSA 10 MIN');

    const buttons = Array.from(target.querySelectorAll('button'));
    expect(buttons.map(item => item.textContent)).toEqual(['CONCLUIR BLOCO', 'INTERROMPER']);
    buttons[0].click();
    expect(onFinish).toHaveBeenCalledOnce();
    buttons[1].click();
    expect(onInterrupt).toHaveBeenCalledOnce();
    unmount(component);
  });

  it('keeps the live pause state announcement but stops per-second pause time updates', () => {
    const target = document.createElement('div');
    const component = mount(FocusSummary, {
      target,
      props: { activeSession, categoryName: 'ESTUDO', isPaused: true, pauseMode: 'arbitrary', pauseElapsedSec: 90 },
    });

    const liveRegions = Array.from(target.querySelectorAll('[aria-live]'));
    expect(liveRegions.map(node => node.textContent?.trim())).toEqual(['EM PAUSA']);

    const pauseTime = Array.from(target.querySelectorAll('p')).find(node => node.textContent?.includes('Tempo em pausa'))!;
    expect(pauseTime.getAttribute('aria-live')).toBeNull();
    unmount(component);
  });

  it('shows defined pause remaining time and keeps long missions readable', () => {
    const target = document.createElement('div');
    const longMission = 'Revisar todos os contratos pendentes com atenção plena e sem interrupções externas';
    const component = mount(FocusSummary, {
      target,
      props: { activeSession: { ...activeSession, mission: longMission }, categoryName: 'TRABALHO', isPaused: true, pauseMode: 'defined', pauseRemainingSec: 300 },
    });

    expect(target.textContent).toContain('Pausa restante: 05:00');
    const heading = target.querySelector('h2')!;
    expect(heading.textContent).toBe(longMission);
    expect(heading.className).toContain('[overflow-wrap:anywhere]');
    unmount(component);
  });
});
