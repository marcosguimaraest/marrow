<script lang="ts">
  import { sessionStore, windowStore, dailyStatsStore } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';

  let customPauseMin: number = 15;

  $: session = $sessionStore.activeSession;
  $: focusRemaining = $sessionStore.focusRemainingSec;
  $: isPaused = $sessionStore.isPaused;
  $: isCompleted = $sessionStore.isCompleted;
  $: pauseElapsed = $sessionStore.pauseElapsedSec;
  $: pauseRemaining = $sessionStore.pauseRemainingSec;
  $: pauseMode = $sessionStore.pauseMode;

  $: totalPlannedSec = session?.plannedDurationSec ?? 2700;
  $: actualFocusSec = session?.actualFocusSec ?? 0;
  $: focusPercentage = Math.min(100, (actualFocusSec / totalPlannedSec) * 100);
  $: pausePercentage = Math.min(
    100 - focusPercentage,
    ((session?.pauseDurationSec ?? 0) / totalPlannedSec) * 100
  );

  function handleDefinedPause() {
    sessionStore.pauseSession({ mode: 'defined', durationMin: customPauseMin });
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

  function incrementPause() {
    customPauseMin = Math.min(60, customPauseMin + 5);
  }

  function decrementPause() {
    customPauseMin = Math.max(5, customPauseMin - 5);
  }
</script>

<!-- The Marrow Windows Overlay Widget (Compact Always on Top) -->
<div class="w-full h-full min-h-screen bg-grid-notebook flex items-center justify-center p-2 select-none">
  <div class="w-full max-w-xl border-4 border-black bg-surface shadow-brutal-lg relative overflow-hidden">
    
    <!-- Washi tape visual accent at corner -->
    <div class="absolute -top-2 left-8 w-20 h-5 bg-amber-200/90 border-t border-b border-amber-400/50 rotate-[-2deg] z-20 pointer-events-none shadow-sm flex items-center justify-center">
      <span class="text-[9px] font-mono text-amber-900 font-bold tracking-widest uppercase">OVERLAY</span>
    </div>

    <!-- Widget Header / Windows Drag Handle -->
    <div
      data-tauri-drag-region
      class="bg-primary-container text-white px-3 py-1.5 border-b-2 border-black flex items-center justify-between cursor-move"
    >
      <div class="flex items-center gap-2">
        <div class="w-5 h-5 bg-black border border-white/40 flex items-center justify-center font-mono font-black text-[10px] text-white">
          M
        </div>
        <span class="font-mono font-bold text-xs tracking-wider uppercase">MARROW</span>
        {#if session}
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        {/if}
      </div>

      <!-- Window Actions: Expand to Full App & Minimize -->
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          onclick={() => session ? windowStore.toActiveSession() : windowStore.toHub()}
          title="Expandir para tela cheia"
          class="flex items-center gap-1 bg-surface hover:bg-emerald-100 text-primary font-mono font-black text-[10px] px-2 py-0.5 border border-black shadow-brutal-sm hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
        >
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path>
          </svg>
          <span>EXPANDIR APP</span>
        </button>

        <button
          type="button"
          onclick={() => windowStore.minimize()}
          title="Minimizar janela"
          class="w-5 h-5 flex items-center justify-center bg-black/40 hover:bg-black text-white border border-white/20 text-xs font-mono"
        >
          ─
        </button>
      </div>
    </div>

    <!-- Widget Body -->
    <div class="p-3 bg-grid-notebook">

      <!-- Active Mission Header -->
      <div class="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-black/15">
        <div class="flex items-center gap-1.5 truncate">
          <span class="bg-black text-white px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider shrink-0">
            MISSÃO
          </span>
          <span class="font-headline font-bold text-xs text-zinc-900 truncate tracking-tight">
            {session?.mission || 'Nenhum bloco ativo no momento'}
          </span>
        </div>

        <div class="shrink-0 flex items-center gap-1 bg-white border border-black px-1.5 py-0.5 text-[9px] font-mono text-primary font-bold">
          <span class="w-1.5 h-1.5 rounded-full {session?.shieldEnabled ? 'bg-primary' : 'bg-secondary'}"></span>
          <span>{session?.shieldEnabled ? '100% BLINDADO' : 'PAUSADO'}</span>
        </div>
      </div>

      <!-- Center Row: Monumental Counter + Action Controls -->
      <div class="flex items-center justify-between gap-3 bg-white border-2 border-black p-2.5 shadow-brutal-sm">
        
        <!-- Timer Display Section -->
        <div class="flex flex-col">
          <div class="flex items-baseline gap-2">
            <span class="font-mono text-3xl font-extrabold text-black tabular-nums tracking-tight">
              {formatDurationMinutesSeconds(focusRemaining)}
            </span>
            <span class="font-mono text-[10px] text-zinc-500 font-bold uppercase">
              / {formatDurationMinutesSeconds(totalPlannedSec)}
            </span>
          </div>
          {#if isPaused}
            <span class="font-mono text-[9px] text-amber-700 font-bold -mt-0.5">
              [ ⏸ PAUSADO: {pauseMode === 'defined' ? formatDurationMinutesSeconds(pauseRemaining) : formatDurationMinutesSeconds(pauseElapsed)} ]
            </span>
          {/if}
        </div>

        <!-- Quick Action Buttons -->
        <div class="flex items-stretch gap-1">
          {#if isPaused}
            <button
              type="button"
              onclick={handleResume}
              class="px-3 py-1 bg-primary text-white font-mono text-xs font-bold border-2 border-black shadow-brutal-sm hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
            >
              ▶ DESPAUSAR
            </button>
          {:else if session}
            <!-- Pausar com ajuste de minutos -->
            <div class="flex items-stretch border-2 border-black bg-surface shadow-brutal-sm">
              <button
                type="button"
                onclick={handleDefinedPause}
                class="px-2 py-1 text-xs font-mono font-bold text-black hover:bg-amber-100 flex items-center gap-1"
              >
                <span>⏸</span>
                <span class="bg-black text-white px-1 py-0.2 text-[9px]">{customPauseMin}M</span>
              </button>
              <div class="flex flex-col border-l border-black w-4 bg-zinc-200">
                <button
                  type="button"
                  onclick={incrementPause}
                  class="h-1/2 flex items-center justify-center hover:bg-black hover:text-white border-b border-black text-[7px] font-mono font-black"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onclick={decrementPause}
                  class="h-1/2 flex items-center justify-center hover:bg-black hover:text-white text-[7px] font-mono font-black"
                >
                  ▼
                </button>
              </div>
            </div>

            <!-- Pausa Livre -->
            <button
              type="button"
              onclick={handleArbitraryPause}
              class="px-2 py-1 border-2 border-dashed border-black bg-surface-container hover:bg-amber-50 font-mono text-[10px] font-bold shadow-brutal-sm"
              title="Pausa Livre"
            >
              ∞
            </button>

            <!-- Parar -->
            <button
              type="button"
              onclick={handleStop}
              class="px-2 py-1 border-2 border-black bg-red-100 hover:bg-red-200 text-secondary font-mono text-[10px] font-bold shadow-brutal-sm"
              title="Interromper bloco"
            >
              PARAR
            </button>
          {:else}
            <button
              type="button"
              onclick={() => windowStore.toHub()}
              class="px-3 py-1 bg-primary text-white font-mono text-xs font-bold border-2 border-black shadow-brutal-sm"
            >
              INICIAR BLOCO
            </button>
          {/if}
        </div>
      </div>

      <!-- Hybrid Progress Bar -->
      <div class="mt-2.5">
        <div class="h-3 w-full bg-zinc-200 border-2 border-black flex p-0.5 gap-0.5 overflow-hidden shadow-inner">
          <div
            class="h-full bg-primary-container transition-all duration-300"
            style="width: {focusPercentage}%;"
          ></div>
          {#if pausePercentage > 0 || isPaused}
            <div
              class="h-full hatch-pattern transition-all duration-300"
              style="width: {Math.max(5, pausePercentage)}%;"
            ></div>
          {/if}
          <div class="h-full bg-transparent flex-1"></div>
        </div>

        <div class="flex items-center justify-between text-[8px] font-mono text-zinc-500 mt-1">
          <span>Início: {session?.startedAt ? new Date(session.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
          <span class="text-zinc-800 font-bold">~{Math.round(focusPercentage)}% CONCLUÍDO</span>
          <span>Meta: {Math.round(totalPlannedSec / 60)}m</span>
        </div>
      </div>

      <!-- Bottom Mini Bar: Concluir e Selar CTA -->
      {#if session}
        <div class="mt-2.5 pt-2 border-t border-black/15 flex items-center justify-between">
          <span class="font-mono text-[9px] text-zinc-500">Marrow Desktop</span>
          <button
            type="button"
            onclick={handleSeal}
            class="bg-primary hover:bg-primary-container text-white font-mono font-bold text-[9px] px-2.5 py-1 border-2 border-black shadow-brutal-sm hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
          >
            <span class="text-amber-300">✓</span>
            <span>CONCLUIR & SELAR</span>
          </button>
        </div>
      {/if}

    </div>

  </div>
</div>
