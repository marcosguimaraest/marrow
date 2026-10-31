<script lang="ts">
  import { sessionStore, windowStore, dailyStatsStore, categoryStore, goalStore, milestoneStore } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';

  let customPauseMin: number = 10;
  let showInterruptModal: boolean = false;
  let interruptReason: string = '';

  $: session = $sessionStore.activeSession;
  $: focusRemaining = $sessionStore.focusRemainingSec;
  $: isPaused = $sessionStore.isPaused;
  $: pauseElapsed = $sessionStore.pauseElapsedSec;
  $: pauseRemaining = $sessionStore.pauseRemainingSec;
  $: pauseMode = $sessionStore.pauseMode;

  $: totalPlannedSec = session?.plannedDurationSec ?? 2700;
  $: actualFocusSec = session?.actualFocusSec ?? 0;
  $: focusPercentage = Math.min(100, Math.round((actualFocusSec / totalPlannedSec) * 100));

  // 12-segment gauge calculation
  $: filledBlocksCount = Math.floor((actualFocusSec / totalPlannedSec) * 12);

  $: activeCategory = $categoryStore.categories.find(c => c.id === session?.categoryId);
  $: activeGoal = $goalStore.goalsWithProgress.find(g => g.goal.id === session?.goalId);

  // Redireciona automaticamente ao Hub caso a sessão seja concluída ou não haja sessão ativa
  $: if (!session) {
    windowStore.toHub();
  }

  function handleDefinedPause(min: number = customPauseMin) {
    sessionStore.pauseSession({ mode: 'defined', durationMin: min });
  }

  function handleArbitraryPause() {
    sessionStore.pauseSession({ mode: 'arbitrary' });
  }

  function handleResume() {
    sessionStore.resumeSession();
  }

  async function handleSealStamp() {
    await sessionStore.sealStampEarly();
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
    windowStore.toHub();
  }

  function openInterruptDialog() {
    showInterruptModal = true;
  }

  async function confirmInterrupt() {
    await sessionStore.interruptSession(interruptReason || 'Interrompido pelo usuário');
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
    showInterruptModal = false;
    windowStore.toHub();
  }
</script>

<div class="w-full max-w-4xl mx-auto p-4 md:p-8 flex flex-col gap-6 select-none font-sans antialiased">
  <!-- Top Navigation Bar -->
  <header class="flex items-center justify-between pb-4 border-b-2 border-ink-black/15">
    <div class="flex items-center gap-3">
      <button
        type="button"
        onclick={() => windowStore.toHub()}
        class="btn-press text-xs font-bold text-forest-dark hover:text-ink-black flex items-center gap-1.5 bg-surface-container px-3 py-1.5 rounded-lg stamp-border brutal-shadow-sm cursor-pointer"
        title="Voltar ao Hub Inicial (a sessão permanece ativa em segundo plano)"
      >
        <span class="material-symbols-outlined text-[16px]">arrow_back</span>
        <span>HUB INICIAL</span>
      </button>

      <div class="flex items-center gap-2 bg-surface-container-high px-3 py-1.5 rounded-lg stamp-border text-xs font-bold text-forest-dark">
        <span class="w-2 h-2 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-forest-dark animate-pulse'}"></span>
        <span class="uppercase">{isPaused ? 'PAUSA TÉCNICA' : 'FOCO EM EXECUÇÃO'}</span>
      </div>
    </div>

    <!-- Switch to Widget Button -->
    <button
      type="button"
      onclick={() => windowStore.toWidget()}
      class="btn-press flex items-center gap-1.5 bg-surface-bright hover:bg-surface-container-high text-forest-dark font-bold text-xs px-3.5 py-1.5 rounded-lg stamp-border brutal-shadow-sm transition-all cursor-pointer"
    >
      <span class="material-symbols-outlined text-[16px]">picture_in_picture_alt</span>
      <span>MODO MINI WIDGET</span>
    </button>
  </header>

  <!-- Central Focus Station Bento Card -->
  <div class="relative bg-surface p-6 md:p-8 rounded-marrow stamp-border-thick brutal-shadow-forest flex flex-col">
    <!-- Washi tape corner clip -->
    <div class="absolute -top-3.5 left-8 px-4 py-1 washi-tape-terracotta -rotate-1 pointer-events-none rounded-sm flex items-center justify-center gap-1.5 z-10">
      <span class="w-2 h-2 rounded-full bg-forest-dark animate-pulse"></span>
      <span class="text-[10px] text-surface-bright font-extrabold uppercase tracking-widest">
        {isPaused ? 'PAUSA ATIVA' : 'HIPERFOCO ATIVO'}
      </span>
    </div>

    <!-- Header Meta & Territory -->
    <div class="pt-2 mb-4">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div class="flex items-center gap-2">
          {#if activeCategory}
            <div class="flex items-center gap-1.5 bg-forest-dark text-amber-gold px-2.5 py-1 rounded-md stamp-border">
              <span class="material-symbols-outlined text-[16px]">{activeCategory.icon}</span>
              <span class="text-xs font-extrabold uppercase tracking-wider text-surface-bright">
                {activeCategory.name}
              </span>
            </div>
          {/if}
        </div>

        {#if activeGoal}
          <div class="inline-flex items-center gap-1.5 bg-terracotta-container/30 text-terracotta-dark border border-terracotta px-2.5 py-0.5 rounded-full text-[11px] font-bold">
            <span class="material-symbols-outlined text-[14px]">flag</span>
            <span class="truncate max-w-[200px]">Meta: {activeGoal.goal.title}</span>
          </div>
        {/if}
      </div>

      <h1 class="text-2xl md:text-3xl font-extrabold text-forest-dark tracking-tight leading-snug">
        {session?.mission || 'Bloco de Foco Consciente'}
      </h1>
    </div>

    <!-- Monumental Timer Display & 12-block gauge -->
    <div class="bg-surface-container-low p-6 md:p-8 rounded-marrow stamp-border brutal-shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden mb-6">
      <span class="text-[11px] uppercase font-bold text-terracotta tracking-widest">
        {isPaused ? 'TEMPO EM PAUSA' : `TEMPO RESTANTE DO BLOCO (${Math.round(totalPlannedSec / 60)} MIN)`}
      </span>

      <div class="text-5xl md:text-7xl font-extrabold text-forest-dark tracking-tighter my-3 tabular-nums">
        {#if isPaused}
          {pauseMode === 'defined' ? formatDurationMinutesSeconds(pauseRemaining) : formatDurationMinutesSeconds(pauseElapsed)}
        {:else}
          {formatDurationMinutesSeconds(focusRemaining)}
        {/if}
      </div>

      <!-- Segmented 12-block analog gauge -->
      <div class="w-full max-w-lg mt-3 mb-2">
        <div class="grid grid-cols-12 gap-1.5">
          {#each Array(12) as _, i}
            {@const isFilled = i < filledBlocksCount}
            {@const isActive = i === filledBlocksCount}
            <div
              class="h-3.5 rounded-sm stamp-border transition-all {isFilled ? 'bg-forest-dark' : (isActive ? 'bg-amber-gold animate-pulse' : 'bg-surface-dim border-paper-border-variant')}"
            ></div>
          {/each}
        </div>
      </div>

      <div class="flex items-center justify-between w-full max-w-lg text-[11px] font-semibold text-paper-border uppercase mt-2">
        <span>Início: {session?.startedAt ? new Date(session.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
        <span class="text-forest-dark font-bold">{focusPercentage}% Concluído ({formatDurationMinutesSeconds(actualFocusSec)})</span>
        <span>Alvo: {Math.round(totalPlannedSec / 60)}m</span>
      </div>
    </div>

    <!-- Pause Modes Quick Select -->
    <div class="mb-6 p-4 bg-surface-container rounded-marrow stamp-border brutal-shadow-sm">
      <div class="flex items-center justify-between mb-3">
        <span class="text-xs font-bold uppercase text-forest-dark tracking-wider flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[16px] text-terracotta">coffee</span>
          Modos de Pausa Técnica
        </span>
        {#if isPaused}
          <span class="text-[10px] font-bold uppercase bg-amber-gold text-forest-dark px-2 py-0.5 rounded stamp-border animate-pulse">
            EM PAUSA
          </span>
        {/if}
      </div>

      {#if isPaused}
        <div class="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onclick={handleResume}
            class="btn-press flex-1 py-3 bg-forest-dark hover:bg-forest-container text-surface-bright rounded-lg stamp-border-thick brutal-shadow text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <span class="material-symbols-outlined text-[18px] text-amber-gold">play_arrow</span>
            RETOMAR CONCENTRAÇÃO AGORA
          </button>
          <button
            type="button"
            onclick={handleSealStamp}
            class="btn-press py-3 px-4 bg-surface-bright hover:bg-surface-container-high text-forest-dark rounded-lg stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
            title="Concluir o bloco e voltar ao Hub Inicial"
          >
            <span class="material-symbols-outlined text-[18px] text-terracotta">check_circle</span>
            CONCLUIR BLOCO & VOLTAR AO HUB
          </button>
        </div>
      {:else}
        <div class="grid grid-cols-4 gap-2">
          <button
            type="button"
            onclick={() => handleDefinedPause(5)}
            class="btn-press py-2 px-2 bg-surface-bright hover:bg-surface-container-high rounded-lg stamp-border text-xs font-bold text-forest-dark text-center cursor-pointer"
          >
            +5m Café
          </button>
          <button
            type="button"
            onclick={() => handleDefinedPause(10)}
            class="btn-press py-2 px-2 bg-surface-bright hover:bg-surface-container-high rounded-lg stamp-border text-xs font-bold text-forest-dark text-center cursor-pointer"
          >
            +10m Respirar
          </button>
          <button
            type="button"
            onclick={() => handleDefinedPause(15)}
            class="btn-press py-2 px-2 bg-surface-bright hover:bg-surface-container-high rounded-lg stamp-border text-xs font-bold text-forest-dark text-center cursor-pointer"
          >
            +15m Alongar
          </button>
          <button
            type="button"
            onclick={handleArbitraryPause}
            class="btn-press py-2 px-2 bg-surface-bright hover:bg-surface-container-high rounded-lg stamp-border text-xs font-bold text-forest-dark text-center cursor-pointer"
          >
            Pausa Livre
          </button>
        </div>
      {/if}
    </div>

    <!-- Action Buttons Row -->
    <div class="space-y-3">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {#if !isPaused}
          <button
            type="button"
            onclick={() => handleDefinedPause(10)}
            class="btn-press py-3.5 px-4 bg-surface-container-high hover:bg-surface-container-highest text-forest-dark rounded-marrow stamp-border brutal-shadow font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span class="material-symbols-outlined text-[18px]">pause_circle</span>
            PAUSAR SESSÃO
          </button>
        {:else}
          <button
            type="button"
            onclick={handleResume}
            class="btn-press py-3.5 px-4 bg-surface-container-high hover:bg-surface-container-highest text-forest-dark rounded-marrow stamp-border brutal-shadow font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span class="material-symbols-outlined text-[18px]">play_circle</span>
            RETOMAR FOCO
          </button>
        {/if}

        <button
          type="button"
          onclick={handleSealStamp}
          class="btn-press py-3.5 px-4 bg-forest-dark hover:bg-forest-container text-surface-bright rounded-marrow stamp-border-thick brutal-shadow-forest font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <span class="material-symbols-outlined text-[18px] text-amber-gold">check_circle</span>
          CONCLUIR BLOCO [HONK!]
        </button>
      </div>

      <div class="text-center pt-2">
        <button
          type="button"
          onclick={openInterruptDialog}
          class="text-xs font-semibold text-paper-border hover:text-terracotta uppercase tracking-wider underline transition-all cursor-pointer"
        >
          Interromper / Abortar Sessão
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Abort / Interrupt Modal -->
{#if showInterruptModal}
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-black/60 backdrop-blur-xs select-none">
    <div class="relative w-full max-w-md bg-surface-bright rounded-marrow stamp-border-thick brutal-shadow-lg p-6 flex flex-col gap-4 text-on-surface">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-lg bg-terracotta text-surface-bright flex items-center justify-center font-bold stamp-border">
          <span class="material-symbols-outlined text-[24px]">warning</span>
        </div>
        <div>
          <h3 class="text-lg font-bold text-forest-dark">Interromper Bloco?</h3>
          <p class="text-xs text-on-surface-variant">O tempo focado até agora será registrado no seu histórico.</p>
        </div>
      </div>

      <div>
        <label for="interrupt-reason-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
          Motivo da Interrupção (Opcional)
        </label>
        <input
          id="interrupt-reason-input"
          type="text"
          bind:value={interruptReason}
          placeholder="Ex.: Reunião urgente, chamada de trabalho..."
          class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium"
        />
      </div>

      <div class="pt-3 border-t-2 border-ink-black/15 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onclick={() => showInterruptModal = false}
          class="btn-press px-4 py-2 rounded-lg stamp-border text-xs font-bold uppercase text-on-surface-variant hover:bg-surface-container"
        >
          Voltar ao Foco
        </button>
        <button
          type="button"
          onclick={confirmInterrupt}
          class="btn-press px-5 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          Confirmar Interrupção
        </button>
      </div>
    </div>
  </div>
{/if}
