<script lang="ts">
  import { sessionStore, windowStore, dailyStatsStore, categoryStore } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';

  let isPillMinimized: boolean = false;

  $: session = $sessionStore.activeSession;
  $: focusRemaining = $sessionStore.focusRemainingSec;
  $: isPaused = $sessionStore.isPaused;
  $: pauseElapsed = $sessionStore.pauseElapsedSec;
  $: pauseRemaining = $sessionStore.pauseRemainingSec;
  $: pauseMode = $sessionStore.pauseMode;

  $: totalPlannedSec = session?.plannedDurationSec ?? 2700;
  $: actualFocusSec = session?.actualFocusSec ?? 0;
  $: focusPercentage = Math.min(100, Math.round((actualFocusSec / totalPlannedSec) * 100));

  // 12-segment gauge
  $: filledBlocksCount = Math.floor((actualFocusSec / totalPlannedSec) * 12);

  $: activeCategory = $categoryStore.categories.find(c => c.id === session?.categoryId);
  $: activeSubactivity = $categoryStore.subactivities.find(s => s.id === session?.subactivityId);

  function handleDefinedPause(min: number) {
    sessionStore.pauseSession({ mode: 'defined', durationMin: min });
  }

  function handleArbitraryPause() {
    sessionStore.pauseSession({ mode: 'arbitrary' });
  }

  function handleResume() {
    sessionStore.resumeSession();
  }

  async function handleSeal() {
    await sessionStore.sealStampEarly();
    await dailyStatsStore.refresh();
    windowStore.toHub();
  }

  async function handleStop() {
    await sessionStore.interruptSession('Interrompido via mini widget');
    await dailyStatsStore.refresh();
    windowStore.toHub();
  }
</script>

<!-- Marrow Windows Overlay Widget (Analog Brutalism Always on Top) -->
<div class="w-full h-full min-h-screen grid-paper flex items-center justify-center p-3 select-none font-sans antialiased">
  <div class="relative w-full max-w-sm">
    <!-- Washi tape decorative clip -->
    <div class="absolute -top-3.5 left-8 w-28 h-5 washi-tape-amber -rotate-2 rounded-sm pointer-events-none z-20"></div>

    <div class="bg-surface-bright rounded-marrow border-2 border-ink-black shadow-[5px_5px_0px_#1c1c17] overflow-hidden flex flex-col relative">
      <!-- Drag Handle & Window Header -->
      <div
        data-tauri-drag-region
        class="bg-surface-container-high px-3.5 py-2.5 border-b-2 border-ink-black flex items-center justify-between cursor-move"
      >
        <div class="flex items-center gap-2">
          <div class="w-6 h-6 rounded bg-forest-dark text-amber-gold flex items-center justify-center font-bold text-xs stamp-border">
            <span class="material-symbols-outlined text-[15px]">push_pin</span>
          </div>
          <span class="font-bold text-xs tracking-tight text-forest-dark uppercase">MARROW OVERLAY</span>
        </div>

        <div class="flex items-center gap-1.5">
          <span class="text-[9px] font-bold uppercase tracking-wider bg-forest-dark text-primary-fixed px-2 py-0.5 rounded-full stamp-border flex items-center gap-1">
            <span class="w-1.5 h-1.5 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-primary-fixed animate-pulse'}"></span>
            {isPaused ? 'PAUSA' : 'ONLINE'}
          </span>

          <!-- Expand to Full App -->
          <button
            type="button"
            onclick={() => session ? windowStore.toActiveSession() : windowStore.toHub()}
            class="w-6 h-6 rounded bg-surface-container hover:bg-surface-container-highest stamp-border flex items-center justify-center text-forest-dark btn-press transition-all cursor-pointer"
            title="Expandir para Janela Cheia"
          >
            <span class="material-symbols-outlined text-[15px]">open_in_full</span>
          </button>

          <!-- Toggle Pill Collapse -->
          <button
            type="button"
            onclick={() => isPillMinimized = !isPillMinimized}
            class="w-6 h-6 rounded bg-surface-container hover:bg-surface-container-highest stamp-border flex items-center justify-center text-forest-dark btn-press transition-all cursor-pointer"
            title="Recolher / Expandir Widget"
          >
            <span class="material-symbols-outlined text-[16px]">{isPillMinimized ? 'expand_more' : 'remove'}</span>
          </button>
        </div>
      </div>

      {#if !isPillMinimized}
        <!-- Expanded Widget Body -->
        <div class="p-4 space-y-3.5">
          <!-- Active Mission Context -->
          <div class="flex items-start justify-between gap-2">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="text-[9px] font-bold bg-amber-container text-amber-gold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  {activeCategory ? activeCategory.name : 'GERAL'}
                </span>
                {#if activeSubactivity}
                  <span class="text-[9px] font-bold bg-surface-dim text-on-surface px-1.5 py-0.5 rounded stamp-border truncate">
                    {activeSubactivity.name}
                  </span>
                {/if}
              </div>
              <h4 class="text-[13px] font-bold text-forest-dark tracking-tight leading-tight truncate">
                {session?.mission || 'Nenhum bloco ativo no momento'}
              </h4>
            </div>
          </div>

          <!-- Counter Box -->
          <div class="bg-surface-container-low p-3 rounded-lg stamp-border text-center relative overflow-hidden">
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
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-[9px] font-extrabold uppercase tracking-wider text-forest-dark flex items-center gap-1">
                <span class="material-symbols-outlined text-[13px] text-terracotta">coffee</span>
                Modos de Pausa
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
                  Pausar Indefinido
                </button>
              {/if}
            </div>

            <div class="grid grid-cols-3 gap-1.5">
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
          <div class="space-y-1.5 pt-1 border-t border-ink-black/15">
            <button
              type="button"
              onclick={handleSeal}
              class="w-full py-2.5 px-3 bg-forest-dark hover:bg-forest-container text-surface-bright rounded-lg stamp-border-thick brutal-shadow-sm font-extrabold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 btn-press transition-all cursor-pointer"
            >
              <span class="material-symbols-outlined text-[15px] text-amber-gold">check_circle</span>
              CONCLUIR BLOCO [HONK!]
            </button>

            <button
              type="button"
              onclick={handleStop}
              class="w-full py-1.5 px-2 bg-surface-container hover:bg-terracotta/10 text-terracotta-dark hover:text-terracotta rounded-md stamp-border text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 btn-press transition-all cursor-pointer"
            >
              <span class="material-symbols-outlined text-[13px]">cancel</span>
              Interromper / Abortar Bloco
            </button>
          </div>
        </div>
      {:else}
        <!-- Minimized Pill View -->
        <div class="px-3.5 py-2 flex items-center justify-between gap-3 bg-surface-bright">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full {isPaused ? 'bg-amber-gold animate-bounce' : 'bg-forest-dark animate-pulse'}"></span>
            <span class="text-xs font-black text-forest-dark tracking-tight tabular-nums">
              {formatDurationMinutesSeconds(focusRemaining)}
            </span>
            <span class="text-[10px] font-bold text-terracotta uppercase">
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
</div>
