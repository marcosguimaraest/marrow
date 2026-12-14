<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { sessionStore, dailyStatsStore, categoryStore, goalStore, milestoneStore, audioService, taskbarWidgetPreferencesStore } from '../stores';
  import type { SessionStoreState } from '../stores/session-store';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';
  import { calculateGoalRemainingMin, type Goal, type GoalWithProgress } from '../domain/goal';
  import type { Category } from '../domain/category';
  import type { Milestone, MilestoneStatus } from '../domain/milestone';
  import type { LifeTerritory } from '../domain/session';
  import type { PlanningTab } from './hub/types';
  import TopBar from './hub/TopBar.svelte';
  import BottomBar from './hub/BottomBar.svelte';
  import SplitPlaneLayout from './hub/SplitPlaneLayout.svelte';
  import PlanningDrawer from './hub/PlanningDrawer.svelte';
  import KineticClockCluster from './hub/KineticClockCluster.svelte';
  import BrandMonument from './hub/BrandMonument.svelte';
  import FocusSetup from './hub/FocusSetup.svelte';
  import FocusSummary from './hub/FocusSummary.svelte';
  import DailyOverview from './hub/DailyOverview.svelte';
  import HubPanel from './hub/HubPanel.svelte';
  import { modalFocus } from './hub/modal-focus';
  import NewGoalModal from './modals/NewGoalModal.svelte';
  import NewMilestoneModal from './modals/NewMilestoneModal.svelte';
  import NewCategoryModal from './modals/NewCategoryModal.svelte';
  import ConfirmModal from './modals/ConfirmModal.svelte';

  let freeDurationMin = 45;
  let mission = '';
  let shieldEnabled = true;
  let isMuted = audioService.isMuted();
  let isDrawerOpen = false;
  let desktopSnap = false;
  let activeTab: PlanningTab = 'METAS';
  let expandedMilestoneIds = new Set<string>();
  let panel: 'stats' | 'history' | 'setup' | null = null;
  let timedPause: { sessionId: string; restoreFocus: () => void } | null = null;
  let clockButton: HTMLButtonElement | undefined;
  let goalDialog: { goal: Goal | null; milestoneId: string | null } | null = null;
  let milestoneDialog: { milestone: Milestone | null } | null = null;
  let categoryDialog: { category: Category | null } | null = null;
  let loading = true;
  let pending = false;
  let initialized = false;
  let errorMessage = '';
  let selectedTarget: GoalWithProgress | null = null;
  let previousGoalId: string | null = null;
  let dialogTrigger: HTMLElement | null = null;
  let dialogFallback: HTMLElement | null = null;
  let interruptionReason = '';

  const timedPausePresets = [
    { minutes: 5, label: '+5m Café' },
    { minutes: 10, label: '+10m Respirar' },
    { minutes: 15, label: '+15m Alongar' },
  ];

  interface MenuAction {
    label: string;
    run: () => void | Promise<unknown>;
    destructive?: boolean;
  }
  let contextMenu: { x: number; y: number; actions: MenuAction[] } | null = null;
  let menuElement: HTMLDivElement | undefined;
  let menuTrigger: HTMLElement | null = null;
  let confirmation: {
    title: string;
    message: string;
    action?: () => Promise<unknown>;
    destructive?: boolean;
    confirmText?: string;
    interruptionSessionId?: string;
  } | null = null;

  $: activeSession = $sessionStore.activeSession;
  $: {
    const { goalsWithProgress, selectedGoalId, loading: goalsLoading } = $goalStore;
    const candidate = goalsWithProgress.find(({ goal }) => goal.id === selectedGoalId) ?? null;
    const shouldClear = !!selectedGoalId && !loading && !goalsLoading
      && (candidate?.progress.isCompleted || candidate?.goal.isActive === false || (initialized && !candidate));
    const targetId = shouldClear ? null : selectedGoalId;
    selectedTarget = targetId ? candidate : null;
    if (targetId !== previousGoalId) {
      if (!targetId) freeDurationMin = 45;
      previousGoalId = targetId;
    }
    if (shouldClear) goalStore.selectGoal(null);
  }
  $: linkedMilestone = $milestoneStore.milestonesWithProgress.find(item => item.milestone.id === selectedTarget?.goal.milestoneId) ?? null;
  $: durationMin = selectedTarget ? calculateGoalRemainingMin(selectedTarget.goal.targetDurationSec, selectedTarget.progress.accumulatedSec) : freeDurationMin;
  $: sessionCategoryId = selectedTarget?.goal.categoryId ?? $categoryStore.selectedCategoryId;
  $: sessionCategory = $categoryStore.categories.find(category => category.id === sessionCategoryId);
  $: displayCategoryName = $categoryStore.categories.find(category => category.id === (activeSession?.categoryId ?? sessionCategoryId))?.name ?? 'SEM CATEGORIA';
  $: statusLabel = activeSession ? ($sessionStore.isPaused ? 'EM PAUSA' : 'FOCO ATIVO') : 'PRONTO';

  let clockState: 'ready' | 'focusing' | 'paused' = 'ready';
  $: clockState = activeSession ? ($sessionStore.isPaused ? 'paused' : 'focusing') : 'ready';
  $: busy = loading || pending;
  $: ending = !!activeSession && $sessionStore.focusRemainingSec <= 0;
  $: startLabel = selectedTarget ? `INICIAR FOCO (${durationMin} MIN)` : 'INICIAR FOCO';
  $: canOpenTimedPause = !!activeSession && !$sessionStore.isPaused && !ending;
  $: if (timedPause && !canPauseSession($sessionStore, timedPause.sessionId)) timedPause = null;
  $: activeGoals = $goalStore.goalsWithProgress.filter(({ goal, progress }) =>
    goal.isActive !== false && goal.status !== 'ARCHIVED' && goal.status !== 'ABANDONED' && !progress.isCompleted
  );
  $: cycleAllocatedSec = activeGoals.filter(({ goal }) => goal.type === 'CYCLE' && (goal.status ?? 'ACTIVE') === 'ACTIVE')
    .reduce((sum, { goal }) => sum + goal.targetDurationSec, 0);
  $: hasOpenDialog = !!(goalDialog || milestoneDialog || categoryDialog || confirmation || panel || timedPause);
  $: hasModal = !!(goalDialog || milestoneDialog || categoryDialog || confirmation);

  onMount(() => { void initialize(); });

  function describeError(error: unknown): string { return error instanceof Error ? error.message : String(error); }

  async function initialize() {
    loading = true;
    errorMessage = '';
    try {
      if ($categoryStore.categories.length) await categoryStore.refresh();
      else await categoryStore.init();
      await refreshPlanning();
      initialized = true;
    } catch (error) {
      errorMessage = `Não foi possível carregar o Hub: ${describeError(error)}`;
    } finally {
      loading = false;
    }
  }

  async function refreshPlanning() {
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
  }

  async function perform(action: () => void | Promise<unknown>) {
    if (loading || pending) return;
    pending = true;
    errorMessage = '';
    try {
      await action();
    } catch (error) {
      errorMessage = `Não foi possível concluir a ação: ${describeError(error)}`;
    } finally {
      pending = false;
    }
  }

  function legacyTerritory(categoryName: string): LifeTerritory {
    if (/DEV|CÓDIGO/.test(categoryName)) return 'TRABALHO_PROFUNDO';
    if (/ESTUDO|LEITURA/.test(categoryName)) return 'ESTUDO_LEITURA';
    if (/ESCRITA|ZINE/.test(categoryName)) return 'CRIACAO_BRUTA';
    return 'OFFLINE_TOTAL';
  }

  async function startFocus() {
    if (!initialized) return;
    await perform(async () => {
      if (!sessionStore.getSnapshot().activeSession) {
        await sessionStore.startSession({
          mission: mission.trim() || (selectedTarget ? `Focar em: ${selectedTarget.goal.title}` : sessionCategory?.name ?? 'Bloco de Foco Consciente'),
          territory: sessionCategory ? legacyTerritory(sessionCategory.name) : 'TRABALHO_PROFUNDO',
          plannedDurationSec: durationMin * 60,
          shieldEnabled,
          categoryId: sessionCategoryId || undefined,
          goalId: selectedTarget?.goal.id,
        });
        isDrawerOpen = false;
      }
    });
  }

  function canPauseSession(snapshot: SessionStoreState, sessionId: string) {
    return snapshot.activeSession?.id === sessionId && !snapshot.isPaused && snapshot.focusRemainingSec > 0;
  }

  function openTimedPause(event: MouseEvent) {
    const snapshot = sessionStore.getSnapshot();
    const sessionId = snapshot.activeSession?.id;
    if (!sessionId || busy || hasOpenDialog || !canPauseSession(snapshot, sessionId)) return;
    const trigger = event.currentTarget as HTMLButtonElement;
    timedPause = {
      sessionId,
      restoreFocus: () => {
        void tick().then(() => {
          if (hasOpenDialog) return;
          const target = canPauseSession(sessionStore.getSnapshot(), sessionId) && trigger.isConnected
            ? trigger : clockButton;
          if (target?.isConnected) target.focus();
        });
      },
    };
  }

  function startTimedPause(durationMin: number) {
    if (!timedPause || !canPauseSession(sessionStore.getSnapshot(), timedPause.sessionId)) return;
    timedPause = null;
    void perform(() => sessionStore.pauseSession({ mode: 'defined', durationMin }));
  }

  function resumeInterrupted(id: string) {
    void perform(async () => {
      if (!sessionStore.getSnapshot().activeSession) await sessionStore.resumeInterruptedSession(id);
      panel = null;
    });
  }

  function activateClock() {
    const snapshot = sessionStore.getSnapshot();
    if (!snapshot.activeSession) void startFocus();
    else if (snapshot.isPaused) void perform(() => sessionStore.resumeSession());
    else if (snapshot.focusRemainingSec > 0) void perform(() => sessionStore.pauseSession({ mode: 'arbitrary' }));
  }

  function finishFocus() {
    void perform(async () => {
      await sessionStore.sealStampEarly();
      await refreshPlanning();
    });
  }

  function interruptFocus() {
    const session = sessionStore.getSnapshot().activeSession;
    if (!session) return;
    rememberDialogTrigger();
    interruptionReason = '';
    confirmation = {
      title: 'INTERROMPER BLOCO',
      message: `Interromper "${session.mission}"? O tempo de foco será preservado no histórico.`,
      destructive: true,
      confirmText: 'Interromper Sessão',
      interruptionSessionId: session.id,
      action: async () => {
        const current = sessionStore.getSnapshot();
        if (current.activeSession?.id !== session.id || current.focusRemainingSec <= 0) return;
        await sessionStore.interruptSession(interruptionReason.trim() || 'Interrompido via Hub');
        await refreshPlanning();
      },
    };
  }

  function setDuration(minutes: number) {
    if (!selectedTarget && Number.isFinite(minutes)) freeDurationMin = Math.max(5, Math.min(180, Math.round(minutes)));
  }

  function toggleAudio() { isMuted = audioService.toggleMuted(); }
  function rememberDialogTrigger(preferred: HTMLElement | null = null) {
    dialogTrigger = preferred ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    dialogFallback = dialogTrigger?.closest('[role="dialog"]')?.querySelector<HTMLElement>('[data-new-category]') ?? null;
  }
  function openDialog(action: () => void) { rememberDialogTrigger(); action(); }
  function selectGoal(id: string) { goalStore.selectGoal($goalStore.selectedGoalId === id ? null : id); }
  function unlinkGoal() { goalStore.selectGoal(null); freeDurationMin = 45; }
  function toggleMilestone(id: string) {
    const next = new Set(expandedMilestoneIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    expandedMilestoneIds = next;
  }

  function navigate(route: string) {
    if (route === 'ciclos') {
      activeTab = 'METAS';
      goalStore.setFilter('CYCLE');
      isDrawerOpen = true;
    } else {
      panel = route === 'ajustes' ? 'setup' : route === 'historico' ? 'history' : 'stats';
    }
  }

  function deactivateCategory(category: Category) {
    rememberDialogTrigger();
    if (category.isDefault) {
      confirmation = { title: 'CATEGORIA PADRÃO', message: `A categoria "${category.name}" é fundamental e não pode ser desativada. Você pode editar seu nome e ícone.` };
      return;
    }
    const linkedGoals = $goalStore.goalsWithProgress.filter(({ goal }) => goal.categoryId === category.id && goal.isActive !== false);
    if (linkedGoals.length) {
      confirmation = { title: 'BLOQUEIO DE CATEGORIA', message: `Desative primeiro as metas vinculadas a "${category.name}":\n${linkedGoals.map(({ goal }) => `• ${goal.title}`).join('\n')}` };
      return;
    }
    confirmation = { title: 'DESATIVAR CATEGORIA', message: `Desativar "${category.name}"? O histórico será preservado.`, destructive: true, confirmText: 'Desativar Categoria', action: () => categoryStore.deactivateCategory(category.id) };
  }

  function openMenu(event: MouseEvent, actions: MenuAction[]) {
    event.preventDefault();
    event.stopPropagation();
    menuTrigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    contextMenu = {
      x: Math.max(8, Math.min(window.innerWidth - 240, event.clientX)),
      y: Math.max(8, Math.min(window.innerHeight - 280, event.clientY)),
      actions,
    };
    void tick().then(() => menuElement?.querySelector<HTMLButtonElement>('button')?.focus());
  }

  function goalContextMenu(event: MouseEvent, goal: Goal) {
    const item = $goalStore.goalsWithProgress.find(item => item.goal.id === goal.id)
      ?? $milestoneStore.milestonesWithProgress.flatMap(milestone => milestone.linkedGoals).find(item => item.goal.id === goal.id);
    const completed = item ? item.progress.isCompleted : goal.status === 'COMPLETED';
    openMenu(event, [
      { label: $goalStore.selectedGoalId === goal.id ? 'DESVINCULAR ALVO' : 'SELECIONAR COMO ALVO', run: () => selectGoal(goal.id) },
      { label: completed ? 'REABRIR META' : 'CONCLUIR META', run: () => goalStore.updateGoalStatus(goal.id, completed ? 'ACTIVE' : 'COMPLETED') },
      { label: 'EDITAR META', run: () => { goalDialog = { goal, milestoneId: null }; } },
      { label: 'DESATIVAR META', destructive: true, run: () => { confirmation = { title: 'DESATIVAR META', message: `Desativar "${goal.title}"? Todo o histórico de foco será preservado.`, destructive: true, confirmText: 'Desativar Meta', action: () => goalStore.deactivateGoal(goal.id) }; } },
    ]);
  }

  function milestoneContextMenu(event: MouseEvent, milestone: Milestone) {
    const statusActions: { status: MilestoneStatus; label: string }[] = [
      { status: 'ACTIVE', label: 'REABRIR MARCO' }, { status: 'COMPLETED', label: 'CONCLUIR MARCO' }, { status: 'ARCHIVED', label: 'ARQUIVAR MARCO' }, { status: 'ABANDONED', label: 'ABANDONAR MARCO' },
    ];
    openMenu(event, [
      { label: 'VINCULAR META', run: () => { goalDialog = { goal: null, milestoneId: milestone.id }; } },
      { label: 'EDITAR MARCO', run: () => { milestoneDialog = { milestone }; } },
      ...statusActions.filter(({ status }) => status !== milestone.status).map(({ status, label }) => ({ label, run: () => milestoneStore.updateStatus(milestone.id, status) })),
      { label: 'DESATIVAR MARCO', destructive: true, run: () => { confirmation = { title: 'DESATIVAR MARCO', message: `Desativar "${milestone.title}"? As metas vinculadas serão preservadas.`, destructive: true, confirmText: 'Desativar Marco', action: () => milestoneStore.deactivateMilestone(milestone.id) }; } },
    ]);
  }

  function closeContextMenu(restoreFocus = false) { contextMenu = null; if (restoreFocus) menuTrigger?.focus(); }
  function runMenuAction(action: MenuAction) { rememberDialogTrigger(menuTrigger); closeContextMenu(); void perform(action.run); }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') { if (contextMenu) { event.preventDefault(); closeContextMenu(true); } return; }
    if (event.key !== ' ' || event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || busy || hasOpenDialog || contextMenu || sessionStore.getSnapshot().activeSession) return;
    const interactive = 'input, textarea, select, button, a, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="menu"], [role="dialog"], [role="textbox"], [role="combobox"]';
    if (event.composedPath().some(node => node instanceof Element && !!node.closest(interactive))) return;
    event.preventDefault();
    void startFocus();
  }
  onMount(() => { const query = window.matchMedia?.('(min-width: 768px)'); const update = () => { desktopSnap = query?.matches ?? false; }; update(); query?.addEventListener('change', update); return () => query?.removeEventListener('change', update); });
</script>

<svelte:window onkeydown={handleKeydown} onclick={() => closeContextMenu()} />

<main inert={!!timedPause} class="hub-screen relative mx-auto flex h-dvh max-h-dvh min-h-0 w-full max-w-screen-2xl flex-col overflow-hidden bg-surface-bright p-5 text-ink-black md:p-8">
  <div class="shrink-0">
  <TopBar
    availableTimeFormatted={`${$dailyStatsStore.stats.formattedRemainingEnergy} RESTANTES`}
    selectedDurationMin={activeSession ? activeSession.plannedDurationSec / 60 : durationMin}
    durationLocked={!!selectedTarget || !!activeSession || busy}
    {statusLabel}
    {isMuted}
    onSelectDuration={setDuration}
    onToggleAudio={toggleAudio}
  />

  {#if errorMessage}
    <div role="alert" class="relative z-30 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-marrow bg-error-container p-3 text-on-error-container stamp-border font-body-sm text-body-sm">
      <span>{errorMessage}</span>
      {#if !initialized}
        <button type="button" disabled={busy} class="btn-press rounded-md px-3 py-2 stamp-border font-label-md text-label-md" onclick={initialize}>TENTAR NOVAMENTE</button>
      {/if}
    </div>
  {/if}
  {#if loading}<p role="status" class="mt-3 font-label-md text-label-md">CARREGANDO PLANEJAMENTO…</p>{/if}
  </div>

  <SplitPlaneLayout {isDrawerOpen}>
    {#snippet drawer()}
      <div id="hub-planning-drawer" class="h-full min-h-0 w-full">
        <PlanningDrawer snapEnabled={isDrawerOpen && desktopSnap}
          {activeTab}
          goals={$goalStore.goalsWithProgress}
          milestones={$milestoneStore.milestonesWithProgress}
          categories={$categoryStore.categories}
          selectedGoalId={$goalStore.selectedGoalId}
          goalFilter={$goalStore.activeFilter}
          milestoneFilter={$milestoneStore.activeFilter}
          {expandedMilestoneIds}
          {cycleAllocatedSec}
          availableEnergySec={$dailyStatsStore.stats.remainingEnergySec}
          onSelectTab={tab => activeTab = tab}
          onSelectFilter={goalStore.setFilter}
          onSelectMilestoneFilter={milestoneStore.setFilter}
          onNewGoal={() => openDialog(() => goalDialog = { goal: null, milestoneId: null })}
          onNewMilestone={() => openDialog(() => milestoneDialog = { milestone: null })}
          onSelectGoal={selectGoal}
          onContextMenuGoal={goalContextMenu}
          onContextMenuMilestone={milestoneContextMenu}
          onToggleExpandMilestone={toggleMilestone}
          onNewGoalForMilestone={id => openDialog(() => goalDialog = { goal: null, milestoneId: id })}
        />
      </div>
    {/snippet}
    <KineticClockCluster
      bind:buttonElement={clockButton}
      formattedTime={formatDurationMinutesSeconds(activeSession ? $sessionStore.focusRemainingSec : durationMin * 60)}
      modeLabel={activeSession ? statusLabel : selectedTarget ? 'TEMPO RESTANTE FIXO' : 'BLOCO PADRÃO'}
      state={clockState}
      disabled={!initialized}
      busy={busy || ending}
      onActivate={activateClock}
      sessionId={activeSession?.id}
    />
    <BrandMonument {isDrawerOpen} drawerId="hub-planning-drawer" goalsCount={activeGoals.length} onToggleDrawer={() => isDrawerOpen = !isDrawerOpen} />
    <FocusSummary
      target={selectedTarget}
      milestone={linkedMilestone}
      categoryName={displayCategoryName}
      {activeSession}
      isPaused={$sessionStore.isPaused}
      pauseElapsedSec={$sessionStore.pauseElapsedSec}
      pauseRemainingSec={$sessionStore.pauseRemainingSec}
      pauseMode={$sessionStore.pauseMode}
      busy={busy || ending}
      onUnlink={unlinkGoal}
      onFinish={finishFocus}
      onInterrupt={interruptFocus}
    />
    <button type="button" class="hub-config-button btn-press rounded-md px-3 py-2 text-on-surface-variant font-label-md text-label-md hover:bg-surface-container" onclick={() => panel = 'setup'}>CONFIGURAR BLOCO</button>
  </SplitPlaneLayout>

  <BottomBar
    shieldEnabled={activeSession?.shieldEnabled ?? shieldEnabled}
    actionLabel={activeSession ? (canOpenTimedPause ? 'PAUSA TEMPORIZADA' : null) : startLabel}
    actionIcon={activeSession ? 'timer' : 'arrow_forward'}
    disabled={busy || !initialized}
    showStartShortcut={!activeSession}
    onAction={activeSession ? openTimedPause : startFocus}
    onOpenStats={() => panel = 'stats'}
    onNavigate={navigate}
  />
</main>

{#if timedPause}
  <HubPanel title="PAUSA TEMPORIZADA" restoreFocus={timedPause.restoreFocus} onClose={() => timedPause = null}>
    <div class="flex flex-wrap gap-2">
      {#each timedPausePresets as preset (preset.minutes)}
        <button type="button" class="btn-press motion-reduce:active:transform-none rounded-md px-3 py-2 font-label-md text-label-md stamp-border hover:bg-surface-container" onclick={() => startTimedPause(preset.minutes)}>{preset.label}</button>
      {/each}
    </div>
  </HubPanel>
{/if}

{#if panel}
  <HubPanel title={panel === 'setup' ? 'AJUSTES DO BLOCO' : panel === 'history' ? 'HISTÓRICO DE HOJE' : 'ESTATÍSTICAS DO DIA'} suspended={hasModal} onClose={() => panel = null}>
    {#if panel === 'setup'}
      <FocusSetup
        categories={$categoryStore.categories}
        selectedCategoryId={sessionCategoryId}
        {durationMin}
        durationLocked={!!selectedTarget}
        {mission}
        {shieldEnabled}
        {isMuted}
        runningColor={$taskbarWidgetPreferencesStore.runningColor}
        idleColor={$taskbarWidgetPreferencesStore.idleColor}
        onSelectCategory={id => { if (!selectedTarget) categoryStore.selectCategory(id); }}
        onDurationChange={setDuration}
        onMissionChange={value => mission = value}
        onShieldChange={value => shieldEnabled = value}
        onNewCategory={() => openDialog(() => categoryDialog = { category: null })}
        onEditCategory={category => openDialog(() => categoryDialog = { category })}
        onDeactivateCategory={deactivateCategory}
        onToggleAudio={toggleAudio}
        onTestAudio={() => audioService.playHonk()}
        onRunningColorChange={color => taskbarWidgetPreferencesStore.setRunningColor(color)}
        onIdleColorChange={color => taskbarWidgetPreferencesStore.setIdleColor(color)}
        onResetRunningColor={() => taskbarWidgetPreferencesStore.resetRunningColor()}
        onResetIdleColor={() => taskbarWidgetPreferencesStore.resetIdleColor()}
      />
    {:else}
      <DailyOverview
        stats={$dailyStatsStore.stats}
        sessions={$dailyStatsStore.todaySessions}
        showHistory={panel === 'history'}
        hasActiveSession={!!activeSession}
        {busy}
        onResume={resumeInterrupted}
      />
    {/if}
  </HubPanel>
{/if}

{#if contextMenu}
  <div bind:this={menuElement} role="menu" aria-label="Ações do planejamento" tabindex="-1" class="fixed z-50 flex max-h-[80vh] w-56 flex-col gap-1 overflow-y-auto rounded-marrow bg-surface-bright p-2 stamp-border shadow-brutal-lg" style:left={`${contextMenu.x}px`} style:top={`${contextMenu.y}px`}>
    {#each contextMenu.actions as action}
      <button type="button" role="menuitem" class="rounded-md px-3 py-2 text-left font-label-md text-label-md hover:bg-surface-container {action.destructive ? 'text-terracotta' : 'text-ink-black'}" onclick={() => runMenuAction(action)}>{action.label}</button>
    {/each}
  </div>
{/if}

<div use:modalFocus={{ isOpen: !!goalDialog, label: goalDialog?.goal ? 'EDITAR META' : 'NOVA META', initialFocus: '#goal-title-input', restoreFocusTo: dialogTrigger, fallbackFocusTo: dialogFallback, onClose: () => goalDialog = null }}>
  <NewGoalModal isOpen={!!goalDialog} goalToEdit={goalDialog?.goal ?? null} initialMilestoneId={goalDialog?.milestoneId ?? null} onClose={() => goalDialog = null} />
</div>
<div use:modalFocus={{ isOpen: !!milestoneDialog, label: milestoneDialog?.milestone ? 'EDITAR MARCO' : 'NOVO MARCO', initialFocus: '#ms-title-input', restoreFocusTo: dialogTrigger, fallbackFocusTo: dialogFallback, onClose: () => milestoneDialog = null }}>
  <NewMilestoneModal isOpen={!!milestoneDialog} milestoneToEdit={milestoneDialog?.milestone ?? null} onClose={() => milestoneDialog = null} />
</div>
<div use:modalFocus={{ isOpen: !!categoryDialog, label: categoryDialog?.category ? 'EDITAR CATEGORIA' : 'NOVA CATEGORIA', initialFocus: '#cat-name-input', restoreFocusTo: dialogTrigger, fallbackFocusTo: dialogFallback, onClose: () => categoryDialog = null }}>
  <NewCategoryModal isOpen={!!categoryDialog} categoryToEdit={categoryDialog?.category ?? null} onClose={() => categoryDialog = null} />
</div>
<div use:modalFocus={{ isOpen: !!confirmation, label: confirmation?.title ?? '', initialFocus: confirmation?.interruptionSessionId ? '#interrupt-reason-input' : undefined, restoreFocusTo: dialogTrigger, fallbackFocusTo: dialogFallback, onClose: () => confirmation = null }}>
  <ConfirmModal
    isOpen={!!confirmation}
    title={confirmation?.title ?? ''}
    message={confirmation?.message ?? ''}
    confirmText={confirmation?.confirmText ?? 'Confirmar'}
    isAlertOnly={!confirmation?.action}
    isDestructive={confirmation?.destructive ?? false}
    onConfirm={() => perform(confirmation?.action ?? (() => {}))}
    onClose={() => confirmation = null}
  >
    {#if confirmation?.interruptionSessionId}
      <label for="interrupt-reason-input" class="mt-4 block font-label-md text-label-md">Motivo da Interrupção (Opcional)</label>
      <input id="interrupt-reason-input" type="text" bind:value={interruptionReason} class="mt-1 w-full rounded-md bg-surface-container-low p-2 font-body-sm text-body-sm stamp-border focus-visible:outline-forest-dark" />
    {/if}
  </ConfirmModal>
</div>

<style>
  .hub-config-button { margin-top: 0.75rem; }

  @media (min-width: 768px) and (max-height: 850px) {
    .hub-screen { padding: 1rem; }
    .hub-config-button { margin-top: 0.5rem; }
  }

  @media (min-width: 768px) and (max-height: 760px) {
    .hub-screen { padding: 0.75rem 1rem; }
    .hub-config-button { margin-top: 0.35rem; padding-block: 0.375rem; }
  }
</style>
