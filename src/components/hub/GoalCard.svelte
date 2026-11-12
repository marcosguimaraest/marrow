<script lang="ts">
  import type { Goal, GoalWithProgress } from '../../domain/goal';
  import { getGoalThemeClasses } from '../../domain/goal-theme';

  interface Props {
    item: GoalWithProgress;
    categoryName: string;
    milestoneTitle?: string;
    isSelected?: boolean;
    onSelect?: (id: string) => void;
    onContextMenu?: (event: MouseEvent, goal: Goal) => void;
  }

  let { item, categoryName, milestoneTitle, isSelected = false, onSelect, onContextMenu }: Props = $props();
  const theme = $derived(getGoalThemeClasses(item.goal.colorTheme));
  const completed = $derived(item.progress.isCompleted);
  const percentage = $derived(completed ? 100 : Math.max(0, Math.min(100, item.progress.percentage || 0)));
  const typeLabel = $derived(item.goal.type === 'FIXED_DAILY' ? 'FIXA DIÁRIA' : item.goal.type === 'CYCLE' ? 'CICLO' : 'SÓ HOJE');

  function openMenu(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    onContextMenu?.(event, item.goal);
  }

  function selectFromKeyboard(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    onSelect?.(item.goal.id);
  }
</script>

{#snippet face(filled: boolean)}
  <div class="flex flex-wrap items-start justify-between gap-2 pr-9 mb-2">
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
      <span class="max-w-full break-words [overflow-wrap:anywhere] rounded-full px-2.5 py-0.5 stamp-border-sm font-label-sm text-label-sm uppercase {filled ? theme.badgeCat : 'bg-ink-black text-surface-bright'}">
        {categoryName || 'GERAL'}
      </span>
      <span class="rounded-full px-2 py-0.5 stamp-border-sm font-label-sm text-label-sm uppercase {filled ? theme.badgeType : 'bg-ink-black text-surface-bright'}">
        {typeLabel}
      </span>
      {#if milestoneTitle}
        <span class="flex max-w-full min-w-0 items-center gap-1 rounded-full px-2 py-0.5 stamp-border-sm font-label-sm text-label-sm {filled ? 'bg-amber-gold text-ink-black' : 'bg-surface-container-high text-forest-dark'}">
          <span class="material-symbols-outlined text-label-md shrink-0" aria-hidden="true">flag</span>
          <span class="break-words [overflow-wrap:anywhere]">{milestoneTitle}</span>
        </span>
      {/if}
    </div>
    <div class="flex flex-wrap items-center gap-1.5">
      {#if isSelected}
        <span class="rounded-full bg-terracotta px-2 py-0.5 text-surface-bright stamp-border-sm font-label-sm text-label-sm">ALVO</span>
      {/if}
      <span role="progressbar" aria-label={`Progresso de ${item.goal.title}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percentage} class="inline-flex items-center justify-center rounded-full stamp-border-sm font-label-md text-label-md {completed ? `h-6 w-6 ${theme.badgeCheck}` : `px-2 py-0.5 ${percentage > 0 ? theme.badgeProgress : 'bg-surface-container text-ink-black'}`}">
        {completed ? '✓' : `${percentage}%`}
      </span>
    </div>
  </div>

  <h3 class="mb-0.5 break-words [overflow-wrap:anywhere] font-headline text-body-md font-extrabold {filled ? theme.titleText : 'text-ink-black'}">{item.goal.title}</h3>
  {#if item.goal.description}
    <p class="break-words [overflow-wrap:anywhere] font-body-sm text-body-sm {filled ? theme.descText : 'text-on-surface-variant'}">{item.goal.description}</p>
  {/if}

  <div class="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-2.5 {filled ? theme.borderDivider : 'border-ink-black/20'}">
    <span class="flex items-center gap-1.5 font-label-sm text-label-sm uppercase {filled ? theme.footerStatus : 'text-ink-black'}">
      <span aria-hidden="true" class={completed && filled ? theme.footerCheck : ''}>{completed ? '✓' : percentage > 0 ? '⏳' : '◯'}</span>
      {item.progress.statusText}
    </span>
    <span class="flex items-center gap-1 font-label-md text-label-md {filled ? theme.footerTelemetry : 'text-ink-black'}">
      <span aria-hidden="true">⏱</span>{item.progress.formattedProgress}
    </span>
  </div>
{/snippet}

<article data-goal-id={item.goal.id} class="relative min-w-0 overflow-hidden rounded-marrow stamp-border shadow-brutal transition-transform hover:-translate-y-0.5 {completed ? theme.cardBg : 'bg-surface-bright text-ink-black'} {isSelected ? 'ring-2 ring-terracotta shadow-brutal-terracotta' : ''}">
  <div role="button" tabindex="0" aria-label={`Selecionar meta: ${item.goal.title}`} aria-pressed={isSelected} class="cursor-pointer p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracotta" onclick={() => onSelect?.(item.goal.id)} onkeydown={selectFromKeyboard} oncontextmenu={openMenu}>
    <div data-card-face="base">{@render face(completed)}</div>
  </div>
  {#if !completed && percentage > 0}
    <div data-progress-layer aria-hidden="true" class="pointer-events-none absolute inset-0 z-10 select-none p-3.5 {theme.cardBg}" style:clip-path={`inset(0 ${100 - percentage}% 0 0)`}>
      {@render face(true)}
    </div>
  {/if}
  <button type="button" aria-label={`Abrir menu da meta: ${item.goal.title}`} class="absolute right-3 top-3 z-20 flex h-7 w-7 items-center justify-center rounded-md bg-surface-bright text-ink-black stamp-border-sm hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-terracotta" onclick={openMenu} oncontextmenu={openMenu}>
    <span class="material-symbols-outlined text-body-lg" aria-hidden="true">more_horiz</span>
  </button>
</article>
