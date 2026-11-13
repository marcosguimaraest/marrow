<script lang="ts">
  import type { Category } from '../../domain/category';
  import type { Goal } from '../../domain/goal';
  import type { Milestone, MilestoneWithProgress } from '../../domain/milestone';
  import { getMilestoneThemeClasses } from '../../domain/goal-theme';
  import GoalCard from './GoalCard.svelte';

  interface Props {
    item: MilestoneWithProgress;
    categoryName: string;
    categories?: Category[];
    isExpanded?: boolean;
    selectedGoalId?: string | null;
    onToggleExpand?: (id: string) => void;
    onContextMenu?: (event: MouseEvent, milestone: Milestone) => void;
    onSelectGoal?: (id: string) => void;
    onContextMenuGoal?: (event: MouseEvent, goal: Goal) => void;
    onNewGoal?: (milestoneId: string) => void;
  }

  let { item, categoryName, categories = [], isExpanded = false, selectedGoalId = null, onToggleExpand, onContextMenu, onSelectGoal, onContextMenuGoal, onNewGoal }: Props = $props();
  const theme = $derived(getMilestoneThemeClasses(item.milestone.colorTheme));
  const percentage = $derived(item.milestone.status === 'COMPLETED' ? 100 : Math.max(0, Math.min(100, item.progress.percentage || 0)));
  const statusLabel = $derived(({ ACTIVE: 'ATIVO', COMPLETED: 'CONCLUÍDO', ARCHIVED: 'ARQUIVADO', ABANDONED: 'ABANDONADO' })[item.milestone.status]);
  const instanceId = $props.id();
  const goalsPanelId = `${instanceId}-goals`;
  const deadline = $derived(item.milestone.targetDate ? new Date(`${item.milestone.targetDate}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : '');

  function openMenu(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    onContextMenu?.(event, item.milestone);
  }
</script>

<article data-milestone-id={item.milestone.id} class="relative min-w-0 overflow-hidden rounded-marrow bg-surface-bright text-ink-black stamp-border shadow-brutal">
  <button type="button" aria-expanded={isExpanded} aria-controls={goalsPanelId} aria-label={`${isExpanded ? 'Recolher' : 'Expandir'} marco: ${item.milestone.title}`} class="block w-full min-w-0 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracotta" onclick={() => onToggleExpand?.(item.milestone.id)} oncontextmenu={openMenu} onkeydown={(event) => { if (event.key === ' ') event.stopPropagation(); }}>
    <span data-milestone-header class="block border-b-2 border-ink-black p-3.5 {theme.headerBg}">
      <span class="mb-2 flex flex-wrap items-center gap-1.5 pr-9">
        <span class="max-w-full break-words [overflow-wrap:anywhere] rounded-full px-2.5 py-0.5 stamp-border-sm font-label-sm text-label-sm uppercase {theme.badgeBg}">{categoryName || 'GERAL'}</span>
        <span class="rounded-full bg-surface-bright px-2 py-0.5 text-ink-black stamp-border-sm font-label-sm text-label-sm uppercase">{statusLabel}</span>
      </span>
      <span class="block break-words [overflow-wrap:anywhere] font-headline text-body-md font-extrabold">{item.milestone.title}</span>
      {#if item.milestone.description}
        <span class="mt-0.5 block break-words [overflow-wrap:anywhere] font-body-sm text-body-sm">{item.milestone.description}</span>
      {/if}
      {#if item.milestone.targetDate}
        <span class="mt-2 block font-label-md text-label-md {theme.accentText}">PRAZO <time datetime={item.milestone.targetDate}>{deadline}</time></span>
      {/if}
    </span>
    <span class="block p-3.5">
      <span class="mb-2 flex flex-wrap items-center justify-between gap-2 font-label-md text-label-md">
        <span class="flex items-center gap-1"><span aria-hidden="true">⏱</span>{item.progress.formattedAccumulated}</span>
        <span>{item.progress.completedGoalsCount} / {item.progress.totalGoalsCount} metas</span>
      </span>
      <span role="progressbar" aria-label={`Progresso de ${item.milestone.title}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percentage} class="block h-1.5 overflow-hidden rounded-full bg-surface-container-high">
        <span class="block h-full {theme.progressBg}" style:width={`${percentage}%`}></span>
      </span>
      <span class="mt-2 flex items-center justify-between gap-2 font-label-sm text-label-sm uppercase">
        <span>{percentage}% CONCLUÍDO</span>
        <span class="flex items-center gap-1">METAS VINCULADAS ({item.linkedGoals.length}) <span class="material-symbols-outlined text-label-lg" aria-hidden="true">{isExpanded ? 'expand_less' : 'expand_more'}</span></span>
      </span>
    </span>
  </button>
  <button type="button" aria-label={`Abrir menu do marco: ${item.milestone.title}`} class="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-md bg-surface-bright text-ink-black stamp-border-sm hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-terracotta" onclick={openMenu} oncontextmenu={openMenu}>
    <span class="material-symbols-outlined text-body-lg" aria-hidden="true">more_horiz</span>
  </button>

  {#if isExpanded}
    <div id={goalsPanelId} class="border-t border-ink-black/20 bg-surface-container-low p-3.5">
      <div data-linked-goal-scroll class="max-h-[min(40vh,28rem)] overflow-y-auto space-y-3 border-l-2 border-ink-black/20 pl-3">
        {#each item.linkedGoals as goalItem (goalItem.goal.id)}
          <GoalCard item={goalItem} categoryName={categories.find(category => category.id === goalItem.goal.categoryId)?.name || 'GERAL'} isSelected={selectedGoalId === goalItem.goal.id} onSelect={onSelectGoal} onContextMenu={onContextMenuGoal} />
        {:else}
          <p class="font-body-sm text-body-sm text-on-surface-variant">Nenhuma meta vinculada a este marco.</p>
        {/each}
      </div>
      <button data-link-goal type="button" class="btn-press mt-3 w-full rounded-md bg-surface-bright px-3 py-2 text-forest-dark stamp-border-sm shadow-brutal-sm font-label-md text-label-md hover:bg-surface-container" onclick={() => onNewGoal?.(item.milestone.id)}>+ VINCULAR META</button>
    </div>
  {/if}
</article>
