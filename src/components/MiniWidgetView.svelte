<script lang="ts">
  import {
    sessionStore,
    widgetSessionStore,
    windowStore,
    dailyStatsStore,
    categoryStore,
    goalStore,
    milestoneStore,
  } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';

  $: session = $widgetSessionStore.activeSession ?? $sessionStore.activeSession;
  $: focusRemaining = $widgetSessionStore.focusRemainingSec || $sessionStore.focusRemainingSec;
  $: isPaused = $widgetSessionStore.isPaused ?? $sessionStore.isPaused;
  $: pauseElapsed = $widgetSessionStore.pauseElapsedSec || $sessionStore.pauseElapsedSec;
  $: pauseRemaining = $widgetSessionStore.pauseRemainingSec || $sessionStore.pauseRemainingSec;
  $: pauseMode = $widgetSessionStore.pauseMode ?? $sessionStore.pauseMode;

  $: totalPlannedSec = session?.plannedDurationSec ?? 2700;
  $: actualFocusSec = session?.actualFocusSec ?? 0;
  $: focusPercentage = Math.min(100, Math.round((actualFocusSec / totalPlannedSec) * 100));

  // 12-segment gauge
  $: filledBlocksCount = Math.floor((actualFocusSec / totalPlannedSec) * 12);

  $: activeCategory = $categoryStore.categories.find((c) => c.id === session?.categoryId);

  // Redireciona automaticamente ao Hub caso a sessão seja concluída ou não haja sessão ativa
  $: if (!session) {
    windowStore.toHub(false);
  }

  function handleDefinedPause(min: number) {
    widgetSessionStore.pauseSession({ mode: 'defined', durationMin: min });
    sessionStore.pauseSession({ mode: 'defined', durationMin: min });
  }

  function handleArbitraryPause() {
    widgetSessionStore.pauseSession({ mode: 'arbitrary' });
    sessionStore.pauseSession({ mode: 'arbitrary' });
  }

  function handleResume() {
    widgetSessionStore.resumeSession();
    sessionStore.resumeSession();
  }

  async function handleSeal() {
    await widgetSessionStore.sealStampEarly();
    await sessionStore.sealStampEarly();
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
    await windowStore.toHub(false);
  }

  async function handleStop() {
    await widgetSessionStore.interruptSession('Interrompido via mini widget');
    await sessionStore.interruptSession('Interrompido via mini widget');
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
    await windowStore.toHub(false);
  }

  async function handleExpand() {
    if (session) {
      await windowStore.toActiveSession();
    } else {
      await windowStore.toHub(false);
    }
  }

  async function handleClose() {
    await windowStore.hideWidget();
  }
</script>

<!-- Marrow Dedicated Secondary Window (Analog Brutalism Picture-in-Picture Card) -->
<div class="w-full h-full p-1 select-none font-sans antialiased bg-transparent flex flex-col">
  <div class="w-full h-full overflow-hidden rounded-[18px] bg-surface-bright border-2 border-ink-black flex flex-col justify-between shadow-xl">
    <!-- Seamless Card Header / Drag Region -->
    <div
      data-tauri-drag-region
      class="px-3 pt-2.5 pb-1 flex items-center justify-between cursor-move shrink-0"
    >
      <!-- Expand / Return to Main Window Button -->
      <button
        type="button"
        onclick={handleExpand}
        class="w-7 h-7 rounded-md hover:bg-surface-container flex items-center justify-center text-forest-dark transition-colors cursor-pointer"
        title="Voltar para a janela principal"
      >
        <span class="material-symbols-outlined text-[18px]">open_in_full</span>
      </button>

      <!-- Centered Contextual Title -->
      <div data-tauri-drag-region class="flex items-center gap-1.5 cursor-move">
        <span class="w-1.5 h-1.5 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-forest-dark animate-pulse'}"></span>
        <span class="text-[11px] font-extrabold uppercase tracking-wider text-forest-dark truncate max-w-[200px]">
          {activeCategory ? activeCategory.name : 'Sessão de Concentração'}
        </span>
      </div>

      <!-- Close / Hide to Background Button -->
      <button
        type="button"
        onclick={handleClose}
        class="w-7 h-7 rounded-md hover:bg-terracotta/20 hover:text-terracotta flex items-center justify-center text-forest-dark transition-colors cursor-pointer"
        title="Fechar (mantém a sessão ativa no fundo)"
      >
        <span class="material-symbols-outlined text-[18px]">close</span>
      </button>
    </div>

    <!-- Card Body -->
    <div class="px-3.5 pb-3 pt-0.5 space-y-2.5 flex-1 flex flex-col justify-between overflow-hidden">
      <!-- Active Mission Context -->
      <div class="flex items-center justify-between gap-2 shrink-0">
        <div class="flex-1 min-w-0">
          <h4 class="text-[13px] font-bold text-forest-dark tracking-tight leading-tight truncate">
            {session?.mission || 'Nenhum bloco ativo no momento'}
          </h4>
        </div>
      </div>

      <!-- Counter Box -->
      <div class="bg-surface-container-low p-2.5 rounded-lg stamp-border text-center relative overflow-hidden shrink-0">
        <div class="flex items-center justify-between text-[9px] font-bold uppercase text-terracotta tracking-wider mb-0.5">
          <span>{isPaused ? 'Pausa Técnica' : 'Hiperfoco Ativo'}</span>
          <span>{isPaused ? 'Tempo Pausado' : 'Restante'}</span>
        </div>

        <div class="text-4xl font-extrabold text-forest-dark tracking-tighter leading-none my-1 tabular-nums">
          {#if isPaused}
            {pauseMode === 'defined' ? formatDurationMinutesSeconds(pauseRemaining) : formatDurationMinutesSeconds(pauseElapsed)}
          {:else}
            {formatDurationMinutesSeconds(focusRemaining)}
          {/if}
        </div>

        <!-- 12-block segmented gauge bar -->
        <div class="w-full my-1.5">
          <div class="grid grid-cols-12 gap-1">
            {#each Array(12) as _, i}
              {@const isFilled = i < filledBlocksCount}
              {@const isActive = i === filledBlocksCount}
              <div
                class="h-2 rounded-xs stamp-border transition-all {isFilled ? 'bg-forest-dark' : (isActive ? 'bg-amber-gold animate-pulse' : 'bg-surface-dim border-paper-border-variant')}"
              ></div>
            {/each}
          </div>
        </div>

        <div class="flex items-center justify-between text-[9px] font-semibold text-paper-border uppercase">
          <span>{session?.startedAt ? new Date(session.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
          <span class="text-forest-dark font-bold">{focusPercentage}% Concluído</span>
          <span>{Math.round(totalPlannedSec / 60)}m Fim</span>
        </div>
      </div>

      <!-- Quick Pause Presets -->
      <div class="space-y-1 shrink-0">
        <div class="flex items-center justify-between">
          <span class="text-[9px] font-extrabold uppercase tracking-wider text-forest-dark flex items-center gap-1">
            <span class="material-symbols-outlined text-[13px] text-terracotta">coffee</span>
            Pausas
          </span>
          {#if isPaused}
            <button
              type="button"
              onclick={handleResume}
              class="text-[9px] font-bold uppercase tracking-wider text-forest-dark underline cursor-pointer"
            >
              ▶ Despausar
            </button>
          {:else}
            <button
              type="button"
              onclick={handleArbitraryPause}
              class="text-[9px] font-bold uppercase tracking-wider text-paper-border hover:text-forest-dark flex items-center gap-0.5 underline cursor-pointer"
            >
              <span class="material-symbols-outlined text-[12px]">pause</span>
              Indefinido
            </button>
          {/if}
        </div>

        <div class="grid grid-cols-3 gap-2">
          <button
            type="button"
            onclick={() => handleDefinedPause(5)}
            class="btn-press py-1.5 px-2 bg-surface-container hover:bg-surface-container-highest rounded-md stamp-border text-[10px] font-bold text-forest-dark text-center leading-tight transition-all cursor-pointer"
          >
            +5m Café
          </button>
          <button
            type="button"
            onclick={() => handleDefinedPause(10)}
            class="btn-press py-1.5 px-2 bg-surface-container hover:bg-surface-container-highest rounded-md stamp-border text-[10px] font-bold text-forest-dark text-center leading-tight transition-all cursor-pointer"
          >
            +10m Respirar
          </button>
          <button
            type="button"
            onclick={() => handleDefinedPause(15)}
            class="btn-press py-1.5 px-2 bg-surface-container hover:bg-surface-container-highest rounded-md stamp-border text-[10px] font-bold text-forest-dark text-center leading-tight transition-all cursor-pointer"
          >
            +15m Alongar
          </button>
        </div>
      </div>

      <!-- Bottom CTAs -->
      <div class="grid grid-cols-2 gap-2 pt-1 border-t border-ink-black/15 shrink-0">
        <button
          type="button"
          onclick={handleSeal}
          class="py-2.5 px-3 bg-forest-dark hover:bg-forest-container text-surface-bright rounded-md stamp-border-thick brutal-shadow-sm font-extrabold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 btn-press transition-all cursor-pointer"
        >
          <span class="material-symbols-outlined text-[14px] text-amber-gold">check_circle</span>
          HONK!
        </button>

        <button
          type="button"
          onclick={handleStop}
          class="py-2.5 px-3 bg-surface-container hover:bg-terracotta/10 text-terracotta-dark hover:text-terracotta rounded-md stamp-border text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 btn-press transition-all cursor-pointer"
        >
          <span class="material-symbols-outlined text-[14px]">cancel</span>
          Interromper
        </button>
      </div>
    </div>
  </div>
</div>
