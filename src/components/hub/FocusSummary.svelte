<script lang="ts">
  import type { GoalWithProgress } from '../../domain/goal';
  import type { MilestoneWithProgress } from '../../domain/milestone';
  import type { Session } from '../../domain/session';
  import { formatDurationMinutesSeconds } from '../../domain/daily-stats';

  interface Props {
    target?: GoalWithProgress | null;
    milestone?: MilestoneWithProgress | null;
    categoryName?: string;
    activeSession?: Session | null;
    isPaused?: boolean;
    pauseElapsedSec?: number;
    pauseRemainingSec?: number;
    pauseMode?: 'defined' | 'arbitrary';
    busy?: boolean;
    onUnlink?: () => void;
    onPause?: (minutes?: number) => void;
    onResume?: () => void;
    onFinish?: () => void;
    onInterrupt?: () => void;
  }

  let { target = null, milestone = null, categoryName = '', activeSession = null, isPaused = false, pauseElapsedSec = 0, pauseRemainingSec = 0, pauseMode = 'defined', busy = false, onUnlink, onPause, onResume, onFinish, onInterrupt }: Props = $props();
</script>

{#if activeSession}
  <section aria-label="Controles da sessão ativa" class="summary-card mt-4 flex w-full max-w-xl flex-col gap-3 rounded-marrow bg-surface-bright p-4 stamp-border shadow-brutal-sm">
    <div class="flex flex-wrap items-center justify-between gap-2 font-label-md text-label-md text-forest-dark"><span>{isPaused ? 'EM PAUSA' : 'FOCO ATIVO'}</span><span>{categoryName}</span></div>
    <h2 class="break-words [overflow-wrap:anywhere] font-headline-sm text-headline-sm">{activeSession.mission}</h2>
    {#if isPaused}<p class="font-body-sm text-body-sm text-on-surface-variant">{pauseMode === 'defined' ? 'Pausa restante' : 'Tempo em pausa'}: {formatDurationMinutesSeconds(pauseMode === 'defined' ? pauseRemainingSec : pauseElapsedSec)}</p>{/if}
    <div class="flex flex-wrap gap-2 font-label-md text-label-md">
      {#if isPaused}
        <button type="button" disabled={busy} class="btn-press rounded-md bg-forest-dark px-3 py-2 text-surface-bright stamp-border" onclick={() => onResume?.()}>RETOMAR</button>
      {:else}
        {#each [5, 10, 20] as minutes}<button type="button" disabled={busy} class="btn-press rounded-md px-3 py-2 stamp-border hover:bg-surface-container" onclick={() => onPause?.(minutes)}>PAUSA {minutes} MIN</button>{/each}
        <button type="button" disabled={busy} class="btn-press rounded-md px-3 py-2 stamp-border hover:bg-surface-container" onclick={() => onPause?.()}>PAUSA LIVRE</button>
      {/if}
      <button type="button" disabled={busy} class="btn-press rounded-md px-3 py-2 stamp-border hover:bg-surface-container" onclick={() => onFinish?.()}>CONCLUIR BLOCO</button>
      <button type="button" disabled={busy} class="btn-press rounded-md px-3 py-2 text-terracotta stamp-border hover:bg-surface-container" onclick={() => onInterrupt?.()}>INTERROMPER</button>
    </div>
  </section>
{:else if target}
  <section aria-label="Compromisso alvo" class="summary-card mt-4 flex w-full max-w-xl flex-col gap-3 rounded-marrow bg-surface-bright p-4 text-left stamp-border shadow-brutal-sm">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="rounded-full bg-terracotta px-2 py-1 text-surface-bright font-label-sm text-label-sm">ALVO</span>
      <button type="button" class="rounded-md px-2 py-1 font-label-md text-label-md hover:bg-surface-container" onclick={() => onUnlink?.()}>Desvincular Meta</button>
    </div>
    <h2 class="break-words [overflow-wrap:anywhere] font-headline-sm text-headline-sm">{target.goal.title}</h2>
    <p class="flex items-center gap-2 text-forest-dark font-label-md text-label-md"><span class="material-symbols-outlined text-label-lg" aria-hidden="true">lock</span>{categoryName} · TEMPO RESTANTE FIXO</p>
    {#if milestone}
      <div class="border-t border-ink-black/20 pt-3 font-body-sm text-body-sm">
        <p class="break-words [overflow-wrap:anywhere] font-label-lg text-label-lg">{milestone.milestone.title}</p>
        <p class="mt-1 text-on-surface-variant">{milestone.progress.percentage}% · {milestone.progress.completedGoalsCount} de {milestone.progress.totalGoalsCount} metas concluídas</p>
      </div>
    {/if}
  </section>
{:else}
  <p class="free-focus-message mt-4 text-center font-label-md text-label-md text-on-surface-variant">{categoryName || 'FOCO LIVRE'} · ESCOLHA UMA MISSÃO E COMECE</p>
{/if}

<style>
  @media (min-width: 768px) and (max-height: 850px) {
    .free-focus-message { margin-top: 0.5rem; }
    :global(.hub-screen) .summary-card { margin-top: 0.5rem; gap: 0.5rem; padding: 0.75rem; }
  }

  @media (min-width: 768px) and (max-height: 760px) {
    :global(.hub-screen) .summary-card { margin-top: 0.35rem; padding: 0.6rem; }
  }
</style>
