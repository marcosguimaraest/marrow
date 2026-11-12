<script lang="ts">
  import type { DailyStats } from '../../domain/daily-stats';
  import { formatDurationHuman } from '../../domain/goal';
  import type { Session } from '../../domain/session';

  interface Props {
    stats: DailyStats;
    sessions?: Session[];
    showHistory?: boolean;
    hasActiveSession?: boolean;
    busy?: boolean;
    onResume?: (id: string) => void;
  }
  let { stats, sessions = [], showHistory = false, hasActiveSession = false, busy = false, onResume }: Props = $props();
  const statusLabels = { RUNNING: 'EM FOCO', PAUSED: 'EM PAUSA', COMPLETED: 'CONCLUÍDO', INTERRUPTED: 'INTERROMPIDO' };
</script>

<div class="flex flex-col gap-5 text-ink-black">
  <div class="rounded-marrow bg-surface-container-low p-4 stamp-border-sm">
    <h3 class="font-label-lg text-label-lg">FOCO DO DIA</h3>
    <p class="my-2 text-forest-dark font-headline-lg text-headline-lg">{stats.formattedFocusTime}</p>
    <p class="font-body-sm text-body-sm text-on-surface-variant">{stats.completedBlocksCount} blocos concluídos · {stats.interruptedBlocksCount} interrompidos</p>
  </div>
  <section aria-label="Foco por categoria" class="flex flex-col gap-2">
    <h3 class="font-label-lg text-label-lg">POR CATEGORIA</h3>
    {#each stats.categoryBreakdown as category (category.categoryId)}
      <div class="flex min-w-0 items-center justify-between gap-4 border-b border-ink-black/15 py-2 font-body-sm text-body-sm"><span class="break-words [overflow-wrap:anywhere]">{category.categoryName}</span><span class="shrink-0 font-label-md text-label-md">{category.formattedTime}</span></div>
    {/each}
  </section>
  {#if showHistory}
    <section aria-label="Sessões de hoje" class="flex flex-col gap-3">
      <h3 class="font-label-lg text-label-lg">SESSÕES DE HOJE</h3>
      {#each sessions as session (session.id)}
        <article class="min-w-0 rounded-md p-3 stamp-border-sm">
          <h4 class="break-words [overflow-wrap:anywhere] font-label-lg text-label-lg">{session.mission}</h4>
          <p class="mt-1 font-body-sm text-body-sm text-on-surface-variant">{statusLabels[session.status]} · {formatDurationHuman(session.actualFocusSec)}</p>
          {#if session.status === 'INTERRUPTED'}<button type="button" aria-label={`Retomar: ${session.mission}`} disabled={busy || hasActiveSession} class="btn-press mt-3 rounded-md bg-forest-dark px-3 py-2 text-surface-bright stamp-border font-label-md text-label-md disabled:opacity-50" onclick={() => onResume?.(session.id)}>RETOMAR</button>{/if}
        </article>
      {:else}<p class="font-body-md text-body-md text-on-surface-variant">Seu primeiro bloco de hoje começa com um foco.</p>{/each}
    </section>
  {/if}
</div>
