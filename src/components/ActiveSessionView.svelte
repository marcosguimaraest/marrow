<script lang="ts">
  import { sessionStore, windowStore, dailyStatsStore } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';

  let customPauseMin: number = 15;
  let showInterruptModal: boolean = false;
  let interruptReason: string = '';

  $: session = $sessionStore.activeSession;
  $: focusRemaining = $sessionStore.focusRemainingSec;
  $: isPaused = $sessionStore.isPaused;
  $: isCompleted = $sessionStore.isCompleted;
  $: pauseElapsed = $sessionStore.pauseElapsedSec;
  $: pauseRemaining = $sessionStore.pauseRemainingSec;
  $: pauseMode = $sessionStore.pauseMode;

  // Percentage calculations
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

  async function handleSealStamp() {
    await sessionStore.sealStampEarly();
    await dailyStatsStore.refresh();
    windowStore.toHub();
  }

  function openInterruptDialog() {
    showInterruptModal = true;
  }

  async function confirmInterrupt() {
    await sessionStore.interruptSession(interruptReason || 'Interrompido pelo usuário');
    await dailyStatsStore.refresh();
    showInterruptModal = false;
    windowStore.toHub();
  }

  function incrementPause() {
    customPauseMin = Math.min(60, customPauseMin + 5);
  }

  function decrementPause() {
    customPauseMin = Math.max(5, customPauseMin - 5);
  }
</script>

<div class="w-full max-w-5xl mx-auto p-4 md:p-8 flex flex-col gap-6">
  <!-- Top Navigation Bar -->
  <header class="flex items-center justify-between pb-4 border-b-2 border-black/15">
    <div class="flex items-center gap-3">
      <button
        type="button"
        onclick={() => windowStore.toHub()}
        class="text-xs font-mono font-bold text-zinc-600 hover:text-black flex items-center gap-1 bg-surface-container px-2 py-1 border border-black shadow-brutal-sm"
      >
        <span>←</span>
        <span>HUB INICIAL</span>
      </button>

      <div class="flex items-center gap-2 bg-surface-container-high px-3 py-1 border border-black text-xs font-mono font-bold text-primary">
        <span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
        <span class="uppercase">SESSÃO ATIVA</span>
      </div>
    </div>

    <!-- Switch to Widget Button -->
    <button
      type="button"
      onclick={() => windowStore.toWidget()}
      class="flex items-center gap-1.5 bg-surface-bright hover:bg-amber-100 text-black font-mono font-extrabold text-xs px-3 py-1 border-2 border-black shadow-brutal-sm hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
    >
      <span>🔲</span>
      <span>MODO MINI WIDGET</span>
    </button>
  </header>

  <!-- Mission & Shield Context Row -->
  <div class="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4 w-full">
    <div class="flex-1">
      <div class="p-4 bg-surface-container border-2 border-black shadow-brutal relative">
        <div class="absolute -top-2.5 left-6 w-20 h-4 bg-tertiary-fixed-dim/90 border-t border-b border-black/30 transform -rotate-2 pointer-events-none"></div>
        <div class="flex items-start gap-3">
          <span class="text-xl">🚩</span>
          <div class="flex flex-col">
            <span class="font-mono text-[11px] text-zinc-600 uppercase font-bold tracking-wider">
              Missão Deliberada:
            </span>
            <p class="font-headline text-lg sm:text-xl font-bold text-primary tracking-tight leading-snug">
              {session?.mission || 'Bloco de Foco Consciente'}
            </p>
          </div>
        </div>
      </div>
    </div>

    <div class="flex md:flex-col items-center md:items-end justify-between md:justify-center p-3 bg-surface-container-low border-2 border-black shadow-brutal-sm min-w-[200px]">
      <div class="flex items-center gap-1.5 font-mono text-[11px] text-zinc-600 uppercase">
        <span>Barreira:</span>
        <span class="w-2 h-2 rounded-full {session?.shieldEnabled ? 'bg-primary' : 'bg-secondary'}"></span>
      </div>
      <div class="font-mono text-xs font-bold text-zinc-900 tracking-tight">
        {session?.shieldEnabled ? '100% BLINDADO' : 'ESCUDO PAUSADO'}
      </div>
      <div class="font-mono text-[10px] text-zinc-500">
        Início: {session?.startedAt ? new Date(session.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
      </div>
    </div>
  </div>

  <!-- Main Monumental Timer Card -->
  <div class="w-full flex flex-col justify-between p-6 md:p-8 bg-surface-container-lowest border-2 border-black shadow-brutal relative">
    <div class="absolute top-4 right-4 select-none opacity-80">
      <span class="font-mono text-[11px] text-zinc-600 bg-surface-container px-2 py-0.5 border border-black/20">
        METRONOME // {Math.round(totalPlannedSec / 60)}M BLOCK
      </span>
    </div>

    <!-- Active Pause Stamp Banner (Shown when in Pause) -->
    {#if isPaused}
      <div class="flex items-center justify-between bg-tertiary-fixed border-2 border-black p-2 px-4 shadow-brutal-sm mb-4">
        <div class="flex items-center gap-2">
          <span class="text-lg">⏸</span>
          <span class="font-mono text-xs font-bold uppercase tracking-wider text-tertiary">
            [ EM PAUSA TÉCNICA — FOCO CONGELADO ]
          </span>
        </div>
        {#if pauseMode === 'defined'}
          <span class="font-mono text-xs font-bold text-tertiary">
            RESTANTE: {formatDurationMinutesSeconds(pauseRemaining)}
          </span>
        {:else}
          <span class="font-mono text-xs font-bold text-tertiary">
            PAUSA LIVRE: {formatDurationMinutesSeconds(pauseElapsed)}
          </span>
        {/if}
      </div>
    {/if}

    <!-- Timer Label -->
    <div class="flex items-center gap-2">
      <span class="w-2.5 h-2.5 bg-primary transform rotate-45"></span>
      <span class="font-mono text-xs tracking-wider uppercase text-zinc-600 font-bold">
        {isPaused ? 'Contagem Regressiva Congelada' : isCompleted ? 'Tempo Concluído!' : 'Tempo Restante em Foco'}
      </span>
    </div>

    <!-- Giant Clock Counter with Crayon Scribble Underline -->
    <div class="my-6 md:my-8 flex flex-col items-center justify-center text-center">
      <div class="relative inline-block">
        <span class="font-mono text-6xl sm:text-8xl md:text-[96px] font-extrabold tracking-tighter text-primary tabular-nums select-none drop-shadow-sm">
          {formatDurationMinutesSeconds(focusRemaining)}
        </span>
        <!-- Tactile crayon doodle underline -->
        <svg class="w-full h-4 mt-1 text-tertiary-fixed-dim" fill="none" preserveAspectRatio="none" viewBox="0 0 240 12">
          <path d="M 2 8 Q 60 2, 120 7 T 238 5" stroke="currentColor" stroke-linecap="round" stroke-width="4"></path>
        </svg>
      </div>

      <div class="mt-3 flex items-center gap-3 text-zinc-600 font-mono text-xs">
        <span>BLOCO TOTAL: {formatDurationMinutesSeconds(totalPlannedSec)}</span>
        <span>/</span>
        <span class="text-secondary font-bold">
          {formatDurationMinutesSeconds(actualFocusSec)} CONCLUÍDOS
        </span>
      </div>
    </div>

    <!-- Hybrid Progress Bar (Focus + Technical Pause Segment) -->
    <div class="flex flex-col gap-1.5 w-full mt-4">
      <div class="flex justify-between items-center font-mono text-[11px] text-zinc-700">
        <span>INÍCIO</span>
        <span class="font-bold text-primary">~{Math.round(focusPercentage)}% DO PERCURSO REALIZADO</span>
        <span>META ({Math.round(totalPlannedSec / 60)}m)</span>
      </div>

      <div class="relative w-full h-7 bg-zinc-200 border-2 border-black flex p-0.5 gap-0.5 overflow-hidden shadow-inner">
        <!-- Focus Completed Segment -->
        <div
          class="h-full bg-primary-container transition-all duration-300 relative flex items-center justify-end pr-1 border-r border-black"
          style="width: {focusPercentage}%;"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-primary-fixed animate-pulse"></span>
        </div>

        <!-- Planned/Active Pause Segment -->
        {#if pausePercentage > 0 || isPaused}
          <div
            class="h-full hatch-pattern transition-all duration-300 relative flex items-center justify-center border-r border-black"
            style="width: {Math.max(5, pausePercentage)}%;"
          >
            <span class="font-mono text-[8px] font-bold bg-black text-amber-200 px-1 select-none">
              PAUSA
            </span>
          </div>
        {/if}

        <!-- Remaining -->
        <div class="h-full bg-transparent flex-1"></div>
      </div>

      <div class="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1">
        <div class="flex items-center gap-3">
          <span class="flex items-center gap-1">
            <span class="w-2.5 h-2.5 bg-primary-container inline-block border border-black/40"></span>
            <span>Foco Realizado</span>
          </span>
          <span class="flex items-center gap-1">
            <span class="w-2.5 h-2.5 hatch-pattern inline-block border border-black/40"></span>
            <span>Pausa Técnica</span>
          </span>
        </div>
        <span class="uppercase">Seu tempo consciente</span>
      </div>
    </div>
  </div>

  <!-- Interactive Controls Bar -->
  <div class="w-full flex flex-col gap-3">
    {#if !isPaused}
      <!-- Running Controls -->
      <div class="w-full flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <!-- Pausar com Stepper de Minutos -->
          <div class="flex items-stretch border-2 border-black bg-surface-container shadow-brutal-sm">
            <button
              type="button"
              onclick={handleDefinedPause}
              class="px-4 py-2 bg-surface-container-lowest text-zinc-900 hover:bg-amber-100 font-mono text-xs font-bold uppercase transition-colors flex items-center gap-2"
            >
              <span>⏸</span>
              <span>PAUSAR <span class="text-secondary">{customPauseMin} MIN</span></span>
            </button>
            <div class="flex flex-col border-l border-black bg-zinc-200">
              <button
                type="button"
                onclick={incrementPause}
                class="px-2 py-0.5 text-[9px] font-mono font-bold hover:bg-black hover:text-white border-b border-black"
              >
                ▲
              </button>
              <button
                type="button"
                onclick={decrementPause}
                class="px-2 py-0.5 text-[9px] font-mono font-bold hover:bg-black hover:text-white"
              >
                ▼
              </button>
            </div>
          </div>

          <!-- Pausa Indeterminada -->
          <button
            type="button"
            onclick={handleArbitraryPause}
            class="px-3 py-2 bg-surface-container hover:bg-amber-100 text-zinc-800 font-mono text-xs font-bold uppercase border-2 border-dashed border-black shadow-brutal-sm flex items-center gap-1.5"
          >
            <span>∞</span>
            <span>[ PAUSA LIVRE ]</span>
          </button>
        </div>

        <!-- Interromper -->
        <button
          type="button"
          onclick={openInterruptDialog}
          class="px-3 py-2 bg-surface-container-lowest text-zinc-700 hover:text-secondary hover:bg-surface-container font-mono text-xs uppercase border border-black shadow-brutal-sm flex items-center justify-center gap-1.5"
        >
          <span>✕</span>
          <span>Interromper Bloco</span>
        </button>

        <!-- Concluir e Selar Stamp CTA -->
        <button
          type="button"
          onclick={handleSealStamp}
          class="px-5 py-2.5 bg-primary hover:bg-primary-container text-white font-headline text-sm font-bold uppercase tracking-tight border-2 border-black shadow-brutal hover:translate-x-0.5 hover:translate-y-0.5 transition-all flex items-center justify-center gap-2"
        >
          <span class="text-amber-300">✓</span>
          <span>[ CONCLUIR BLOCO & SELAR STAMP ]</span>
        </button>
      </div>
    {:else}
      <!-- Active Pause Banner with Big Resume Button -->
      <div class="w-full p-4 bg-tertiary-fixed border-2 border-black shadow-brutal flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 bg-black text-amber-200 flex items-center justify-center font-bold text-lg">
            ☕
          </div>
          <div>
            <div class="font-headline text-base font-bold text-tertiary uppercase tracking-tight">
              Pausa Técnica em Execução
            </div>
            <div class="font-mono text-xs text-tertiary/90">
              O cronômetro de trabalho está protegido e congelado. Aproveite o respiro!
            </div>
          </div>
        </div>

        <!-- Big Immediate Resume Button -->
        <button
          type="button"
          onclick={handleResume}
          class="w-full sm:w-auto px-6 py-3 bg-primary hover:bg-primary-container text-white font-mono text-xs font-bold uppercase tracking-wider border-2 border-black shadow-brutal-sm flex items-center justify-center gap-2"
        >
          <span>▶</span>
          <span>RETOMAR TRABALHO // DESPAUSAR</span>
        </button>
      </div>
    {/if}
  </div>

  <!-- Interruption Modal -->
  {#if showInterruptModal}
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div class="bg-surface p-6 rounded border-4 border-black shadow-brutal-lg max-w-md w-full">
        <h3 class="font-headline text-lg font-bold text-primary mb-2">
          Interromper Sessão de Foco?
        </h3>
        <p class="font-mono text-xs text-zinc-600 mb-4">
          A sessão será marcada como interrompida, registrando os minutos já focados. Você poderá retomá-la a qualquer momento hoje!
        </p>

        <label for="interrupt-reason" class="block font-mono text-[11px] font-bold text-zinc-700 uppercase mb-1">
          Motivo (Opcional):
        </label>
        <input
          id="interrupt-reason"
          type="text"
          bind:value={interruptReason}
          placeholder="Ex.: Ligação urgente, pausa para almoço..."
          class="w-full p-2 bg-surface-container border-2 border-black font-mono text-xs mb-4 outline-none"
        />

        <div class="flex justify-end gap-2 font-mono text-xs">
          <button
            type="button"
            onclick={() => showInterruptModal = false}
            class="px-3 py-1.5 border border-black bg-surface-container hover:bg-zinc-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            onclick={confirmInterrupt}
            class="px-4 py-1.5 border-2 border-black bg-secondary text-white font-bold shadow-brutal-sm"
          >
            Confirmar Interrupção
          </button>
        </div>
      </div>
    </div>
  {/if}
</div>
