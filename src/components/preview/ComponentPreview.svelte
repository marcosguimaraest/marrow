<script lang="ts">
  import TopBar from '../hub/TopBar.svelte';
  import BottomBar from '../hub/BottomBar.svelte';
  import KineticClockCluster from '../hub/KineticClockCluster.svelte';
  import BrandMonument from '../hub/BrandMonument.svelte';
  import GoalCard from '../hub/GoalCard.svelte';
  import MilestoneCard from '../hub/MilestoneCard.svelte';
  import PlanningDrawer from '../hub/PlanningDrawer.svelte';
  import SplitPlaneLayout from '../hub/SplitPlaneLayout.svelte';
  import FocusSetup from '../hub/FocusSetup.svelte';
  import FocusSummary from '../hub/FocusSummary.svelte';
  import DailyOverview from '../hub/DailyOverview.svelte';
  import HubPanel from '../hub/HubPanel.svelte';
  import { categoryFixtures, goalFixture, milestoneFixture } from '../hub/hub.fixtures';
  import type { GoalFilter, MilestoneFilter, PlanningTab } from '../hub/types';
  import { formatDurationHuman, type GoalColorTheme } from '../../domain/goal';
  import { DEFAULT_IDLE_COLOR, DEFAULT_RUNNING_COLOR } from '../../domain/taskbar-widget-preferences';
  import { calculateDailyStats, formatDurationMinutesSeconds } from '../../domain/daily-stats';
  import type { Session } from '../../domain/session';

  const themes: GoalColorTheme[] = ['FOREST', 'AMBER', 'TERRACOTTA', 'INK'];
  const hubHref = `${window.location.pathname}${window.location.search}#`;
  let percentage = $state(0);
  let theme = $state<GoalColorTheme>('FOREST');
  let isMuted = $state(false);
  let isDrawerOpen = $state(false);
  let durationMin = $state(45);
  let activeTab = $state<PlanningTab>('METAS');
  let goalFilter = $state<GoalFilter>('ALL');
  let milestoneFilter = $state<MilestoneFilter>('ACTIVE');
  let expandedMilestoneIds = $state(new Set<string>());
  let selectedGoalId = $state<string | null>(null);
  let selectedCategoryId = $state(categoryFixtures[0].id);
  let mission = $state('Construir um bloco de atenção');
  let shieldEnabled = $state(true);
  let runningColor = $state<string>(DEFAULT_RUNNING_COLOR);
  let idleColor = $state<string>(DEFAULT_IDLE_COLOR);
  let activeSession = $state<Session | null>(null);
  let pauseMinutes = $state<number | undefined>(5);
  let sessionSequence = 0;
  let panelOpen = $state(false);
  let lastAction = $state('Pronto para experimentar os componentes.');

  const historySession: Session = {
    id: 'preview-history', mission: 'Revisar a documentação', territory: 'TRABALHO_PROFUNDO',
    categoryId: categoryFixtures[0].id, plannedDurationSec: 2700, actualFocusSec: 900,
    pauseDurationSec: 0, shieldEnabled: true, status: 'INTERRUPTED',
    date: '2026-11-12', startedAt: '2026-11-12T12:00:00Z',
  };
  const sessions: Session[] = [
    { ...historySession, id: 'preview-completed', mission: 'Desenhar o próximo ciclo', status: 'COMPLETED', actualFocusSec: 2700 },
    historySession,
  ];
  const stats = calculateDailyStats(sessions, categoryFixtures);
  const goal = $derived(goalFixture(
    { id: 'preview-goal', colorTheme: theme, milestoneId: 'preview-milestone' },
    {
      percentage, accumulatedSec: percentage * 36, isCompleted: percentage === 100,
      statusText: percentage === 100 ? 'CONCLUÍDA' : percentage > 0 ? 'EM ANDAMENTO' : 'NÃO INICIADA',
      formattedAccumulated: formatDurationHuman(percentage * 36),
      formattedProgress: percentage === 100 ? formatDurationHuman(percentage * 36) : `${formatDurationHuman(percentage * 36)} / 1h`,
    },
  ));
  const goals = $derived([
    goal,
    goalFixture({ id: 'preview-fixed', title: 'Ler 25 minutos', type: 'FIXED_DAILY', targetDurationSec: 1500, colorTheme: theme }),
    goalFixture({ id: 'preview-daily', title: 'Planejar o dia', type: 'DAILY', targetDurationSec: 1800, colorTheme: theme }),
  ]);
  const milestone = $derived(milestoneFixture({ id: 'preview-milestone', colorTheme: theme, status: percentage === 100 ? 'COMPLETED' : 'ACTIVE' }, [goal]));
  const selectedTarget = $derived(goals.find(item => item.goal.id === selectedGoalId) ?? null);
  const categoryName = $derived(categoryFixtures.find(category => category.id === selectedCategoryId)?.name ?? 'GERAL');
  const isPaused = $derived(activeSession?.status === 'PAUSED');
  const clockState = $derived<'ready' | 'focusing' | 'paused'>(activeSession ? (isPaused ? 'paused' : 'focusing') : 'ready');

  function report(action: string) { lastAction = action; }
  function toggleAudio() { isMuted = !isMuted; report(isMuted ? 'Silenciar áudio simulado' : 'Ativar áudio simulado'); }
  function toggleDrawer() { isDrawerOpen = !isDrawerOpen; }
  function selectGoal(id: string) { selectedGoalId = selectedGoalId === id ? null : id; report(`Selecionar meta simulada: ${id}`); }
  function toggleMilestone(id: string) {
    const next = new Set(expandedMilestoneIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    expandedMilestoneIds = next;
  }
  function startSession(source?: Session) {
    activeSession = {
      ...historySession, id: `preview-session-${++sessionSequence}`, actualFocusSec: 0, status: 'RUNNING',
      mission: mission.trim() || 'Foco de demonstração', plannedDurationSec: durationMin * 60,
      categoryId: selectedCategoryId, shieldEnabled, ...source,
    };
    report('Iniciar foco simulado');
  }
  function pauseSession(minutes?: number) {
    if (activeSession) activeSession = { ...activeSession, status: 'PAUSED' };
    pauseMinutes = minutes;
    report('Pausar foco simulado');
  }
  function resumeSession() {
    if (activeSession) activeSession = { ...activeSession, status: 'RUNNING' };
    report('Retomar foco simulado');
  }
  function activateClock() {
    if (!activeSession) startSession();
    else if (isPaused) resumeSession();
    else pauseSession();
  }
  function endSession(action: string) { activeSession = null; report(action); }

  const drawerProps = $derived({
    activeTab, goalFilter, milestoneFilter, goals, milestones: [milestone], categories: categoryFixtures,
    selectedGoalId, expandedMilestoneIds, cycleAllocatedSec: 3600, availableEnergySec: stats.remainingEnergySec,
    onSelectTab: (tab: PlanningTab) => { activeTab = tab; },
    onSelectFilter: (filter: GoalFilter) => { goalFilter = filter; },
    onSelectMilestoneFilter: (filter: MilestoneFilter) => { milestoneFilter = filter; },
    onNewGoal: () => report('Nova meta simulada'),
    onNewMilestone: () => report('Novo marco simulado'),
    onSelectGoal: selectGoal,
    onContextMenuGoal: (_event: MouseEvent, item: { title: string }) => report(`Menu da meta: ${item.title}`),
    onContextMenuMilestone: (_event: MouseEvent, item: { title: string }) => report(`Menu do marco: ${item.title}`),
    onToggleExpandMilestone: toggleMilestone,
    onNewGoalForMilestone: (id: string) => report(`Vincular meta simulada: ${id}`),
  });
</script>

<main data-preview-root class="mx-auto flex max-w-[1440px] flex-col gap-6 p-4 text-ink-black md:p-8">
  <header class="flex flex-wrap items-start justify-between gap-4">
    <div>
      <p class="font-label-sm text-label-sm text-terracotta">DESENVOLVIMENTO · DADOS SIMULADOS</p>
      <h1 class="mt-2 font-headline-lg text-headline-lg">PRÉVIA DE COMPONENTES</h1>
      <p class="mt-2 font-body-sm text-body-sm text-on-surface-variant">Experimente os estados dos componentes. Ctrl+Shift+P alterna entre esta página e o Hub.</p>
    </div>
    <a href={hubHref} class="rounded-md bg-surface-bright px-4 py-2 underline stamp-border font-label-md text-label-md">Voltar ao Hub</a>
  </header>

  <section aria-label="Controles da prévia" class="sample">
    <div class="flex flex-wrap gap-3 font-label-md text-label-md">
      <button data-control="progress" type="button" onclick={() => { percentage = percentage === 0 ? 60 : percentage === 60 ? 100 : 0; }}>Progresso: {percentage}%</button>
      <button data-control="theme" type="button" onclick={() => { theme = themes[(themes.indexOf(theme) + 1) % themes.length]; }}>Tema: {theme}</button>
      <button data-control="audio" type="button" aria-pressed={isMuted} onclick={toggleAudio}>Som: {isMuted ? 'SILENCIADO' : 'ATIVO'}</button>
      <button data-control="drawer" type="button" aria-pressed={isDrawerOpen} onclick={toggleDrawer}>Painel: {isDrawerOpen ? 'ABERTO' : 'FECHADO'}</button>
      <button data-control="session" type="button" onclick={() => { if (!activeSession) startSession(); else if (!isPaused) pauseSession(5); else endSession('Encerrar sessão simulada'); }}>Sessão: {activeSession ? isPaused ? 'PAUSADA' : 'ATIVA' : 'LIVRE'}</button>
    </div>
    <output aria-label="Última ação" aria-live="polite" class="mt-4 block break-words font-body-sm text-body-sm text-on-surface-variant">{lastAction}</output>
  </section>

  <section data-component="TopBar" aria-label="TopBar" class="sample">
    <h2>TopBar</h2>
    <TopBar availableTimeFormatted={`${stats.formattedRemainingEnergy} RESTANTES`} selectedDurationMin={durationMin} {isMuted} statusLabel={activeSession ? isPaused ? 'EM PAUSA' : 'EM FOCO' : 'PRONTO'} onSelectDuration={minutes => { durationMin = minutes; report(`Duração simulada: ${minutes} minutos`); }} onToggleAudio={toggleAudio} />
  </section>

  <div class="grid min-w-0 gap-6 lg:grid-cols-2">
    <section data-component="KineticClockCluster" aria-label="KineticClockCluster" class="sample">
      <h2>KineticClockCluster</h2>
      <div class="flex justify-center"><KineticClockCluster formattedTime={formatDurationMinutesSeconds(durationMin * 60)} modeLabel={isPaused ? 'EM PAUSA' : activeSession ? 'FOCO ATIVO' : 'BLOCO PADRÃO'} state={clockState} sessionId={activeSession?.id} onActivate={activateClock} /></div>
    </section>
    <section data-component="BrandMonument" aria-label="BrandMonument" class="sample">
      <h2>BrandMonument</h2>
      <div class="flex min-h-64 items-center justify-center"><BrandMonument {isDrawerOpen} goalsCount={goals.length} onToggleDrawer={toggleDrawer} /></div>
    </section>
    <section data-component="GoalCard" aria-label="GoalCard" class="sample">
      <h2>GoalCard</h2>
      <GoalCard item={goal} categoryName={categoryFixtures[0].name} milestoneTitle={milestone.milestone.title} isSelected={selectedGoalId === goal.goal.id} onSelect={selectGoal} onContextMenu={drawerProps.onContextMenuGoal} />
    </section>
    <section data-component="MilestoneCard" aria-label="MilestoneCard" class="sample">
      <h2>MilestoneCard</h2>
      <MilestoneCard item={milestone} categoryName={categoryFixtures[0].name} categories={categoryFixtures} {selectedGoalId} isExpanded={expandedMilestoneIds.has(milestone.milestone.id)} onToggleExpand={toggleMilestone} onSelectGoal={selectGoal} onContextMenu={drawerProps.onContextMenuMilestone} onContextMenuGoal={drawerProps.onContextMenuGoal} onNewGoal={drawerProps.onNewGoalForMilestone} />
    </section>
    <section data-component="PlanningDrawer" aria-label="PlanningDrawer" class="sample">
      <h2>PlanningDrawer</h2>
      <div class="h-[36rem]"><PlanningDrawer {...drawerProps} /></div>
    </section>
    <section data-component="FocusSetup" aria-label="FocusSetup" class="sample">
      <h2>FocusSetup</h2>
      <FocusSetup categories={categoryFixtures} {selectedCategoryId} {durationMin} {mission} {shieldEnabled} {isMuted} {runningColor} {idleColor} onMissionChange={value => { mission = value; }} onDurationChange={value => { if (Number.isFinite(value)) durationMin = Math.max(5, Math.min(180, Math.round(value))); }} onShieldChange={value => { shieldEnabled = value; }} onSelectCategory={id => { selectedCategoryId = id; report(`Categoria simulada: ${id}`); }} onNewCategory={() => report('Nova categoria simulada')} onEditCategory={category => report(`Editar categoria simulada: ${category.name}`)} onDeactivateCategory={category => report(`Desativar categoria simulada: ${category.name}`)} onToggleAudio={toggleAudio} onTestAudio={() => report('Testar áudio simulado')} onRunningColorChange={color => { runningColor = color; report(`Cor de foco simulada: ${color}`); }} onIdleColorChange={color => { idleColor = color; report(`Cor pronto simulada: ${color}`); }} onResetRunningColor={() => { runningColor = DEFAULT_RUNNING_COLOR; report('Restaurar cor de foco simulada'); }} onResetIdleColor={() => { idleColor = DEFAULT_IDLE_COLOR; report('Restaurar cor pronto simulada'); }} />
    </section>
    <section data-component="FocusSummary" aria-label="FocusSummary" class="sample">
      <h2>FocusSummary</h2>
      <FocusSummary target={selectedTarget} milestone={selectedTarget?.goal.milestoneId ? milestone : null} {categoryName} {activeSession} {isPaused} pauseMode={pauseMinutes === undefined ? 'arbitrary' : 'defined'} pauseRemainingSec={(pauseMinutes ?? 0) * 60} pauseElapsedSec={90} onUnlink={() => { selectedGoalId = null; report('Desvincular meta simulada'); }} onFinish={() => endSession('Concluir bloco simulado')} onInterrupt={() => endSession('Interromper bloco simulado')} />
    </section>
    <section data-component="DailyOverview" aria-label="DailyOverview" class="sample">
      <h2>DailyOverview</h2>
      <DailyOverview {stats} {sessions} showHistory hasActiveSession={!!activeSession} onResume={id => { const session = sessions.find(item => item.id === id); if (session) startSession({ ...session, status: 'RUNNING' }); report('Retomar histórico simulado'); }} />
    </section>
  </div>

  <section data-component="SplitPlaneLayout" aria-label="SplitPlaneLayout" class="sample">
    <h2>SplitPlaneLayout · composição</h2>
    <SplitPlaneLayout {isDrawerOpen}>
      {#snippet drawer()}<PlanningDrawer {...drawerProps} />{/snippet}
      <KineticClockCluster formattedTime={formatDurationMinutesSeconds(durationMin * 60)} />
      <BrandMonument {isDrawerOpen} goalsCount={goals.length} onToggleDrawer={toggleDrawer} />
    </SplitPlaneLayout>
  </section>

  <section data-component="BottomBar" aria-label="BottomBar" class="sample">
    <h2>BottomBar</h2>
    <BottomBar {shieldEnabled} onStartFocus={() => startSession()} onOpenStats={() => report('Abrir estatísticas simuladas')} onNavigate={route => report(`Navegação simulada: ${route}`)} />
  </section>

  <section data-component="HubPanel" aria-label="HubPanel" class="sample">
    <h2>HubPanel</h2>
    <button data-open-panel type="button" class="btn-press rounded-md bg-surface-bright px-4 py-3 stamp-border font-label-md text-label-md" onclick={() => { panelOpen = true; }}>ABRIR PAINEL DE DEMONSTRAÇÃO</button>
    {#if panelOpen}
      <HubPanel title="PAINEL DE DEMONSTRAÇÃO" onClose={() => { panelOpen = false; }}>
        <p class="font-body-md text-body-md">Este painel usa apenas estado local. Feche pelo botão ou pela tecla Escape.</p>
      </HubPanel>
    {/if}
  </section>
</main>

<style>
  .sample { min-width: 0; border: 1px solid var(--color-ink-black); border-radius: var(--radius-marrow); background: var(--color-surface-bright); padding: 1rem; }
  .sample > h2 { margin-bottom: 1.25rem; font-family: var(--font-headline-sm); font-weight: 700; }
  [data-control] { border: 1px solid var(--color-ink-black); border-radius: var(--radius-marrow); background: var(--color-surface-container-low); padding: 0.65rem 0.85rem; }
</style>
