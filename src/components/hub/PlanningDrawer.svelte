<script lang="ts">
  import { planningSnap } from './planning-scroll-action';
  import type { Category } from '../../domain/category';
  import { formatDurationHuman, type Goal, type GoalWithProgress } from '../../domain/goal';
  import type { Milestone, MilestoneWithProgress } from '../../domain/milestone';
  import type { GoalFilter, MilestoneFilter, PlanningTab } from './types';
  import GoalCard from './GoalCard.svelte';
  import MilestoneCard from './MilestoneCard.svelte';

  interface Props {
    snapEnabled?: boolean;
    activeTab?: PlanningTab;
    goalFilter?: GoalFilter;
    milestoneFilter?: MilestoneFilter;
    /** Full lists: this component applies presentation filters locally. */
    goals?: GoalWithProgress[];
    milestones?: MilestoneWithProgress[];
    categories?: Category[];
    selectedGoalId?: string | null;
    expandedMilestoneIds?: ReadonlySet<string>;
    cycleAllocatedSec?: number;
    availableEnergySec?: number;
    onSelectTab?: (tab: PlanningTab) => void;
    onSelectFilter?: (filter: GoalFilter) => void;
    onSelectMilestoneFilter?: (filter: MilestoneFilter) => void;
    onNewGoal?: () => void;
    onNewMilestone?: () => void;
    onSelectGoal?: (id: string) => void;
    onContextMenuGoal?: (event: MouseEvent, goal: Goal) => void;
    onContextMenuMilestone?: (event: MouseEvent, milestone: Milestone) => void;
    onToggleExpandMilestone?: (id: string) => void;
    onNewGoalForMilestone?: (milestoneId: string) => void;
  }

  let { snapEnabled = false, activeTab = 'METAS', goalFilter = 'ALL', milestoneFilter = 'ACTIVE', goals = [], milestones = [], categories = [], selectedGoalId = null, expandedMilestoneIds = new Set<string>(), cycleAllocatedSec = 0, availableEnergySec = 0, onSelectTab, onSelectFilter, onSelectMilestoneFilter, onNewGoal, onNewMilestone, onSelectGoal, onContextMenuGoal, onContextMenuMilestone, onToggleExpandMilestone, onNewGoalForMilestone }: Props = $props();

  function drawerSnap(node: HTMLElement, state: { enabled: boolean; [key: string]: unknown }) { const action = planningSnap(node, state.enabled); return { update(next: { enabled: boolean; [key: string]: unknown }) { action.update(next.enabled); }, destroy: action.destroy }; }
  const goalFilters: { id: GoalFilter; label: string }[] = [{ id: 'ALL', label: 'TODAS' }, { id: 'FIXED', label: 'FIXAS' }, { id: 'DAILY', label: 'SÓ HOJE' }, { id: 'CYCLE', label: 'CICLO' }];
  const milestoneFilters: { id: MilestoneFilter; label: string }[] = [{ id: 'ACTIVE', label: 'ATIVOS' }, { id: 'COMPLETED', label: 'CONCLUÍDOS' }, { id: 'ARCHIVED', label: 'ARQUIVADOS' }, { id: 'ALL', label: 'TODOS' }];
  const visibleGoals = $derived(goals.filter(({ goal }) => goal.isActive !== false && goal.status !== 'ARCHIVED' && goal.status !== 'ABANDONED'));
  const visibleMilestones = $derived(milestones.filter(({ milestone }) => milestone.isActive !== false));
  const filteredGoals = $derived(visibleGoals.filter(({ goal }) => goalFilter === 'ALL' || goal.type === (goalFilter === 'FIXED' ? 'FIXED_DAILY' : goalFilter)));
  const filteredMilestones = $derived(visibleMilestones.filter(({ milestone }) => milestoneFilter === 'ALL' || (milestoneFilter === 'ARCHIVED' ? milestone.status === 'ARCHIVED' || milestone.status === 'ABANDONED' : milestone.status === milestoneFilter)));
  const activeGoalCount = $derived(visibleGoals.filter(({ progress }) => !progress.isCompleted).length);
  const activeMilestoneCount = $derived(visibleMilestones.filter(({ milestone }) => milestone.status === 'ACTIVE').length);
  const instanceId = $props.id();
  const panelId = `${instanceId}-planning`;
  const allocatedSec = $derived(Math.max(0, Number.isFinite(cycleAllocatedSec) ? cycleAllocatedSec : 0));
  const availableSec = $derived(Math.max(0, Number.isFinite(availableEnergySec) ? availableEnergySec : 0));
  const allocatedLabel = $derived(formatDurationHuman(allocatedSec));
  const availableLabel = $derived(formatDurationHuman(availableSec));
  const energyComparison = $derived(availableSec > 0 ? Math.min(100, Math.round(allocatedSec / availableSec * 100)) : allocatedSec > 0 ? 100 : 0);

  function navigateTabs(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const tab: PlanningTab = event.key === 'Home' ? 'METAS' : event.key === 'End' ? 'MARCOS' : activeTab === 'METAS' ? 'MARCOS' : 'METAS';
    onSelectTab?.(tab);
    const tabList = (event.currentTarget as HTMLElement).parentElement;
    tabList?.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)?.focus();
  }
</script>

<section aria-label="Planejamento" class="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 text-ink-black">
  <header class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="font-headline-sm text-headline-sm">PLANEJAMENTO</h2>
      <span class="rounded-full bg-ink-black px-2 py-0.5 text-surface-bright font-label-sm text-label-sm">{activeTab === 'METAS' ? `${activeGoalCount} ATIVAS` : `${activeMilestoneCount} ATIVOS`}</span>
    </div>
    <button data-create type="button" class="btn-press rounded-md bg-terracotta px-3 py-2 text-surface-bright stamp-border shadow-brutal-sm font-label-md text-label-md hover:bg-terracotta-dark" onclick={() => activeTab === 'METAS' ? onNewGoal?.() : onNewMilestone?.()}>{activeTab === 'METAS' ? '+ NOVA META' : '+ NOVO MARCO'}</button>
  </header>

  <div role="tablist" aria-label="Compromissos" class="grid grid-cols-2 gap-2">
    {#each ['METAS', 'MARCOS'] as tab}
      <button type="button" role="tab" id={`${instanceId}-${tab}`} data-tab={tab} aria-selected={activeTab === tab} aria-controls={panelId} tabindex={activeTab === tab ? 0 : -1} class="btn-press flex items-center justify-center gap-2 rounded-md px-3 py-2 stamp-border font-label-lg text-label-lg {activeTab === tab ? 'bg-forest-dark text-surface-bright shadow-brutal-sm' : 'bg-surface-bright text-ink-black hover:bg-surface-container'}" onclick={() => onSelectTab?.(tab as PlanningTab)} onkeydown={navigateTabs}>
        {tab}<span class="rounded-full bg-surface-bright px-2 text-ink-black font-label-sm text-label-sm">{tab === 'METAS' ? visibleGoals.length : visibleMilestones.length}</span>
      </button>
    {/each}
  </div>

  <div role="group" aria-label={activeTab === 'METAS' ? 'Filtrar metas' : 'Filtrar marcos'} class="flex flex-wrap gap-1.5">
    {#if activeTab === 'METAS'}
      {#each goalFilters as filter}
        <button type="button" data-goal-filter={filter.id} aria-pressed={goalFilter === filter.id} class="rounded-full px-3 py-1.5 stamp-border-sm font-label-sm text-label-sm {goalFilter === filter.id ? 'bg-ink-black text-surface-bright' : 'bg-surface-bright text-ink-black hover:bg-surface-container'}" onclick={() => onSelectFilter?.(filter.id)}>{filter.label}</button>
      {/each}
    {:else}
      {#each milestoneFilters as filter}
        <button type="button" data-milestone-filter={filter.id} aria-pressed={milestoneFilter === filter.id} class="rounded-full px-3 py-1.5 stamp-border-sm font-label-sm text-label-sm {milestoneFilter === filter.id ? 'bg-ink-black text-surface-bright' : 'bg-surface-bright text-ink-black hover:bg-surface-container'}" onclick={() => onSelectMilestoneFilter?.(filter.id)}>{filter.label}</button>
      {/each}
    {/if}
  </div>

  <div aria-label="Alocação de energia" class="rounded-md bg-surface-container-low p-3 stamp-border-sm">
    <div class="grid grid-cols-2 gap-3">
      <div><span class="block font-label-sm text-label-sm text-on-surface-variant">ALOCADO NO CICLO</span><span class="font-headline-sm text-headline-sm text-forest-dark">{allocatedLabel}</span></div>
      <div><span class="block font-label-sm text-label-sm text-on-surface-variant">DISPONÍVEL HOJE</span><span class="font-headline-sm text-headline-sm">{availableLabel}</span></div>
    </div>
    <div role="progressbar" aria-label="Alocação do ciclo em relação ao saldo de hoje" aria-valuemin="0" aria-valuemax="100" aria-valuenow={energyComparison} aria-valuetext={`${allocatedLabel} alocadas no ciclo; ${availableLabel} disponíveis hoje`} class="mt-2 h-2 overflow-hidden rounded-full bg-surface-container-high stamp-border-sm">
      <div data-energy-fill class="h-full bg-forest-dark" style:width={`${energyComparison}%`}></div>
    </div>
    <p class="mt-2 font-body-sm text-body-sm text-on-surface-variant">Alocação do ciclo comparada ao saldo do orçamento diário de hoje.</p>
  </div>

  <div use:drawerSnap={{ enabled: snapEnabled, activeTab, goalFilter, milestoneFilter, goals, milestones, expandedMilestoneIds }} id={panelId} role="tabpanel" aria-labelledby={`${instanceId}-${activeTab}`} class="min-h-0 flex-1 space-y-3 overflow-y-auto p-1 pb-2">
    {#if activeTab === 'METAS'}
      {#each filteredGoals as item (item.goal.id)}
        <GoalCard {item} categoryName={categories.find(category => category.id === item.goal.categoryId)?.name || 'GERAL'} milestoneTitle={milestones.find(({ milestone }) => milestone.id === item.goal.milestoneId)?.milestone.title} isSelected={selectedGoalId === item.goal.id} onSelect={onSelectGoal} onContextMenu={onContextMenuGoal} />
      {:else}
        <p class="rounded-md border border-dashed border-ink-black/30 bg-surface-container-low p-6 text-center font-body-sm text-body-sm text-on-surface-variant">Nenhuma meta neste filtro. Use “NOVA META” para criar um compromisso.</p>
      {/each}
    {:else}
      {#each filteredMilestones as item (item.milestone.id)}
        <MilestoneCard {item} {categories} {selectedGoalId} categoryName={categories.find(category => category.id === item.milestone.categoryId)?.name || 'GERAL'} isExpanded={expandedMilestoneIds.has(item.milestone.id)} onToggleExpand={onToggleExpandMilestone} onContextMenu={onContextMenuMilestone} {onSelectGoal} {onContextMenuGoal} onNewGoal={onNewGoalForMilestone} />
      {:else}
        <p class="rounded-md border border-dashed border-ink-black/30 bg-surface-container-low p-6 text-center font-body-sm text-body-sm text-on-surface-variant">Nenhum marco neste filtro. Use “NOVO MARCO” para organizar suas metas.</p>
      {/each}
    {/if}
  </div>
</section>
