// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import DailyOverview from '../../../src/components/hub/DailyOverview.svelte';
import { calculateDailyStats } from '../../../src/domain/daily-stats';
import type { Session } from '../../../src/domain/session';

describe('DailyOverview (pure daily statistics and history)', () => {
  it('shows focus/category totals and only resumes interrupted history when no session is active', () => {
    const target = document.createElement('div');
    const session: Session = { id: 's', mission: 'Ler documentação', territory: 'ESTUDO_LEITURA', categoryId: 'cat_study', actualFocusSec: 600, plannedDurationSec: 2700, pauseDurationSec: 0, shieldEnabled: true, status: 'INTERRUPTED', date: '2026-11-12', startedAt: '2026-11-12' };
    const onResume = vi.fn();
    const component = mount(DailyOverview, { target, props: { stats: calculateDailyStats([session]), sessions: [session], showHistory: true, onResume } });
    expect(target.textContent).toContain('FOCO DO DIA'); expect(target.textContent).toContain('10m'); expect(target.textContent).toContain('Ler documentação');
    target.querySelector<HTMLButtonElement>('[aria-label="Retomar: Ler documentação"]')!.click();
    expect(onResume).toHaveBeenCalledWith('s');
    unmount(component);
    const active = mount(DailyOverview, { target, props: { stats: calculateDailyStats([session]), sessions: [session], showHistory: true, hasActiveSession: true } });
    expect(target.querySelector<HTMLButtonElement>('[aria-label="Retomar: Ler documentação"]')!.disabled).toBe(true);
    unmount(active);
  });
});
