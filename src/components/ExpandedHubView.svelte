<script lang="ts">
  import { onMount } from 'svelte';
  import {
    sessionStore,
    dailyStatsStore,
    windowStore,
    categoryStore,
    goalStore,
    milestoneStore,
    audioService,
  } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';
  import { getGoalThemeClasses } from '../domain/goal-theme';
  import NewGoalModal from './modals/NewGoalModal.svelte';
  import NewMilestoneModal from './modals/NewMilestoneModal.svelte';
  import NewCategoryModal from './modals/NewCategoryModal.svelte';
  import ConfirmModal from './modals/ConfirmModal.svelte';
  import type { GoalFilter } from '../stores/goal-store';
  import type { MilestoneFilter } from '../stores/milestone-store';
  import type { LifeTerritory } from '../domain/session';
  import type { Category } from '../domain/category';
  import {
    formatDurationHuman,
    calculateGoalRemainingSec,
    calculateGoalRemainingMin,
    type Goal,
  } from '../domain/goal';
  import type { Milestone, MilestoneStatus } from '../domain/milestone';

  let selectedDurationMin: number = 45;
  let customDurationMin: number = 30;
  let isCustomDurationActive: boolean = false;
  let missionText: string = '';
  let shieldEnabled: boolean = true;

  let leftPanelTab: 'METAS' | 'MILESTONES' = 'METAS';
  let isNewGoalModalOpen: boolean = false;
  let goalToEdit: Goal | null = null;
  let initialMilestoneIdForNewGoal: string | null = null;

  let isNewMilestoneModalOpen: boolean = false;
  let milestoneToEdit: Milestone | null = null;
  let expandedMilestoneIds: Set<string> = new Set();

  let isNewCategoryModalOpen: boolean = false;
  let categoryToEdit: Category | null = null;

  let isConfirmModalOpen: boolean = false;
  let confirmTitle: string = 'CONFIRMAR';
  let confirmSubtitle: string = 'Aviso do Sistema';
  let confirmMessage: string = '';
  let confirmConfirmText: string = 'Confirmar';
  let confirmCancelText: string = 'Cancelar';
  let confirmIsAlertOnly: boolean = false;
  let confirmIsDestructive: boolean = false;
  let confirmAction: () => void = () => {};

  onMount(async () => {
    await categoryStore.init();
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
  });

  function openNewGoalModal() {
    initialMilestoneIdForNewGoal = null;
    goalToEdit = null;
    isNewGoalModalOpen = true;
  }

  function openEditGoal(goal: Goal) {
    goalToEdit = goal;
    isNewGoalModalOpen = true;
  }

  function openNewMilestoneModal() {
    milestoneToEdit = null;
    isNewMilestoneModalOpen = true;
  }

  function openEditMilestone(ms: Milestone) {
    milestoneToEdit = ms;
    isNewMilestoneModalOpen = true;
  }

  function openNewGoalForMilestone(msId: string) {
    initialMilestoneIdForNewGoal = msId;
    goalToEdit = null;
    isNewGoalModalOpen = true;
  }

  function toggleExpandMilestone(id: string) {
    if (expandedMilestoneIds.has(id)) {
      expandedMilestoneIds.delete(id);
    } else {
      expandedMilestoneIds.add(id);
    }
    expandedMilestoneIds = new Set(expandedMilestoneIds);
  }

  function promptDeactivateMilestone(ms: Milestone) {
    confirmTitle = 'DESATIVAR MILESTONE';
    confirmSubtitle = 'Marco Estratégico';
    confirmMessage = `Deseja realmente desativar o milestone "${ms.title}"?\n\nSuas metas vinculadas serão preservadas como metas normais.`;
    confirmConfirmText = 'Desativar Milestone';
    confirmCancelText = 'Cancelar';
    confirmIsAlertOnly = false;
    confirmIsDestructive = true;
    confirmAction = async () => {
      await milestoneStore.deactivateMilestone(ms.id);
    };
    isConfirmModalOpen = true;
  }

  async function handleMilestoneStatusChange(msId: string, status: MilestoneStatus) {
    await milestoneStore.updateStatus(msId, status);
  }

  function promptDeactivateGoal(goal: Goal) {
    confirmTitle = 'DESATIVAR META';
    confirmSubtitle = 'Compromisso de Foco';
    confirmMessage = `Deseja realmente desativar a meta "${goal.title}"?\n\nEla deixará de ser listada nos compromissos ativos, mas todo o tempo acumulado nas sessões anteriores será preservado no histórico do Marrow.`;
    confirmConfirmText = 'Desativar Meta';
    confirmCancelText = 'Manter Meta';
    confirmIsAlertOnly = false;
    confirmIsDestructive = true;
    confirmAction = async () => {
      await goalStore.deactivateGoal(goal.id);
    };
    isConfirmModalOpen = true;
  }

  function openNewCategoryModal() {
    categoryToEdit = null;
    isNewCategoryModalOpen = true;
  }

  function openEditCategory(cat: Category) {
    categoryToEdit = cat;
    isNewCategoryModalOpen = true;
  }

  function promptDeactivateCategory(cat: Category) {
    if (cat.isDefault) {
      confirmTitle = 'CATEGORIA PADRÃO';
      confirmSubtitle = 'Proteção do Sistema';
      confirmMessage = `A categoria "${cat.name}" é uma categoria fundamental do Marrow e não pode ser desativada.\n\nVocê pode renomeá-la ou trocar seu ícone clicando no botão de editar.`;
      confirmIsAlertOnly = true;
      confirmIsDestructive = false;
      isConfirmModalOpen = true;
      return;
    }

    const activeGoals = $goalStore.goalsWithProgress.filter(
      g => g.goal.categoryId === cat.id && g.goal.isActive !== false
    );

    if (activeGoals.length > 0) {
      confirmTitle = 'BLOQUEIO DE CATEGORIA';
      confirmSubtitle = 'Metas Ativas Vinculadas';
      confirmMessage = `Não é possível desativar a categoria "${cat.name}".\n\nExistem ${activeGoals.length} meta(s) ativa(s) associada(s) a ela:\n` +
        activeGoals.map(g => `• ${g.goal.title}`).join('\n') +
        `\n\nDesative essas metas primeiro antes de desativar a categoria.`;
      confirmIsAlertOnly = true;
      confirmIsDestructive = false;
      isConfirmModalOpen = true;
      return;
    }

    confirmTitle = 'DESATIVAR CATEGORIA';
    confirmSubtitle = 'Território de Trabalho';
    confirmMessage = `Deseja realmente desativar a categoria "${cat.name}"?\n\nSuas sub-atividades também serão desativadas. O histórico de sessões anteriores permanecerá intacto nas estatísticas gerais.`;
    confirmConfirmText = 'Desativar Categoria';
    confirmCancelText = 'Cancelar';
    confirmIsAlertOnly = false;
    confirmIsDestructive = true;
    confirmAction = async () => {
      await categoryStore.deactivateCategory(cat.id);
    };
    isConfirmModalOpen = true;
  }

  function selectStandardDuration() {
    isCustomDurationActive = false;
    selectedDurationMin = 45;
  }

  function selectCustomDuration() {
    isCustomDurationActive = true;
    selectedDurationMin = customDurationMin;
  }

  function incrementCustom() {
    customDurationMin = Math.min(180, customDurationMin + 5);
    if (isCustomDurationActive) {
      selectedDurationMin = customDurationMin;
    }
  }

  function decrementCustom() {
    customDurationMin = Math.max(5, customDurationMin - 5);
    if (isCustomDurationActive) {
      selectedDurationMin = customDurationMin;
    }
  }

  function mapCategoryToLegacyTerritory(catName: string): LifeTerritory {
    if (catName.includes('DEV') || catName.includes('CÓDIGO')) return 'TRABALHO_PROFUNDO';
    if (catName.includes('ESTUDO') || catName.includes('LEITURA')) return 'ESTUDO_LEITURA';
    if (catName.includes('ESCRITA') || catName.includes('ZINE')) return 'CRIACAO_BRUTA';
    return 'OFFLINE_TOTAL';
  }

  async function handleStartSession() {
    const activeCat = $categoryStore.categories.find(c => c.id === $categoryStore.selectedCategoryId);
    const mission = missionText.trim() || (selectedGoalItem ? `Focar em: ${selectedGoalItem.goal.title}` : (activeCat ? activeCat.name : 'Bloco de Foco Consciente'));

    const legacyTerritory = activeCat ? mapCategoryToLegacyTerritory(activeCat.name) : 'TRABALHO_PROFUNDO';

    await sessionStore.startSession({
      mission,
      territory: legacyTerritory,
      plannedDurationSec: selectedDurationMin * 60,
      shieldEnabled,
      categoryId: $categoryStore.selectedCategoryId,
      goalId: $goalStore.selectedGoalId ?? undefined,
    });

    await windowStore.toWidget();
  }

  async function handleResumeInterrupted(sessionId: string) {
    await sessionStore.resumeInterruptedSession(sessionId);
    await windowStore.toWidget();
  }

  $: activeSession = $sessionStore.activeSession;
  $: focusRemaining = $sessionStore.focusRemainingSec;
  $: isPaused = $sessionStore.isPaused;
  $: pauseElapsed = $sessionStore.pauseElapsedSec;
  $: pauseRemaining = $sessionStore.pauseRemainingSec;
  $: pauseMode = $sessionStore.pauseMode;

  $: activeCategoryForSession = $categoryStore.categories.find(c => c.id === activeSession?.categoryId);
  $: activeGoalForSession = $goalStore.goalsWithProgress.find(g => g.goal.id === activeSession?.goalId);

  $: totalPlannedSec = activeSession?.plannedDurationSec ?? 2700;
  $: actualFocusSec = activeSession?.actualFocusSec ?? 0;
  $: focusPercentage = Math.min(100, Math.round((actualFocusSec / totalPlannedSec) * 100));
  $: filledBlocksCount = Math.floor((actualFocusSec / totalPlannedSec) * 12);

  async function goToConcentrationMenu() {
    await windowStore.toActiveSession();
  }

  async function openMiniWidgetOverlay() {
    await windowStore.toWidget(true);
  }

  function handleDefinedPause(min: number = 10) {
    sessionStore.pauseSession({ mode: 'defined', durationMin: min });
  }

  function handleResume() {
    sessionStore.resumeSession();
  }

  async function handleSealFromHub() {
    await sessionStore.sealStampEarly();
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
  }

  function promptInterruptFromHub() {
    confirmTitle = 'INTERROMPER BLOCO';
    confirmSubtitle = 'Sessão de Foco Ativa';
    confirmMessage = `Deseja realmente interromper o bloco "${activeSession?.mission || 'Bloco de Foco'}"?\n\nO tempo cumprido até agora (${formatDurationMinutesSeconds(actualFocusSec)}) será gravado com segurança nos seus registros diários.`;
    confirmConfirmText = 'Interromper Sessão';
    confirmCancelText = 'Continuar no Foco';
    confirmIsAlertOnly = false;
    confirmIsDestructive = true;
    confirmAction = async () => {
      await sessionStore.interruptSession('Interrompido via Hub Inicial');
      await dailyStatsStore.refresh();
      await goalStore.refresh();
      await milestoneStore.refresh();
    };
    isConfirmModalOpen = true;
  }

  const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date()).toUpperCase();

  $: filteredGoals = $goalStore.goalsWithProgress.filter(g => {
    if ($goalStore.activeFilter === 'FIXED') return g.goal.type === 'FIXED_DAILY';
    if ($goalStore.activeFilter === 'DAILY') return g.goal.type === 'DAILY';
    if ($goalStore.activeFilter === 'CYCLE') return g.goal.type === 'CYCLE';
    return true;
  });

  $: filteredMilestones = $milestoneStore.milestonesWithProgress.filter(m => {
    if ($milestoneStore.activeFilter === 'ACTIVE') return m.milestone.status === 'ACTIVE';
    if ($milestoneStore.activeFilter === 'COMPLETED') return m.milestone.status === 'COMPLETED';
    if ($milestoneStore.activeFilter === 'ARCHIVED') return m.milestone.status === 'ARCHIVED' || m.milestone.status === 'ABANDONED';
    return true;
  });

  $: completedGoalsCount = $goalStore.goalsWithProgress.filter(g => g.progress.isCompleted).length;
  $: activeGoalsCount = $goalStore.goalsWithProgress.filter(g => g.progress.accumulatedSec > 0).length;

  function setGoalFilter(filter: GoalFilter) {
    goalStore.setFilter(filter);
  }

  function setMilestoneFilter(filter: MilestoneFilter) {
    milestoneStore.setFilter(filter);
  }

  $: selectedGoalItem = $goalStore.selectedGoalId
    ? $goalStore.goalsWithProgress.find(g => g.goal.id === $goalStore.selectedGoalId) ?? null
    : null;

  $: linkedMilestoneItem = selectedGoalItem?.goal.milestoneId
    ? $milestoneStore.milestonesWithProgress.find(m => m.milestone.id === selectedGoalItem.goal.milestoneId) ?? null
    : null;

  $: goalRemainingSec = selectedGoalItem
    ? calculateGoalRemainingSec(selectedGoalItem.goal.targetDurationSec, selectedGoalItem.progress.accumulatedSec)
    : 0;

  $: goalRemainingMin = selectedGoalItem
    ? calculateGoalRemainingMin(selectedGoalItem.goal.targetDurationSec, selectedGoalItem.progress.accumulatedSec)
    : 0;

  let prevGoalId: string | null = null;
  $: if ($goalStore.selectedGoalId !== prevGoalId) {
    const newlySelected = $goalStore.selectedGoalId;
    prevGoalId = newlySelected;
    if (newlySelected) {
      const target = $goalStore.goalsWithProgress.find(g => g.goal.id === newlySelected);
      if (target) {
        if (target.goal.categoryId) {
          categoryStore.selectCategory(target.goal.categoryId);
        }
        const rem = calculateGoalRemainingMin(target.goal.targetDurationSec, target.progress.accumulatedSec);
        if (rem > 0) {
          selectedDurationMin = rem;
          isCustomDurationActive = false;
        } else {
          selectedDurationMin = 45;
          isCustomDurationActive = false;
        }
      }
    } else {
      selectedDurationMin = 45;
      isCustomDurationActive = false;
    }
  }

  function unlinkGoal() {
    goalStore.selectGoal(null);
    selectedDurationMin = 45;
    isCustomDurationActive = false;
  }

  function toggleGoalSelection(goalId: string) {
    if ($goalStore.selectedGoalId === goalId) {
      unlinkGoal();
    } else {
      goalStore.selectGoal(goalId);
    }
  }

  interface ContextMenuState {
    isOpen: boolean;
    x: number;
    y: number;
    type: 'GOAL' | 'MILESTONE';
    targetGoal: Goal | null;
    targetMilestone: Milestone | null;
  }

  let contextMenu: ContextMenuState = {
    isOpen: false,
    x: 0,
    y: 0,
    type: 'GOAL',
    targetGoal: null,
    targetMilestone: null,
  };

  function handleGoalContextMenu(e: MouseEvent, goal: Goal) {
    e.preventDefault();
    e.stopPropagation();
    contextMenu = {
      isOpen: true,
      x: Math.min(window.innerWidth - 210, e.clientX),
      y: Math.min(window.innerHeight - 200, e.clientY),
      type: 'GOAL',
      targetGoal: goal,
      targetMilestone: null,
    };
  }

  function handleMilestoneContextMenu(e: MouseEvent, ms: Milestone) {
    e.preventDefault();
    e.stopPropagation();
    contextMenu = {
      isOpen: true,
      x: Math.min(window.innerWidth - 210, e.clientX),
      y: Math.min(window.innerHeight - 220, e.clientY),
      type: 'MILESTONE',
      targetGoal: null,
      targetMilestone: ms,
    };
  }

  function closeContextMenu() {
    if (contextMenu.isOpen) {
      contextMenu.isOpen = false;
    }
  }

  function formatCleanDate(dateStr?: string): string {
    if (!dateStr) return '';
    try {
      const [year, month, day] = dateStr.split('-');
      const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
      return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(d).replace('.', '');
    } catch {
      return dateStr;
    }
  }

  function getMilestoneThemeClasses(theme?: string) {
    switch (theme) {
      case 'AMBER':
        return {
          headerBg: 'bg-amber-gold text-ink-black',
          badgeBg: 'bg-ink-black text-surface-bright',
          accentText: 'text-ink-black font-extrabold',
          progressBg: 'bg-amber-gold',
          dotBg: 'bg-amber-gold',
        };
      case 'TERRACOTTA':
        return {
          headerBg: 'bg-terracotta text-surface-bright',
          badgeBg: 'bg-terracotta-dark text-secondary-fixed',
          accentText: 'text-amber-gold font-extrabold',
          progressBg: 'bg-terracotta',
          dotBg: 'bg-terracotta',
        };
      case 'INK':
        return {
          headerBg: 'bg-ink-black text-surface-bright',
          badgeBg: 'bg-on-surface-variant text-surface-bright',
          accentText: 'text-amber-gold font-extrabold',
          progressBg: 'bg-ink-black',
          dotBg: 'bg-ink-black',
        };
      case 'FOREST':
      default:
        return {
          headerBg: 'bg-forest-dark text-surface-bright',
          badgeBg: 'bg-forest-container text-primary-fixed',
          accentText: 'text-amber-gold font-extrabold',
          progressBg: 'bg-forest-dark',
          dotBg: 'bg-forest-dark',
        };
    }
  }



  function getCategoryTodayTime(catId: string): string {
    const item = $dailyStatsStore.stats.categoryBreakdown.find(b => b.categoryId === catId);
    return item ? item.formattedTime : '0m';
  }
</script>

<div class="w-full max-w-[1600px] mx-auto px-4 lg:px-10 pb-16 antialiased select-none font-sans">
  <!-- TOP HEADER / ANALOG BRUTALIST NAVIGATION -->
  <header class="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b-2 border-ink-black shadow-[0_2px_0px_rgba(28,28,23,0.08)] -mx-4 lg:-mx-10 px-4 lg:px-10 mb-8">
    <div class="h-20 max-w-[1600px] mx-auto flex items-center justify-between gap-4">
      <!-- Brand & Mascot Identity -->
      <div class="flex items-center gap-5">
        <div class="relative flex items-center gap-3 bg-surface-container-low px-3.5 py-1.5 rounded-lg stamp-border brutal-shadow">
          <!-- Washi Tape decorative clip -->
          <div class="absolute -top-2 left-4 w-11 h-3.5 washi-tape-amber pointer-events-none rounded-sm -rotate-2"></div>
          <!-- Marrow Logo / Mascot -->
          <div class="w-8 h-8 rounded bg-forest-dark text-amber-gold flex items-center justify-center font-bold text-lg stamp-border">
            <span class="material-symbols-outlined text-[20px]">architecture</span>
          </div>
          <div class="flex flex-col">
            <span class="font-bold text-xl tracking-tight text-forest-dark leading-none">MARROW</span>
            <span class="text-[9px] font-bold tracking-widest uppercase text-terracotta-dark">Analog Focus</span>
          </div>
        </div>

        <!-- Quick navigation indicators -->
        <nav class="hidden md:flex items-center gap-2">
          <span class="px-3 py-1 text-xs font-semibold uppercase tracking-wider bg-surface-container rounded-lg stamp-border text-forest-dark brutal-shadow-sm flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-forest-container animate-pulse"></span>
            Modo Caderno Ativo
          </span>
          <span class="text-paper-border text-xs">/</span>
          <span class="text-xs font-medium text-on-surface-variant uppercase tracking-wider">Ciclo 08 • Semana 43</span>

          {#if activeSession}
            <span class="text-paper-border text-xs">/</span>
            <button
              type="button"
              onclick={goToConcentrationMenu}
              class="btn-press px-3 py-1 text-xs font-bold uppercase tracking-wider bg-forest-dark text-amber-gold rounded-lg stamp-border brutal-shadow-sm flex items-center gap-2 cursor-pointer hover:bg-forest-container transition-all"
              title="Clique para ir à tela monumental de concentração"
            >
              <span class="w-2 h-2 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-surface-bright animate-ping'}"></span>
              <span>{isPaused ? 'PAUSA TÉCNICA' : 'FOCO'}: {isPaused ? (pauseMode === 'defined' ? formatDurationMinutesSeconds(pauseRemaining) : formatDurationMinutesSeconds(pauseElapsed)) : formatDurationMinutesSeconds(focusRemaining)}</span>
              <span class="material-symbols-outlined text-[14px] text-surface-bright">open_in_full</span>
            </button>
          {/if}
        </nav>
      </div>

      <!-- Right Header Actions -->
      <div class="flex items-center gap-3">
        {#if activeSession}
          <!-- Floating Mini Widget Button -->
          <button
            type="button"
            onclick={openMiniWidgetOverlay}
            class="btn-press flex items-center gap-1.5 bg-surface-container hover:bg-surface-bright px-3.5 py-1.5 rounded-lg stamp-border brutal-shadow-sm text-xs font-bold text-forest-dark transition-all cursor-pointer"
            title="Abrir Mini Widget flutuante PiP no canto da tela mantendo o Hub aberto"
          >
            <span class="material-symbols-outlined text-[16px] text-terracotta">picture_in_picture_alt</span>
            <span class="hidden sm:inline">Mini Widget</span>
          </button>
        {/if}

        <!-- Honk Goose Badge -->
        <button
          type="button"
          onclick={() => audioService.playHonk()}
          class="btn-press flex items-center gap-1.5 bg-surface-container-highest px-3.5 py-1.5 rounded-lg stamp-border brutal-shadow-sm hover:bg-surface-bright transition-all cursor-pointer"
          title="Tocar HONK! do Ganso"
        >
          <span class="material-symbols-outlined text-[18px] text-terracotta-dark">egg</span>
          <span class="text-xs font-bold text-ink-black tracking-tight uppercase">HONK!</span>
        </button>

        <!-- Offline Badge -->
        <div class="hidden sm:flex items-center gap-1.5 bg-surface-container px-3 py-1.5 rounded-lg stamp-border text-xs font-bold text-forest-dark">
          <span class="material-symbols-outlined text-[16px] text-terracotta">lock</span>
          <span>100% LOCAL</span>
        </div>
      </div>
    </div>
  </header>

  <!-- MANIFESTO BANNER / ANALOG CUTOUT -->
  <section class="relative w-full mb-8">
    <!-- Washi tape corner accent -->
    <div class="absolute -top-3.5 right-12 w-36 h-6 washi-tape-terracotta pointer-events-none rounded-sm z-10 rotate-1"></div>

    <div class="bg-surface-container-low p-6 lg:p-7 rounded-marrow stamp-border-thick brutal-shadow-forest relative overflow-hidden">
      <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div class="space-y-2 max-w-4xl">
          <div class="inline-flex items-center gap-2 bg-surface-bright px-3 py-1 rounded-full stamp-border brutal-shadow-sm">
            <span class="text-[11px] font-bold uppercase tracking-widest text-forest-dark">{todayFormatted}</span>
            <span class="text-terracotta font-bold">•</span>
            <span class="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider">CICLO 08 / SEMANA 43</span>
          </div>
          <h1 class="text-2xl lg:text-4xl font-extrabold text-forest-dark tracking-tight leading-tight">
            SUA ATENÇÃO É O OSSO.<br />
            <span class="text-terracotta italic">NÃO ENTREGUE AOS ALGORITMOS.</span>
          </h1>
        </div>

        <!-- Cycle quick metric badge -->
        <div class="flex lg:flex-col items-end justify-between lg:justify-center border-t lg:border-t-0 lg:border-l-2 border-ink-black/20 pt-3 lg:pt-0 lg:pl-8 min-w-[200px]">
          <span class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Meta Diária Cumprida</span>
          <span class="text-3xl lg:text-4xl font-extrabold text-forest-container tracking-tight">{$dailyStatsStore.stats.dailyTargetPercentage}%</span>
          <span class="text-[11px] font-medium text-paper-border uppercase mt-0.5">
            {$dailyStatsStore.stats.formattedFocusTime} / 06h 00m
          </span>
        </div>
      </div>
    </div>
  </section>

  <!-- 3-COLUMN ANALOG BRUTALIST BENTO GRID -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">

    <!-- ==========================================
         PANEL 1: METAS & MILESTONES (4 COLS)
         ========================================== -->
    <section class="lg:col-span-4 flex flex-col">
      <div class="relative bg-surface-container p-5 rounded-marrow stamp-border-thick brutal-shadow flex flex-col">
        <!-- Washi label badge -->
        <div class="absolute -top-3.5 left-6 px-4 py-1 washi-tape-amber -rotate-2 pointer-events-none rounded-sm flex items-center justify-center">
          <span class="text-[10px] text-forest-dark font-extrabold uppercase tracking-widest">
            {leftPanelTab === 'METAS' ? 'COMPROMISSOS & METAS' : 'MARCOS & PROJETOS'}
          </span>
        </div>

        <!-- Top Switcher: METAS | MILESTONES -->
        <div class="flex items-center gap-1.5 pt-2 mb-3 p-1 bg-surface-dim rounded-lg stamp-border text-center">
          <button
            type="button"
            onclick={() => leftPanelTab = 'METAS'}
            class="flex-1 py-1.5 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {leftPanelTab === 'METAS' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
          >
            Metas ({$goalStore.goalsWithProgress.length})
          </button>
          <button
            type="button"
            onclick={() => leftPanelTab = 'MILESTONES'}
            class="flex-1 py-1.5 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {leftPanelTab === 'MILESTONES' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
          >
            Milestones ({$milestoneStore.milestonesWithProgress.length})
          </button>
        </div>

        {#if leftPanelTab === 'METAS'}
          <!-- METAS VIEW -->
          <div class="flex items-center justify-between pb-2">
            <div>
              <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-none">METAS DO CICLO</h2>
              <p class="text-xs font-medium text-on-surface-variant mt-1">Fixas &amp; Diárias do Dia</p>
            </div>
            <button
              type="button"
              onclick={openNewGoalModal}
              class="btn-press flex items-center gap-1 text-[11px] bg-forest-dark hover:bg-forest-container text-surface-bright px-3 py-1.5 rounded-lg stamp-border brutal-shadow-sm font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <span class="material-symbols-outlined text-[14px]">add</span>Nova Meta
            </button>
          </div>

          <!-- Filter tabs styled as analog index pills -->
          <div class="flex items-center gap-1 my-2.5 p-1 bg-surface-dim rounded-lg stamp-border text-center">
            <button
              type="button"
              onclick={() => setGoalFilter('ALL')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$goalStore.activeFilter === 'ALL' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Todas ({$goalStore.goalsWithProgress.length})
            </button>
            <button
              type="button"
              onclick={() => setGoalFilter('FIXED')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$goalStore.activeFilter === 'FIXED' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Fixas
            </button>
            <button
              type="button"
              onclick={() => setGoalFilter('DAILY')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$goalStore.activeFilter === 'DAILY' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Só Hoje
            </button>
            <button
              type="button"
              onclick={() => setGoalFilter('CYCLE')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$goalStore.activeFilter === 'CYCLE' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Ciclo
            </button>
          </div>

          <!-- Bento Modular Progress Cards -->
          <div class="space-y-3 mt-1 max-h-[500px] overflow-y-auto pr-1">
            {#if filteredGoals.length === 0}
              <div class="p-6 text-center text-on-surface-variant text-xs bg-surface-container-low border border-dashed border-ink-black/30 rounded-lg">
                Nenhuma meta cadastrada neste filtro.<br />Clique em "+ Nova Meta" acima para criar!
              </div>
            {:else}
              {#each filteredGoals as item (item.goal.id)}
                {@const isSelected = $goalStore.selectedGoalId === item.goal.id}
                {@const cat = $categoryStore.categories.find(c => c.id === item.goal.categoryId)}
                {@const linkedMs = $milestoneStore.milestonesWithProgress.find(m => m.milestone.id === item.goal.milestoneId)}
                {@const goalTheme = getGoalThemeClasses(item.goal.colorTheme)}
                <div
                  class="relative overflow-hidden rounded-marrow p-3.5 stamp-border brutal-shadow transition-transform hover:-translate-y-0.5 cursor-pointer {item.progress.isCompleted ? goalTheme.cardBg : 'bg-surface-bright text-on-surface'} {isSelected ? 'ring-2 ring-terracotta shadow-brutal-terracotta' : ''}"
                  onclick={() => toggleGoalSelection(item.goal.id)}
                  oncontextmenu={(e) => handleGoalContextMenu(e, item.goal)}
                  role="button"
                  tabindex="0"
                  onkeydown={(e) => { if (e.key === 'Enter') toggleGoalSelection(item.goal.id); }}
                >
                  <!-- Camada Base: Fundo claro/kraft com tipografia escura -->
                  <div class="relative z-10">
                    <div class="flex items-start justify-between gap-2 mb-2">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider {item.progress.isCompleted ? goalTheme.badgeCat + ' stamp-border-sm' : 'bg-ink-black text-surface-bright stamp-border-sm'}">
                          {cat ? cat.name : 'GERAL'}
                        </span>
                        <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase {item.progress.isCompleted ? goalTheme.badgeType + ' stamp-border-sm' : 'bg-ink-black text-surface-bright stamp-border-sm'}">
                          {item.goal.type === 'FIXED_DAILY' ? 'FIXA DIÁRIA' : (item.goal.type === 'CYCLE' ? 'CICLO' : 'SÓ HOJE')}
                        </span>
                        {#if linkedMs}
                          <span class="text-[10px] px-2 py-0.5 rounded-full font-bold stamp-border-sm flex items-center gap-1 {item.progress.isCompleted ? 'bg-amber-gold text-forest-dark' : 'bg-surface-container-high text-forest-dark'}">
                            <span class="material-symbols-outlined text-[11px]">flag</span>
                            <span class="truncate max-w-[100px]">{linkedMs.milestone.title}</span>
                          </span>
                        {/if}
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        {#if isSelected}
                          <span class="text-[9px] font-black uppercase bg-terracotta text-surface-bright px-2 py-0.2 rounded-full stamp-border">
                            ALVO
                          </span>
                        {/if}
                        {#if item.progress.isCompleted}
                          <div class="w-5 h-5 rounded-full {goalTheme.badgeCheck} flex items-center justify-center font-black text-xs stamp-border">
                            ✓
                          </div>
                        {:else}
                          <span class="text-[11px] font-extrabold {item.progress.percentage > 0 ? goalTheme.badgeProgress : 'bg-surface-container text-ink-black'} px-2 py-0.5 rounded-full stamp-border brutal-shadow-sm">
                            {item.progress.percentage}%
                          </span>
                        {/if}
                      </div>
                    </div>

                    <div>
                      <h4 class="text-[15px] font-extrabold leading-snug tracking-tight mb-0.5 {item.progress.isCompleted ? goalTheme.titleText : 'text-ink-black'}">
                        {item.goal.title}
                      </h4>
                      {#if item.goal.description}
                        <p class="text-[11px] font-normal {item.progress.isCompleted ? goalTheme.descText : 'text-on-surface-variant'}">
                          {item.goal.description}
                        </p>
                      {/if}
                    </div>

                    <div class="mt-3 pt-2.5 border-t {item.progress.isCompleted ? goalTheme.borderDivider : 'border-ink-black/20'} flex items-center justify-between">
                      <div class="flex items-center gap-1.5">
                        {#if item.progress.isCompleted}
                          <span class="text-[12px] {goalTheme.footerCheck} font-black">✓</span>
                          <span class="text-[11px] font-extrabold uppercase tracking-wider {goalTheme.footerStatus}">
                            CONCLUÍDA
                          </span>
                        {:else if item.progress.accumulatedSec > 0}
                          <span class="text-[13px] {goalTheme.progressIndicator}">⏳</span>
                          <span class="text-[11px] font-extrabold uppercase tracking-wider text-ink-black">
                            EM ANDAMENTO
                          </span>
                        {:else}
                          <span class="w-3.5 h-3.5 rounded-full border-[1.5px] border-ink-black inline-block"></span>
                          <span class="text-[11px] font-extrabold uppercase tracking-wider text-ink-black">
                            NÃO INICIADA
                          </span>
                        {/if}
                      </div>

                      <div class="flex items-center gap-1 text-[11px] font-extrabold {item.progress.isCompleted ? goalTheme.footerTelemetry : 'text-ink-black'}">
                        <span>⏱</span>
                        <span>{item.progress.formattedProgress}</span>
                      </div>
                    </div>
                  </div>

                  <!-- Camada de Progresso Recortada (Cor 100% Sólida e Tipografia Clara de Alto Contraste) -->
                  {#if !item.progress.isCompleted && item.progress.accumulatedSec > 0}
                    <div
                      class="absolute inset-0 p-3.5 pointer-events-none select-none {goalTheme.cardBg}"
                      style="clip-path: inset(0 {100 - item.progress.percentage}% 0 0);"
                      aria-hidden="true"
                    >
                      <div class="relative z-10">
                        <div class="flex items-start justify-between gap-2 mb-2">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider {goalTheme.badgeCat} stamp-border-sm">
                              {cat ? cat.name : 'GERAL'}
                            </span>
                            <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase {goalTheme.badgeType} stamp-border-sm">
                              {item.goal.type === 'FIXED_DAILY' ? 'FIXA DIÁRIA' : (item.goal.type === 'CYCLE' ? 'CICLO' : 'SÓ HOJE')}
                            </span>
                            {#if linkedMs}
                              <span class="text-[10px] px-2 py-0.5 rounded-full font-bold stamp-border-sm flex items-center gap-1 bg-amber-gold text-forest-dark">
                                <span class="material-symbols-outlined text-[11px]">flag</span>
                                <span class="truncate max-w-[100px]">{linkedMs.milestone.title}</span>
                              </span>
                            {/if}
                          </div>

                          <div class="flex items-center gap-1.5 shrink-0">
                            {#if isSelected}
                              <span class="text-[9px] font-black uppercase bg-terracotta text-surface-bright px-2 py-0.2 rounded-full stamp-border">
                                ALVO
                              </span>
                            {/if}
                            <span class="text-[11px] font-extrabold {goalTheme.badgeProgress} px-2 py-0.5 rounded-full stamp-border brutal-shadow-sm">
                              {item.progress.percentage}%
                            </span>
                          </div>
                        </div>

                        <div>
                          <h4 class="text-[15px] font-extrabold leading-snug tracking-tight mb-0.5 {goalTheme.titleText}">
                            {item.goal.title}
                          </h4>
                          {#if item.goal.description}
                            <p class="text-[11px] font-normal {goalTheme.descText}">
                              {item.goal.description}
                            </p>
                          {/if}
                        </div>

                        <div class="mt-3 pt-2.5 border-t {goalTheme.borderDivider} flex items-center justify-between">
                          <div class="flex items-center gap-1.5">
                            <span class="text-[13px] {goalTheme.footerStatus}">⏳</span>
                            <span class="text-[11px] font-extrabold uppercase tracking-wider {goalTheme.footerStatus}">
                              EM ANDAMENTO
                            </span>
                          </div>

                          <div class="flex items-center gap-1 text-[11px] font-extrabold {goalTheme.footerTelemetry}">
                            <span>⏱</span>
                            <span>{item.progress.formattedProgress}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  {/if}
                </div>
              {/each}
            {/if}
          </div>
        {:else}
          <!-- MILESTONES VIEW -->
          <div class="flex items-center justify-between pb-2">
            <div>
              <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-none">MARCOS & PROJETOS</h2>
              <p class="text-xs font-medium text-on-surface-variant mt-1">Compromissos Agregados de Longo Prazo</p>
            </div>
            <button
              type="button"
              onclick={openNewMilestoneModal}
              class="btn-press flex items-center gap-1 text-[11px] bg-terracotta hover:bg-terracotta-dark text-surface-bright px-3 py-1.5 rounded-lg stamp-border brutal-shadow-sm font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <span class="material-symbols-outlined text-[14px]">flag</span>Novo Marco
            </button>
          </div>

          <!-- Milestone filter tabs -->
          <div class="flex items-center gap-1 my-2.5 p-1 bg-surface-dim rounded-lg stamp-border text-center">
            <button
              type="button"
              onclick={() => setMilestoneFilter('ACTIVE')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$milestoneStore.activeFilter === 'ACTIVE' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Ativos ({$milestoneStore.milestonesWithProgress.filter(m => m.milestone.status === 'ACTIVE').length})
            </button>
            <button
              type="button"
              onclick={() => setMilestoneFilter('COMPLETED')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$milestoneStore.activeFilter === 'COMPLETED' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Concluídos ({$milestoneStore.milestonesWithProgress.filter(m => m.milestone.status === 'COMPLETED').length})
            </button>
            <button
              type="button"
              onclick={() => setMilestoneFilter('ARCHIVED')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$milestoneStore.activeFilter === 'ARCHIVED' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Arquivados ({$milestoneStore.milestonesWithProgress.filter(m => m.milestone.status === 'ARCHIVED' || m.milestone.status === 'ABANDONED').length})
            </button>
            <button
              type="button"
              onclick={() => setMilestoneFilter('ALL')}
              class="flex-1 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer {$milestoneStore.activeFilter === 'ALL' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm' : 'text-on-surface hover:bg-surface-bright'}"
            >
              Todos ({$milestoneStore.milestonesWithProgress.length})
            </button>
          </div>

          <!-- Milestones Cards List -->
          <div class="space-y-3 mt-1 max-h-[500px] overflow-y-auto pr-1">
            {#if filteredMilestones.length === 0}
              <div class="p-6 text-center text-on-surface-variant text-xs bg-surface-container-low border border-dashed border-ink-black/30 rounded-lg">
                Nenhum marco cadastrado neste filtro.<br />Clique em "+ Novo Marco" para registrar seu primeiro projeto!
              </div>
            {:else}
              {#each filteredMilestones as item (item.milestone.id)}
                {@const cat = $categoryStore.categories.find(c => c.id === item.milestone.categoryId)}
                {@const isExpanded = expandedMilestoneIds.has(item.milestone.id)}
                {@const isCompleted = item.milestone.status === 'COMPLETED'}
                {@const theme = getMilestoneThemeClasses(item.milestone.colorTheme)}
                <div
                  class="rounded-marrow stamp-border brutal-shadow overflow-hidden bg-surface-bright flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 transition-all"
                  oncontextmenu={(e) => handleMilestoneContextMenu(e, item.milestone)}
                  onclick={() => toggleExpandMilestone(item.milestone.id)}
                  role="button"
                  tabindex="0"
                  onkeydown={(e) => { if (e.key === 'Enter') toggleExpandMilestone(item.milestone.id); }}
                >
                  <!-- Topo Bicolor -->
                  <div class="{theme.headerBg} p-3.5 border-b-2 border-ink-black">
                    <div class="flex items-center justify-between gap-2 mb-1.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="{theme.badgeBg} text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full stamp-border-sm">
                          {cat ? cat.name : 'PROJETO'}
                        </span>
                        <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full stamp-border-sm {item.milestone.status === 'ACTIVE' ? 'bg-forest-container text-surface-bright' : 'bg-surface-container text-ink-black'}">
                          {item.milestone.status === 'ACTIVE' ? 'ATIVO' : (item.milestone.status === 'COMPLETED' ? 'CONCLUÍDO' : 'ARQUIVADO')}
                        </span>
                      </div>
                      {#if item.milestone.targetDate}
                        <span class="text-xs {theme.accentText} tracking-tight">
                          {formatCleanDate(item.milestone.targetDate)}
                        </span>
                      {/if}
                    </div>

                    <h4 class="text-base font-extrabold leading-snug tracking-tight">
                      {item.milestone.title}
                    </h4>
                    {#if item.milestone.description}
                      <p class="text-xs opacity-90 font-normal line-clamp-1 mt-0.5">
                        {item.milestone.description}
                      </p>
                    {/if}
                  </div>

                  <!-- Corpo Inferior com Métricas Limpas -->
                  <div class="p-3.5 space-y-2.5 bg-surface-bright">
                    <div class="flex items-center justify-between text-xs font-bold text-ink-black">
                      <div class="flex items-center gap-1.5">
                        <span class="w-2 h-2 rounded-full {theme.dotBg}"></span>
                        <span>{item.progress.completedGoalsCount} / {item.progress.totalGoalsCount} metas ({item.progress.percentage}%)</span>
                        <span class="text-[10px] text-terracotta underline ml-1 font-extrabold">{isExpanded ? '▴ Ocultar' : '▾ Ver Metas'}</span>
                      </div>
                      <span class="text-xs font-extrabold text-forest-dark">⏱ {item.progress.formattedAccumulated}</span>
                    </div>

                    <!-- Barra de Progresso Slim -->
                    <div class="w-full bg-surface-container-high h-2 rounded-full overflow-hidden stamp-border-sm">
                      <div class="{theme.progressBg} h-full rounded-full transition-all" style="width: {item.progress.percentage}%;"></div>
                    </div>
                  </div>

                  <!-- Expanded Linked Goals Sub-list -->
                  {#if isExpanded}
                    <div
                      class="border-t-2 border-ink-black/20 p-2.5 bg-surface-container-low space-y-1.5"
                      onclick={(e) => e.stopPropagation()}
                      onkeydown={(e) => e.stopPropagation()}
                      role="presentation"
                    >
                      <div class="flex items-center justify-between pb-1 text-[11px] font-bold text-forest-dark">
                        <span>Metas Vinculadas ({item.linkedGoals.length})</span>
                        <button
                          type="button"
                          onclick={() => openNewGoalForMilestone(item.milestone.id)}
                          class="text-terracotta font-extrabold hover:underline cursor-pointer"
                        >
                          + Adicionar Meta
                        </button>
                      </div>

                      {#if item.linkedGoals.length === 0}
                        <p class="text-[11px] text-on-surface-variant text-center py-2 font-medium">
                          Nenhuma meta vinculada ainda.
                        </p>
                      {:else}
                        {#each item.linkedGoals as lg (lg.goal.id)}
                          {@const isSelected = $goalStore.selectedGoalId === lg.goal.id}
                          <div
                            class="flex items-center justify-between p-2 rounded-lg stamp-border cursor-pointer transition-all {isSelected ? 'bg-terracotta text-surface-bright font-bold' : 'bg-surface-bright text-on-surface hover:bg-surface-container'}"
                            onclick={() => toggleGoalSelection(lg.goal.id)}
                            role="button"
                            tabindex="0"
                            onkeydown={(e) => { if (e.key === 'Enter') toggleGoalSelection(lg.goal.id); }}
                          >
                            <div class="flex items-center gap-1.5 min-w-0">
                              <span class="material-symbols-outlined text-[14px] {lg.progress.isCompleted ? (isSelected ? 'text-surface-bright' : 'text-forest-container') : (isSelected ? 'text-surface-bright' : 'text-paper-border')}">
                                {lg.progress.isCompleted ? 'check_circle' : 'radio_button_unchecked'}
                              </span>
                              <span class="text-xs truncate">{lg.goal.title}</span>
                            </div>
                            <span class="text-[11px] font-bold ml-2 shrink-0">
                              {lg.progress.formattedAccumulated}
                            </span>
                          </div>
                        {/each}
                      {/if}
                    </div>
                  {/if}
                </div>
              {/each}
            {/if}
          </div>
        {/if}

        <!-- Footer summary ledger -->
        <div class="mt-4 pt-3 border-t-2 border-ink-black/20">
          <div class="flex items-center justify-between text-xs mb-1.5">
            <span class="font-bold text-forest-dark uppercase flex items-center gap-1">
              <span class="material-symbols-outlined text-[15px] text-terracotta">donut_large</span>
              Progresso Geral
            </span>
            <span class="font-bold text-terracotta">{completedGoalsCount + activeGoalsCount} / {$goalStore.goalsWithProgress.length} Cumpridas ou Ativas</span>
          </div>
          <div class="w-full bg-surface-container-high h-3 rounded-full overflow-hidden stamp-border flex">
            <div class="bg-forest-dark h-full transition-all" style="width: {$dailyStatsStore.stats.dailyTargetPercentage}%;"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] text-on-surface-variant mt-2 font-medium">
            <span>{$dailyStatsStore.stats.dailyTargetPercentage}% da energia do dia investida</span>
            <span class="font-bold text-forest-dark">Total: {$dailyStatsStore.stats.formattedFocusTime}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ==========================================
         PANEL 2: CENTRO DE DISPARO / SESSÃO ATIVA (5 COLS)
         ========================================== -->
    <section class="lg:col-span-5 flex flex-col">
      {#if activeSession}
        <!-- CARD DE SESSÃO ATIVA (EM ANDAMENTO) -->
        <div class="relative bg-surface p-5 lg:p-6 rounded-marrow stamp-border-thick brutal-shadow-forest flex flex-col">
          <!-- Washi tape status -->
          <div class="absolute -top-3.5 left-6 px-4 py-1 {isPaused ? 'washi-tape-amber' : 'washi-tape-terracotta'} -rotate-1 pointer-events-none rounded-sm flex items-center justify-center gap-1.5 z-10">
            <span class="w-2 h-2 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-surface-bright animate-pulse'}"></span>
            <span class="text-[10px] {isPaused ? 'text-forest-dark' : 'text-surface-bright'} font-extrabold uppercase tracking-widest">
              {isPaused ? 'PAUSA TÉCNICA ATIVA' : 'CONCENTRAÇÃO EM ANDAMENTO'}
            </span>
          </div>

          <div class="pt-2 mb-4">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div class="flex items-center gap-2">
                {#if activeCategoryForSession}
                  <div class="flex items-center gap-1.5 bg-forest-dark text-amber-gold px-2.5 py-1 rounded-md stamp-border">
                    <span class="material-symbols-outlined text-[16px]">{activeCategoryForSession.icon}</span>
                    <span class="text-xs font-extrabold uppercase tracking-wider text-surface-bright">
                      {activeCategoryForSession.name}
                    </span>
                  </div>
                {/if}
              </div>

              {#if activeGoalForSession}
                <div class="inline-flex items-center gap-1.5 bg-terracotta-container/30 text-terracotta-dark border border-terracotta px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                  <span class="material-symbols-outlined text-[14px]">flag</span>
                  <span class="truncate max-w-[200px]">Meta: {activeGoalForSession.goal.title}</span>
                </div>
              {/if}
            </div>

            <h2 class="text-2xl font-extrabold text-forest-dark tracking-tight leading-snug">
              {activeSession.mission || 'Bloco de Foco Consciente'}
            </h2>
          </div>

          <!-- Monumental Countdown Box in Hub -->
          <div class="bg-surface-container-low p-5 rounded-marrow stamp-border brutal-shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden mb-4">
            <span class="text-[10px] uppercase font-bold text-terracotta tracking-widest">
              {isPaused ? 'TEMPO EM PAUSA' : `TEMPO RESTANTE (${Math.round(totalPlannedSec / 60)} MIN)`}
            </span>

            <div class="text-5xl lg:text-6xl font-extrabold text-forest-dark tracking-tighter my-2 tabular-nums">
              {#if isPaused}
                {pauseMode === 'defined' ? formatDurationMinutesSeconds(pauseRemaining) : formatDurationMinutesSeconds(pauseElapsed)}
              {:else}
                {formatDurationMinutesSeconds(focusRemaining)}
              {/if}
            </div>

            <!-- Segmented 12-block analog gauge -->
            <div class="w-full max-w-md mt-2 mb-1.5">
              <div class="grid grid-cols-12 gap-1.5">
                {#each Array(12) as _, i}
                  {@const isFilled = i < filledBlocksCount}
                  {@const isActive = i === filledBlocksCount}
                  <div
                    class="h-3 rounded-sm stamp-border transition-all {isFilled ? 'bg-forest-dark' : (isActive ? 'bg-amber-gold animate-pulse' : 'bg-surface-dim border-paper-border-variant')}"
                  ></div>
                {/each}
              </div>
            </div>

            <div class="flex items-center justify-between w-full max-w-md text-[10px] font-semibold text-paper-border uppercase mt-1">
              <span>Início: {activeSession.startedAt ? new Date(activeSession.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
              <span class="text-forest-dark font-bold">{focusPercentage}% ({formatDurationMinutesSeconds(actualFocusSec)})</span>
              <span>Alvo: {Math.round(totalPlannedSec / 60)}m</span>
            </div>
          </div>

          <!-- Primary Destination: IR PARA O MENU CONCENTRAÇÃO -->
          <button
            type="button"
            onclick={goToConcentrationMenu}
            class="btn-press group w-full bg-forest-dark hover:bg-forest-container text-surface-bright py-3.5 px-5 rounded-marrow stamp-border-thick brutal-shadow-forest transition-all flex items-center justify-center gap-2.5 cursor-pointer mb-3"
            title="Abrir a tela monumental de concentração em tela cheia"
          >
            <span class="material-symbols-outlined text-[22px] text-amber-gold group-hover:scale-110 transition-transform">open_in_full</span>
            <span class="text-sm font-extrabold uppercase tracking-wider text-surface-bright">
              IR PARA O MENU CONCENTRAÇÃO
            </span>
          </button>

          <!-- Secondary Actions: Mini Widget & Pausa/Retomar -->
          <div class="grid grid-cols-2 gap-2 mb-3">
            <button
              type="button"
              onclick={openMiniWidgetOverlay}
              class="btn-press py-2.5 px-3 bg-surface-container hover:bg-surface-container-high text-forest-dark rounded-lg stamp-border brutal-shadow-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              title="Abrir o mini widget flutuante no canto da tela mantendo o Hub aberto"
            >
              <span class="material-symbols-outlined text-[16px] text-terracotta">picture_in_picture_alt</span>
              ABRIR WIDGET PiP
            </button>

            {#if !isPaused}
              <button
                type="button"
                onclick={() => handleDefinedPause(10)}
                class="btn-press py-2.5 px-3 bg-surface-container hover:bg-surface-container-high text-forest-dark rounded-lg stamp-border brutal-shadow-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span class="material-symbols-outlined text-[16px]">pause_circle</span>
                PAUSAR BLOCO
              </button>
            {:else}
              <button
                type="button"
                onclick={handleResume}
                class="btn-press py-2.5 px-3 bg-amber-gold hover:bg-amber-gold/90 text-forest-dark rounded-lg stamp-border-thick brutal-shadow-sm text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span class="material-symbols-outlined text-[16px]">play_circle</span>
                RETOMAR FOCO
              </button>
            {/if}
          </div>

          <!-- Bottom Actions: Concluir [HONK!] e Interromper -->
          <div class="pt-3 border-t border-ink-black/15 flex items-center justify-between gap-3">
            <button
              type="button"
              onclick={promptInterruptFromHub}
              class="btn-press text-xs font-bold text-terracotta hover:text-terracotta-dark uppercase tracking-wider underline cursor-pointer"
            >
              Interromper Bloco
            </button>

            <button
              type="button"
              onclick={handleSealFromHub}
              class="btn-press py-2 px-4 bg-forest-dark hover:bg-forest-container text-surface-bright rounded-lg stamp-border-thick brutal-shadow text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <span class="material-symbols-outlined text-[16px] text-amber-gold">check_circle</span>
              CONCLUIR BLOCO [HONK!]
            </button>
          </div>
        </div>
      {:else}
        <!-- Form normal de COMEÇAR OS TRABALHOS (quando não há sessão ativa) -->
        <div class="relative bg-surface p-5 lg:p-6 rounded-marrow stamp-border-thick brutal-shadow-forest flex flex-col">
          <!-- Washi tape corner clip -->
          <div class="absolute -bottom-2 -left-2 w-28 h-5 washi-tape-amber -rotate-3 rounded-sm pointer-events-none"></div>

          <div class="flex items-start justify-between mb-5">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-wider text-terracotta">DISPARADOR DE HIPERFOCO</span>
              <h2 class="text-2xl font-extrabold text-forest-dark tracking-tight mt-0.5 leading-tight">COMEÇAR OS TRABALHOS</h2>
            </div>
            {#if selectedGoalItem}
              <button
                type="button"
                onclick={unlinkGoal}
                class="btn-press flex items-center gap-1 text-[11px] font-bold text-on-surface-variant hover:text-terracotta px-2.5 py-1 rounded-md bg-surface-container hover:bg-surface-container-high stamp-border-sm transition-all cursor-pointer"
                title="Desvincular meta e voltar ao modo livre de categorias"
              >
                <span class="material-symbols-outlined text-[14px]">close</span>
                <span>Desvincular Meta</span>
              </button>
            {/if}
          </div>

        <!-- SEÇÃO DE VÍNCULO: CARD DA META vs SELETOR MANUAL DE CATEGORIAS -->
        {#if selectedGoalItem}
          <!-- CARD DE COMPROMISSO ALVO VINCULADO (Substitui o seletor 2x2 de categorias) -->
          {@const boundCat = $categoryStore.categories.find(c => c.id === selectedGoalItem.goal.categoryId)}
          <div class="bg-surface-container-low rounded-marrow p-4 stamp-border brutal-shadow-sm mb-5 transition-all">
            <!-- Grid: Meta (Esquerda) + Milestone Pai (Direita) -->
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 pb-3 border-b border-ink-black/15">
              <!-- Lado Esquerdo: Meta & Categoria Padronizada -->
              <div class="{linkedMilestoneItem ? 'md:col-span-7' : 'md:col-span-12'} flex flex-col justify-between">
                <div>
                  <div class="flex items-center gap-1.5 mb-1">
                    <span class="material-symbols-outlined text-[16px] text-terracotta">target</span>
                    <span class="text-[10px] font-extrabold uppercase tracking-wider text-terracotta">COMPROMISSO ALVO</span>
                  </div>
                  <h3 class="text-base font-extrabold text-forest-dark tracking-tight leading-snug">
                    {selectedGoalItem.goal.title}
                  </h3>
                  {#if selectedGoalItem.goal.description}
                    <p class="text-[11px] text-on-surface-variant line-clamp-1 mt-0.5">
                      {selectedGoalItem.goal.description}
                    </p>
                  {/if}
                </div>

                <!-- Categoria Padronizada (estilo idêntico ao Marrow com lock) + Tipo de Meta -->
                <div class="flex flex-wrap items-center gap-2 mt-2.5">
                  <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-forest-dark text-surface-bright stamp-border-sm font-bold text-xs" title="Categoria travada pela meta">
                    <span class="material-symbols-outlined text-[15px] text-amber-gold">{boundCat ? boundCat.icon : 'folder'}</span>
                    <span class="uppercase tracking-tight">{boundCat ? boundCat.name : 'GERAL'}</span>
                    <span class="material-symbols-outlined text-[12px] opacity-75" title="Travada para esta sessão">lock</span>
                  </div>

                  <span class="text-[10px] font-bold uppercase px-2 py-1 rounded-[8px] bg-ink-black text-surface-bright stamp-border-sm">
                    {selectedGoalItem.goal.type === 'FIXED_DAILY' ? 'FIXA DIÁRIA' : (selectedGoalItem.goal.type === 'CYCLE' ? 'CICLO' : 'SÓ HOJE')}
                  </span>
                </div>
              </div>

              <!-- Lado Direito: Milestone com Detalhes (se vinculado) -->
              {#if linkedMilestoneItem}
                <div class="md:col-span-5 bg-surface-container-high p-2.5 rounded-[10px] stamp-border-sm flex flex-col justify-between">
                  <div>
                    <div class="flex items-center justify-between text-[10px] font-extrabold uppercase text-forest-dark mb-1">
                      <span class="flex items-center gap-1">
                        <span class="material-symbols-outlined text-[13px] text-terracotta">flag</span>
                        <span>MILESTONE PAI</span>
                      </span>
                      <span class="text-terracotta font-bold">{linkedMilestoneItem.progress.percentage}%</span>
                    </div>
                    <h4 class="text-xs font-bold text-ink-black tracking-tight truncate" title={linkedMilestoneItem.milestone.title}>
                      {linkedMilestoneItem.milestone.title}
                    </h4>
                  </div>

                  <div class="mt-2 pt-1.5 border-t border-ink-black/10 flex items-center justify-between text-[10px] text-on-surface-variant">
                    <span>Metas vinculadas:</span>
                    <span class="font-extrabold text-forest-dark">
                      {linkedMilestoneItem.progress.completedGoalsCount} de {linkedMilestoneItem.progress.totalGoalsCount} concluídas
                    </span>
                  </div>
                </div>
              {/if}
            </div>

            <!-- Progresso Acumulado da Meta -->
            <div class="pt-3">
              <div class="flex items-center justify-between text-xs font-bold mb-1.5">
                <span class="text-on-surface-variant">Progresso Acumulado</span>
                <div class="flex items-center gap-2">
                  <span class="text-forest-dark font-extrabold">{selectedGoalItem.progress.formattedProgress}</span>
                  {#if goalRemainingMin > 0}
                    <span class="text-[10px] px-1.5 py-0.2 bg-terracotta text-surface-bright rounded font-extrabold stamp-border-sm">
                      FALTAM {goalRemainingMin} MIN
                    </span>
                  {:else}
                    <span class="text-[10px] px-1.5 py-0.2 bg-forest-dark text-surface-bright rounded font-extrabold stamp-border-sm">
                      100% CONCLUÍDA
                    </span>
                  {/if}
                </div>
              </div>
              <div class="w-full h-2.5 bg-surface-dim rounded-full overflow-hidden stamp-border-sm">
                <div class="h-full bg-forest-dark transition-all duration-300" style="width: {selectedGoalItem.progress.percentage}%;"></div>
              </div>
            </div>
          </div>
        {:else}
          <!-- SELETOR MANUAL DE CATEGORIAS (quando nenhuma meta está selecionada) -->
          <div class="mb-5">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs text-ink-black font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px] text-forest-dark">folder_open</span>
                CATEGORIA DE TRABALHO
              </span>
            </div>

            <div class="grid grid-cols-2 gap-2 mb-3">
              {#each $categoryStore.categories as cat (cat.id)}
                {@const isSelected = $categoryStore.selectedCategoryId === cat.id}
                {@const todayTime = getCategoryTodayTime(cat.id)}
                <div class="relative group">
                  <button
                    type="button"
                    onclick={() => categoryStore.selectCategory(cat.id)}
                    class="btn-press w-full flex flex-col justify-between p-2.5 rounded-marrow stamp-border text-left transition-transform cursor-pointer min-h-[64px] {isSelected ? 'bg-forest-dark text-surface-bright brutal-shadow -rotate-0.5 font-bold' : 'bg-surface-container text-on-surface brutal-shadow-sm hover:bg-surface-container-high'}"
                  >
                    <div class="flex items-center justify-between w-full">
                      <div class="flex items-center gap-2">
                        <span class="material-symbols-outlined text-[18px] {isSelected ? 'text-amber-gold' : 'text-forest-dark'}">{cat.icon}</span>
                        <span class="text-xs font-bold tracking-tight uppercase leading-none truncate max-w-[100px]">{cat.name}</span>
                      </div>
                      {#if isSelected}
                        <span class="text-[9px] bg-terracotta text-surface-bright px-1.5 py-0.2 rounded-full font-bold uppercase stamp-border shrink-0">ATIVO</span>
                      {/if}
                    </div>
                    <div class="w-full text-right text-[10px] font-bold mt-1.5 {isSelected ? 'text-primary-fixed-dim' : 'text-paper-border'}">
                      ⏱ {todayTime} hoje
                    </div>
                  </button>

                  <!-- Subtle hover actions on category card -->
                  <div class="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center gap-1 z-20">
                    <button
                      type="button"
                      onclick={(e) => { e.stopPropagation(); openEditCategory(cat); }}
                      class="w-5 h-5 rounded bg-surface-bright hover:bg-forest-dark hover:text-amber-gold text-forest-dark stamp-border flex items-center justify-center shadow-sm cursor-pointer"
                      title="Editar Categoria"
                    >
                      <span class="material-symbols-outlined text-[12px]">edit</span>
                    </button>
                    {#if !cat.isDefault}
                      <button
                        type="button"
                        onclick={(e) => { e.stopPropagation(); promptDeactivateCategory(cat); }}
                        class="w-5 h-5 rounded bg-surface-bright hover:bg-terracotta hover:text-white text-forest-dark stamp-border flex items-center justify-center shadow-sm cursor-pointer"
                        title="Desativar Categoria"
                      >
                        <span class="material-symbols-outlined text-[12px]">delete</span>
                      </button>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>

            <!-- Nova Categoria button -->
            <button
              type="button"
              onclick={openNewCategoryModal}
              class="btn-press w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-surface-container-high hover:bg-surface-container-highest border border-dashed border-ink-black text-ink-black rounded-marrow text-xs font-bold uppercase transition-all brutal-shadow-sm cursor-pointer mb-3"
            >
              <span class="material-symbols-outlined text-[15px]">add</span>Nova Categoria de Trabalho
            </button>
          </div>
        {/if}

        <!-- 1. DURATION SELECTOR -->
        {#if selectedGoalItem && goalRemainingMin > 0}
          <!-- DURAÇÃO VINCULADA À META -->
          <div class="mb-5">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs text-ink-black font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px] text-forest-dark">timer</span>
                1. DURAÇÃO DO BLOCO (VINCULADO À META)
              </span>
              <span class="text-[10px] font-bold text-terracotta uppercase bg-secondary-fixed px-2 py-0.5 rounded-full stamp-border-sm">
                TEMPO RESTANTE FIXO
              </span>
            </div>

            <div class="p-3.5 bg-forest-dark text-surface-bright rounded-marrow stamp-border brutal-shadow flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg bg-amber-gold text-forest-dark flex items-center justify-center font-black stamp-border">
                  <span class="material-symbols-outlined text-[22px]">hourglass_bottom</span>
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-xl font-extrabold tracking-tight">{goalRemainingMin} MINUTOS</span>
                    <span class="text-[9px] font-bold uppercase px-1.5 py-0.2 bg-surface-bright text-forest-dark rounded stamp-border-sm">EXATO</span>
                  </div>
                  <p class="text-[11px] text-primary-fixed-dim font-medium">Tempo exato restante para atingir a meta hoje ({formatDurationHuman(selectedGoalItem.goal.targetDurationSec)} total)</p>
                </div>
              </div>
              <div class="text-right shrink-0">
                <span class="text-xs font-bold text-amber-gold block">100% AO CONCLUIR</span>
                <span class="text-[10px] text-primary-fixed-dim">Sessão de fechamento</span>
              </div>
            </div>
          </div>
        {:else}
          <!-- DURAÇÃO PADRÃO -->
          <div class="mb-5">
            <span class="block text-xs text-ink-black font-extrabold uppercase tracking-wider mb-2">
              1. DURAÇÃO DO BLOCO
            </span>
            <div class="grid grid-cols-12 gap-2">
              <button
                type="button"
                onclick={selectStandardDuration}
                class="col-span-7 btn-press flex flex-col items-center justify-center py-2.5 px-3 rounded-marrow stamp-border transition-all cursor-pointer {!isCustomDurationActive ? 'bg-forest-dark text-surface-bright brutal-shadow -rotate-0.5' : 'bg-surface-container-high text-on-surface'}"
              >
                <span class="text-base font-bold tracking-tight">45 MIN</span>
                <span class="text-[10px] font-bold tracking-wider uppercase {!isCustomDurationActive ? 'text-primary-fixed-dim' : 'text-paper-border'}">PADRÃO MARROW</span>
              </button>

              <div class="col-span-5 flex items-center justify-between p-2 bg-surface-container-high rounded-marrow stamp-border brutal-shadow-sm {isCustomDurationActive ? 'ring-2 ring-forest-dark' : ''}">
                <button
                  type="button"
                  onclick={selectCustomDuration}
                  class="flex flex-col pl-1.5 text-left flex-1"
                >
                  <span class="text-sm font-bold text-ink-black leading-none">{customDurationMin} MIN</span>
                  <span class="text-[9px] text-on-surface-variant font-bold uppercase leading-tight mt-0.5">PERSONALIZADO</span>
                </button>
                <div class="flex flex-col gap-1 ml-1">
                  <button
                    type="button"
                    onclick={incrementCustom}
                    class="w-6 h-5 flex items-center justify-center bg-surface-container rounded stamp-border hover:bg-surface-bright active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <span class="material-symbols-outlined text-[14px] text-ink-black">arrow_drop_up</span>
                  </button>
                  <button
                    type="button"
                    onclick={decrementCustom}
                    class="w-6 h-5 flex items-center justify-center bg-surface-container rounded stamp-border hover:bg-surface-bright active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <span class="material-symbols-outlined text-[14px] text-ink-black">arrow_drop_down</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        {/if}

        <!-- 2. OBJECTIVE / NOTE INPUT -->
        <div class="mb-5">
          <label for="hub-mission-input" class="block text-xs text-ink-black font-extrabold uppercase tracking-wider mb-2">
            2. REGISTRO DE ENTREGA DO BLOCO
          </label>
          <div class="bg-surface-container-low p-3 rounded-marrow stamp-border brutal-shadow-sm">
            <input
              id="hub-mission-input"
              type="text"
              bind:value={missionText}
              placeholder={selectedGoalItem ? `Focar em: ${selectedGoalItem.goal.title}` : 'Ex.: Redigir reflexão semanal sem interrupções e sem alternar abas...'}
              class="w-full bg-transparent text-sm text-on-surface placeholder:text-paper-border outline-none font-medium"
            />
          </div>
        </div>

        <!-- Goose Shield Interactive Switch -->
        <div class="p-3.5 bg-surface-container-highest rounded-marrow stamp-border brutal-shadow-sm mb-6 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-lg bg-terracotta text-surface-bright flex items-center justify-center font-bold stamp-border">
              <span class="material-symbols-outlined text-[20px]">security</span>
            </div>
            <div>
              <p class="text-xs font-bold text-ink-black leading-tight uppercase">ESCUDO DO GANSO (ANTI-FEED)</p>
              <p class="text-[11px] text-on-surface-variant">Bloqueia Twitter/X, Reels, TikTok e feeds vazios</p>
            </div>
          </div>
          <button
            type="button"
            onclick={() => shieldEnabled = !shieldEnabled}
            class="btn-press flex-shrink-0 px-3.5 py-1.5 text-xs font-bold uppercase rounded-lg stamp-border brutal-shadow-sm transition-all cursor-pointer {shieldEnabled ? 'bg-forest-dark text-surface-bright' : 'bg-terracotta text-surface-bright'}"
          >
            {shieldEnabled ? 'LIGADO' : 'PAUSADO'}
          </button>
        </div>

        <!-- GIANT ACTION CTA BUTTON (PUNCH BRUTALIST) -->
        <button
          type="button"
          onclick={handleStartSession}
          class="btn-press group relative w-full bg-forest-dark hover:bg-forest-container text-surface-bright py-4 px-6 rounded-marrow stamp-border-thick brutal-shadow-forest transition-all flex items-center justify-center gap-3 cursor-pointer overflow-hidden"
        >
          <span class="material-symbols-outlined text-[26px] text-amber-gold group-hover:rotate-12 transition-transform">alarm_on</span>
          <span class="text-lg font-bold uppercase tracking-tight text-surface-bright">
            INICIAR CONCENTRAÇÃO ({selectedDurationMin} MIN)
          </span>
          <span class="text-xs bg-terracotta px-2.5 py-0.5 rounded-full text-surface-bright uppercase font-extrabold tracking-widest stamp-border">
            [HONK!]
          </span>
        </button>
      </div>
      {/if}
    </section>

    <!-- ==========================================
         PANEL 3: TEMPO RESTANTE & ALERTA (3 COLS)
         ========================================== -->
    <section class="lg:col-span-3 flex flex-col gap-5">
      <div class="relative bg-surface-container-low p-5 rounded-marrow stamp-border-thick brutal-shadow flex flex-col">
        <!-- Washi tape header flag -->
        <div class="absolute -top-3.5 left-6 px-3 py-1 washi-tape-terracotta rotate-2 pointer-events-none rounded-sm flex items-center justify-center">
          <span class="text-[9px] text-terracotta-dark font-extrabold uppercase tracking-widest">TEMPO ÚTIL</span>
        </div>

        <h3 class="text-lg font-bold text-forest-dark tracking-tight mt-1">
          TEMPO RESTANTE
        </h3>

        <!-- Monumental Counter -->
        <div class="bg-surface-bright p-5 rounded-marrow stamp-border brutal-shadow-sm flex flex-col items-center justify-center text-center my-3">
          <span class="text-[10px] uppercase font-bold text-terracotta tracking-widest">ENERGIA DISPONÍVEL HOJE</span>
          <span class="text-4xl font-extrabold text-forest-dark tracking-tighter mt-1">
            {$dailyStatsStore.stats.formattedRemainingEnergy}
          </span>
          <span class="text-[10px] text-paper-border font-medium mt-1 uppercase">Orçamento diário: 06h</span>
        </div>

        <!-- Category ledger receipt -->
        <div class="space-y-2 bg-surface p-3.5 rounded-marrow stamp-border brutal-shadow-sm">
          <div class="flex items-center justify-between text-xs pb-1.5 border-b border-ink-black/20 font-bold">
            <span class="text-ink-black uppercase tracking-wider flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[15px] text-forest-dark">pie_chart</span>
              Tempo por Categoria
            </span>
            <span class="text-forest-dark">{$dailyStatsStore.todaySessions.length} blocos</span>
          </div>

          <div class="space-y-2 pt-1 pb-1 text-xs">
            {#each $dailyStatsStore.stats.categoryBreakdown as breakdown (breakdown.categoryId)}
              <div class="flex items-center justify-between">
                <span class="text-on-surface-variant flex items-center gap-1.5 font-medium">
                  <span class="material-symbols-outlined text-[15px] text-forest-dark">{breakdown.icon}</span>
                  {breakdown.categoryName}
                </span>
                <span class="font-bold text-forest-dark {breakdown.focusSec > 0 ? 'bg-primary-fixed/50' : 'bg-surface-dim'} px-2 py-0.5 rounded-full stamp-border">
                  {breakdown.formattedTime}
                </span>
              </div>
            {/each}
          </div>

          <div class="pt-2 border-t border-ink-black/20 flex items-center justify-between text-xs">
            <span class="text-terracotta font-bold uppercase tracking-wider">Livre Restante</span>
            <span class="font-extrabold text-terracotta bg-terracotta-container/30 px-2.5 py-0.5 rounded-full stamp-border">
              {$dailyStatsStore.stats.formattedRemainingEnergy}
            </span>
          </div>
        </div>
      </div>

      <!-- Stamps do Dia (Histórico Recente) -->
      <div class="bg-surface-container p-4 rounded-marrow stamp-border brutal-shadow flex flex-col">
        <div class="flex items-center justify-between pb-2 border-b border-ink-black/15">
          <span class="text-xs font-bold uppercase tracking-wider text-forest-dark flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[16px] text-forest-dark">history</span>
            Stamps de Hoje
          </span>
          <span class="text-[10px] font-bold bg-surface-bright px-2 py-0.5 rounded stamp-border">
            {$dailyStatsStore.todaySessions.length}
          </span>
        </div>

        <div class="space-y-2 mt-2.5 max-h-[220px] overflow-y-auto pr-1">
          {#if $dailyStatsStore.todaySessions.length === 0}
            <p class="text-[11px] text-on-surface-variant text-center py-3 font-medium">
              Nenhum stamp selado ainda hoje.
            </p>
          {:else}
            {#each $dailyStatsStore.todaySessions as sess (sess.id)}
              <div class="p-2.5 bg-surface-bright rounded-lg stamp-border brutal-shadow-sm flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-xs font-bold text-forest-dark truncate leading-tight">{sess.mission}</p>
                  <p class="text-[10px] text-on-surface-variant truncate mt-0.5">
                    {formatDurationMinutesSeconds(sess.actualFocusSec)} focado
                  </p>
                </div>
                {#if sess.status === 'INTERRUPTED'}
                  <button
                    type="button"
                    onclick={() => handleResumeInterrupted(sess.id)}
                    class="btn-press px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 hover:bg-amber-200 text-amber-950 stamp-border"
                  >
                    Retomar
                  </button>
                {:else}
                  <span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-primary-fixed text-forest-dark stamp-border">
                    Selado
                  </span>
                {/if}
              </div>
            {/each}
          {/if}
        </div>
      </div>
    </section>

  </div>
</div>

<!-- Modals -->
<NewGoalModal
  isOpen={isNewGoalModalOpen}
  goalToEdit={goalToEdit}
  initialMilestoneId={initialMilestoneIdForNewGoal}
  onClose={() => {
    isNewGoalModalOpen = false;
    goalToEdit = null;
    initialMilestoneIdForNewGoal = null;
  }}
/>

<NewMilestoneModal
  isOpen={isNewMilestoneModalOpen}
  milestoneToEdit={milestoneToEdit}
  onClose={() => {
    isNewMilestoneModalOpen = false;
    milestoneToEdit = null;
  }}
/>

<NewCategoryModal
  isOpen={isNewCategoryModalOpen}
  categoryToEdit={categoryToEdit}
  onClose={() => {
    isNewCategoryModalOpen = false;
    categoryToEdit = null;
  }}
/>

<ConfirmModal
  isOpen={isConfirmModalOpen}
  title={confirmTitle}
  subtitle={confirmSubtitle}
  message={confirmMessage}
  confirmText={confirmConfirmText}
  cancelText={confirmCancelText}
  isAlertOnly={confirmIsAlertOnly}
  isDestructive={confirmIsDestructive}
  onConfirm={confirmAction}
  onClose={() => isConfirmModalOpen = false}
/>

<svelte:window
  onclick={closeContextMenu}
  onkeydown={(e) => { if (e.key === 'Escape') closeContextMenu(); }}
/>

<!-- Context Menu Nativo (Clique Direito) -->
{#if contextMenu.isOpen}
  <div
    class="fixed z-50 w-52 bg-surface-bright rounded-lg stamp-border brutal-shadow-lg p-1.5 flex flex-col gap-1 text-xs select-none"
    style="left: {contextMenu.x}px; top: {contextMenu.y}px;"
    onclick={(e) => e.stopPropagation()}
    onkeydown={(e) => e.stopPropagation()}
    role="menu"
    tabindex="-1"
  >
    {#if contextMenu.type === 'GOAL' && contextMenu.targetGoal}
      {@const targetItem = $goalStore.goalsWithProgress.find(g => g.goal.id === contextMenu.targetGoal?.id)}
      {@const isTargetCompleted = targetItem ? targetItem.progress.isCompleted : contextMenu.targetGoal.status === 'COMPLETED'}
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetGoal) toggleGoalSelection(contextMenu.targetGoal.id);
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-container font-bold text-left cursor-pointer transition-colors"
      >
        <span>{$goalStore.selectedGoalId === contextMenu.targetGoal.id ? 'Desmarcar Alvo' : 'Definir como Alvo'}</span>
        <span class="material-symbols-outlined text-[15px] text-terracotta">target</span>
      </button>
      <button
        type="button"
        onclick={async () => {
          if (contextMenu.targetGoal) {
            await goalStore.toggleGoalStatus(contextMenu.targetGoal.id);
          }
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-container font-bold text-left cursor-pointer transition-colors"
      >
        <span>{isTargetCompleted ? 'Reabrir Meta' : 'Concluir Meta'}</span>
        <span class="material-symbols-outlined text-[15px] text-forest-container">check_circle</span>
      </button>
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetGoal) openEditGoal(contextMenu.targetGoal);
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-container font-bold text-left cursor-pointer transition-colors"
      >
        <span>Editar Meta</span>
        <span class="material-symbols-outlined text-[15px] text-forest-dark">edit</span>
      </button>
      <div class="border-t border-ink-black/20 my-0.5"></div>
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetGoal) promptDeactivateGoal(contextMenu.targetGoal);
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-error/15 text-error font-bold text-left cursor-pointer transition-colors"
      >
        <span>Desativar Meta</span>
        <span class="material-symbols-outlined text-[15px]">delete</span>
      </button>
    {:else if contextMenu.type === 'MILESTONE' && contextMenu.targetMilestone}
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetMilestone) openNewGoalForMilestone(contextMenu.targetMilestone.id);
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-container font-bold text-left cursor-pointer transition-colors"
      >
        <span>+ Vincular Meta</span>
        <span class="material-symbols-outlined text-[15px] text-amber-gold">add_task</span>
      </button>
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetMilestone) openEditMilestone(contextMenu.targetMilestone);
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-container font-bold text-left cursor-pointer transition-colors"
      >
        <span>Editar Marco</span>
        <span class="material-symbols-outlined text-[15px] text-forest-dark">edit</span>
      </button>
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetMilestone) {
            handleMilestoneStatusChange(
              contextMenu.targetMilestone.id,
              contextMenu.targetMilestone.status === 'ACTIVE' ? 'COMPLETED' : 'ACTIVE'
            );
          }
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-container font-bold text-left cursor-pointer transition-colors"
      >
        <span>{contextMenu.targetMilestone.status === 'ACTIVE' ? 'Concluir Marco' : 'Reativar Marco'}</span>
        <span class="material-symbols-outlined text-[15px] text-forest-container">check_circle</span>
      </button>
      <div class="border-t border-ink-black/20 my-0.5"></div>
      <button
        type="button"
        onclick={() => {
          if (contextMenu.targetMilestone) promptDeactivateMilestone(contextMenu.targetMilestone);
          closeContextMenu();
        }}
        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-error/15 text-error font-bold text-left cursor-pointer transition-colors"
      >
        <span>Desativar Marco</span>
        <span class="material-symbols-outlined text-[15px]">delete</span>
      </button>
    {/if}
  </div>
{/if}
