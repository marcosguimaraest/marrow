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

  let isPillMinimized: boolean = false;

  $: alwaysOnTopStore = windowStore.alwaysOnTop;
  $: isPinned = $alwaysOnTopStore;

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
    windowStore.toHub();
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
    await windowStore.toHub();
  }

  async function handleStop() {
    await widgetSessionStore.interruptSession('Interrompido via mini widget');
    await sessionStore.interruptSession('Interrompido via mini widget');
    await dailyStatsStore.refresh();
    await goalStore.refresh();
    await milestoneStore.refresh();
    await windowStore.toHub();
  }

  async function handleTogglePin() {
    await windowStore.toggleAlwaysOnTop();
  }

  async function handleTogglePill() {
    isPillMinimized = !isPillMinimized;
    await windowStore.setWidgetPillMode(isPillMinimized);
  }

  async function handleExpand() {
    if (session) {
      await windowStore.toActiveSession();
    } else {
      await windowStore.toHub();
    }
  }

  async function handleClose() {
    await windowStore.hideWidget();
  }
</script>

<!-- Marrow Dedicated Secondary Window (Analog Brutalism Picture-in-Picture) -->
<div class="w-full h-full p-1 select-none font-sans antialiased bg-transparent flex flex-col">
  <div class="w-full h-full overflow-hidden rounded-[18px] bg-surface-bright border-2 border-ink-black flex flex-col justify-between shadow-xl">
    <!-- Window Header / Drag Handle -->
    <div
      data-tauri-drag-region
      class="bg-surface-container-high px-3 py-2 border-b-2 border-ink-black flex items-center justify-between cursor-move shrink-0"
    >
    <div class="flex items-center gap-2">
      <!-- Pin / Always on Top Toggle Button -->
      <button
        type="button"
        onclick={handleTogglePin}
        class="w-6 h-6 rounded {isPinned ? 'bg-forest-dark text-amber-gold' : 'bg-surface-container text-paper-border hover:text-forest-dark'} flex items-center justify-center font-bold text-xs stamp-border btn-press transition-all cursor-pointer"
        title={isPinned ? 'Always on Top: ATIVO (Clique para desfixar)' : 'Always on Top: INATIVO (Clique para fixar no topo)'}
      >
        <span class="material-symbols-outlined text-[14px]">push_pin</span>
      </button>

      <span class="font-bold text-[11px] tracking-tight text-forest-dark uppercase">MARROW OVERLAY</span>
    </div>

    <div class="flex items-center gap-1.5">
      <span class="text-[9px] font-bold uppercase tracking-wider bg-forest-dark text-primary-fixed px-2 py-0.5 rounded-full stamp-border flex items-center gap-1">
        <span class="w-1.5 h-1.5 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-primary-fixed animate-pulse'}"></span>
        {isPaused ? 'PAUSA' : 'ONLINE'}
      </span>

      <!-- Expand to Full App -->
      <button
        type="button"
        onclick={handleExpand}
        class="w-6 h-6 rounded bg-surface-container hover:bg-surface-container-highest stamp-border flex items-center justify-center text-forest-dark btn-press transition-all cursor-pointer"
        title="Expandir para Janela Cheia"
      >
        <span class="material-symbols-outlined text-[14px]">open_in_full</span>
      </button>

      <!-- Toggle Pill Collapse -->
      <button
        type="button"
        onclick={handleTogglePill}
        class="w-6 h-6 rounded bg-surface-container hover:bg-surface-container-highest stamp-border flex items-center justify-center text-forest-dark btn-press transition-all cursor-pointer"
        title={isPillMinimized ? 'Expandir Widget' : 'Recolher para Modo Pílula'}
      >
        <span class="material-symbols-outlined text-[15px]">{isPillMinimized ? 'expand_more' : 'remove'}</span>
      </button>

      <!-- Close / Hide to Background Button -->
      <button
        type="button"
        onclick={handleClose}
        class="w-6 h-6 rounded bg-surface-container hover:bg-terracotta/20 stamp-border flex items-center justify-center text-forest-dark hover:text-terracotta btn-press transition-all cursor-pointer"
        title="Ocultar Widget (Sessão continua ativa em segundo plano)"
      >
        <span class="material-symbols-outlined text-[15px]">close</span>
      </button>
    </div>
  </div>

  {#if !isPillMinimized}
    <!-- Expanded Widget Body (420x380 viewport) -->
    <div class="p-3.5 space-y-3 flex-1 flex flex-col justify-between overflow-hidden">
      <!-- Active Mission Context -->
      <div class="flex items-center justify-between gap-2 shrink-0">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5 mb-1">
            <span class="text-[9px] font-extrabold bg-amber-container text-amber-gold px-2 py-0.5 rounded-full uppercase tracking-wider">
              {activeCategory ? activeCategory.name : 'GERAL'}
            </span>
          </div>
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

        <div class="text-4xl font-extrabold text-forest-dark tracking-tighter leading-none my-1.5 tabular-nums">
          {#if isPaused}
            {pauseMode === 'defined' ? formatDurationMinutesSeconds(pauseRemaining) : formatDurationMinutesSeconds(pauseElapsed)}
          {:else}
            {formatDurationMinutesSeconds(focusRemaining)}
          {/if}
        </div>

        <!-- 12-block segmented gauge bar -->
        <div class="w-full my-2">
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
      <div class="space-y-1.5 shrink-0">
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
            class="btn-press py-2 px-2 bg-surface-container hover:bg-surface-container-highest rounded-md stamp-border text-[10px] font-bold text-forest-dark text-center leading-tight transition-all cursor-pointer"
          >
            +5m Café
          </button>
          <button
            type="button"
            onclick={() => handleDefinedPause(10)}
            class="btn-press py-2 px-2 bg-surface-container hover:bg-surface-container-highest rounded-md stamp-border text-[10px] font-bold text-forest-dark text-center leading-tight transition-all cursor-pointer"
          >
            +10m Respirar
          </button>
          <button
            type="button"
            onclick={() => handleDefinedPause(15)}
            class="btn-press py-2 px-2 bg-surface-container hover:bg-surface-container-highest rounded-md stamp-border text-[10px] font-bold text-forest-dark text-center leading-tight transition-all cursor-pointer"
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
  {:else}
    <!-- Minimized Pill View -->
    <div class="px-3 py-1.5 flex items-center justify-between gap-2 bg-surface-bright flex-1">
      <div class="flex items-center gap-2">
        <span class="w-2 h-2 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-forest-dark animate-pulse'}"></span>
        <span class="text-xs font-black text-forest-dark tracking-tight tabular-nums">
          {formatDurationMinutesSeconds(focusRemaining)}
        </span>
        <span class="text-[9px] font-bold text-terracotta uppercase truncate max-w-[130px]">
          • {activeCategory ? activeCategory.name : 'Marrow'}
        </span>
      </div>

      <button
        type="button"
        onclick={handleSeal}
        class="btn-press py-1 px-2.5 bg-forest-dark text-surface-bright rounded stamp-border text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
      >
        <span class="material-symbols-outlined text-[12px] text-amber-gold">check</span>
        HONK!
      </button>
    </div>
  {/if}
  </div>
</div>
