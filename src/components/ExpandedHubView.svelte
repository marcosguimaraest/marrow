<script lang="ts">
  import { onMount } from 'svelte';
  import { sessionStore, dailyStatsStore, windowStore } from '../stores';
  import type { LifeTerritory } from '../domain/session';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';

  let selectedDurationMin: number = 45;
  let customDurationMin: number = 30;
  let isCustomDurationActive: boolean = false;
  let selectedTerritory: LifeTerritory = 'TRABALHO_PROFUNDO';
  let missionText: string = '';
  let shieldEnabled: boolean = true;

  onMount(() => {
    dailyStatsStore.refresh();
  });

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

  async function handleStartSession() {
    const mission = missionText.trim() || 'Bloco de Foco Consciente';
    await sessionStore.startSession({
      mission,
      territory: selectedTerritory,
      plannedDurationSec: selectedDurationMin * 60,
      shieldEnabled,
    });
    windowStore.toActiveSession();
  }

  async function handleResumeInterrupted(sessionId: string) {
    await sessionStore.resumeInterruptedSession(sessionId);
    windowStore.toActiveSession();
  }

  function getTerritoryLabel(territory: LifeTerritory): string {
    switch (territory) {
      case 'TRABALHO_PROFUNDO':
        return 'Trabalho Profundo';
      case 'ESTUDO_LEITURA':
        return 'Estudo & Leitura';
      case 'CRIACAO_BRUTA':
        return 'Criação Bruta';
      case 'OFFLINE_TOTAL':
        return 'Offline Total';
    }
  }

  // Current day string formatted
  const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date()).toUpperCase();
</script>

<div class="w-full max-w-7xl mx-auto p-4 md:p-8 flex flex-col gap-6">
  <!-- Top Bar / App Header -->
  <header class="flex items-center justify-between pb-4 border-b-2 border-black/15">
    <div class="flex items-center gap-3">
      <!-- Brutalist Logo Badge -->
      <div class="relative flex items-center gap-2 bg-surface-container-low px-3 py-1.5 border-2 border-black shadow-brutal-sm">
        <div class="w-6 h-6 bg-primary-container text-white font-mono font-black flex items-center justify-center text-xs">
          M
        </div>
        <span class="font-headline font-extrabold text-xl tracking-tight text-primary">MARROW</span>
        <div class="absolute -top-2 left-6 w-12 h-3 bg-tertiary-fixed/80 -rotate-2 pointer-events-none"></div>
      </div>
    </div>

    <div class="flex items-center gap-2.5">
      <div class="flex items-center gap-1.5 bg-surface-container px-3 py-1 border border-black/40 text-xs font-mono font-bold shadow-brutal-sm -rotate-1">
        <span class="text-secondary font-black">⚡</span>
        <span>MODO OFFLINE LOCAL</span>
      </div>
    </div>
  </header>

  <!-- Top Hero Collage Banner -->
  <div class="relative bg-surface-container-low p-6 rounded-lg border-2 border-black shadow-brutal overflow-hidden">
    <!-- Washi tape accent -->
    <div class="absolute -top-2 right-12 w-28 h-5 bg-secondary-fixed/90 rotate-3 pointer-events-none border-t border-b border-secondary/40 shadow-sm"></div>

    <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div class="space-y-2">
        <div class="inline-flex items-center gap-2 bg-surface px-2.5 py-1 border border-black shadow-brutal-sm text-xs font-mono font-bold uppercase text-primary">
          <span>{todayFormatted}</span>
          <span class="text-secondary">•</span>
          <span class="text-zinc-600">RASTREAMENTO DELIBERADO</span>
        </div>
        <h1 class="font-headline text-3xl sm:text-4xl font-extrabold text-primary tracking-tight leading-none">
          SUA ATENÇÃO É O OSSO.<br />
          <span class="text-secondary italic">NÃO ENTREGUE AOS ALGORITMOS.</span>
        </h1>
      </div>
    </div>
  </div>

  <!-- 3-Column Bespoke Grid -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    
    <!-- ==========================================
         PANEL 1: STAMPS DE SESSÃO DO DIA (4 COLS)
         ========================================== -->
    <section class="lg:col-span-4 flex flex-col gap-4">
      <div class="relative bg-surface-container p-5 rounded-lg border-2 border-black shadow-brutal flex flex-col">
        <div class="absolute -top-3 left-6 w-28 h-5 bg-tertiary-fixed-dim/80 -rotate-2 pointer-events-none flex items-center justify-center border-t border-b border-black/20">
          <span class="font-mono text-[10px] text-tertiary font-bold tracking-widest uppercase">HISTÓRICO HOJE</span>
        </div>

        <div class="flex items-center justify-between pb-3 pt-1 border-b border-black/10">
          <h2 class="font-headline text-lg font-bold text-primary tracking-tight">STAMPS DO DIA</h2>
          <span class="font-mono text-xs bg-surface-bright px-2 py-0.5 border border-black text-zinc-600 font-bold">
            {$dailyStatsStore.todaySessions.length} total
          </span>
        </div>

        <div class="space-y-2.5 mt-3 max-h-[460px] overflow-y-auto pr-1">
          {#if $dailyStatsStore.todaySessions.length === 0}
            <div class="p-6 text-center text-zinc-500 font-mono text-xs bg-surface-container-low border border-dashed border-black/30">
              Nenhum bloco selado ainda hoje.<br />Inicie seu primeiro momento de foco ao lado!
            </div>
          {:else}
            {#each $dailyStatsStore.todaySessions as session (session.id)}
              <div class="flex items-center justify-between p-3 bg-surface-bright border border-black shadow-brutal-sm hover:translate-x-0.5 transition-transform">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-6 h-6 shrink-0 rounded flex items-center justify-center font-mono text-xs font-bold {session.status === 'COMPLETED' ? 'bg-primary text-white shadow-sm' : 'bg-secondary text-white'}">
                    {session.status === 'COMPLETED' ? '✓' : '⏸'}
                  </div>
                  <div class="truncate">
                    <p class="font-headline text-xs font-bold text-primary truncate leading-tight">
                      {session.mission}
                    </p>
                    <p class="font-mono text-[10px] text-zinc-500 truncate mt-0.5">
                      {getTerritoryLabel(session.territory)} • {formatDurationMinutesSeconds(session.actualFocusSec)} focado
                    </p>
                  </div>
                </div>

                <div class="shrink-0 flex items-center gap-1.5">
                  {#if session.status === 'INTERRUPTED'}
                    <button
                      onclick={() => handleResumeInterrupted(session.id)}
                      class="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-950 font-mono text-[10px] font-bold border border-black shadow-brutal-hover"
                      title="Retomar este bloco interrompido hoje"
                    >
                      RETOMAR
                    </button>
                  {:else}
                    <span class="font-mono text-[10px] bg-primary-fixed text-primary px-1.5 py-0.5 border border-black/30 font-bold">
                      SELADO
                    </span>
                  {/if}
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </div>
    </section>

    <!-- ==========================================
         PANEL 2: CENTRO DE DISPARO (5 COLS)
         ========================================== -->
    <section class="lg:col-span-5 flex flex-col gap-4">
      <div class="relative bg-surface p-6 rounded-lg border-2 border-black shadow-brutal flex flex-col">
        <h2 class="font-headline text-2xl font-extrabold text-primary tracking-tight leading-tight mb-4">
          COMEÇAR OS TRABALHOS
        </h2>

        <!-- 1. Duração do Bloco -->
        <div class="mb-4">
          <div class="block font-mono text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
            1. Duração do Bloco
          </div>
          <div class="grid grid-cols-12 gap-2">
            <button
              type="button"
              onclick={selectStandardDuration}
              class="col-span-7 flex flex-col items-center justify-center py-2.5 px-3 rounded border-2 border-black transition-all font-mono { !isCustomDurationActive ? 'bg-primary text-white shadow-brutal-sm -rotate-0.5' : 'bg-surface-container-high text-zinc-800' }"
            >
              <span class="text-sm font-extrabold">45 MIN</span>
              <span class="text-[9px] uppercase tracking-wider {!isCustomDurationActive ? 'text-primary-fixed' : 'text-zinc-500'}">
                Padrão Marrow
              </span>
            </button>

            <div class="col-span-5 flex items-center justify-between p-1.5 bg-surface-container-high rounded border-2 border-black { isCustomDurationActive ? 'ring-2 ring-primary shadow-brutal-sm' : '' }">
              <button
                type="button"
                onclick={selectCustomDuration}
                class="flex flex-col pl-1 text-left flex-1"
              >
                <span class="font-mono text-xs font-bold text-zinc-900 leading-none">{customDurationMin} MIN</span>
                <span class="font-mono text-[9px] text-zinc-500 uppercase mt-0.5">Ajustável</span>
              </button>
              <div class="flex flex-col gap-0.5">
                <button
                  type="button"
                  onclick={incrementCustom}
                  class="w-6 h-4 bg-surface-container hover:bg-zinc-300 border border-black flex items-center justify-center text-[10px] font-mono font-bold"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onclick={decrementCustom}
                  class="w-6 h-4 bg-surface-container hover:bg-zinc-300 border border-black flex items-center justify-center text-[10px] font-mono font-bold"
                >
                  ▼
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Território de Atividade -->
        <div class="mb-4">
          <div class="block font-mono text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
            2. Território de Atividade
          </div>
          <div class="grid grid-cols-2 gap-2 font-mono text-xs">
            <button
              type="button"
              onclick={() => selectedTerritory = 'TRABALHO_PROFUNDO'}
              class="flex items-center gap-2 p-2 border-2 border-black rounded text-left transition-all { selectedTerritory === 'TRABALHO_PROFUNDO' ? 'bg-primary-container text-white shadow-brutal-sm font-bold' : 'bg-surface-container text-zinc-800 hover:bg-surface-container-high' }"
            >
              <span>💻</span>
              <span class="text-[11px] uppercase truncate">Trabalho Profundo</span>
            </button>

            <button
              type="button"
              onclick={() => selectedTerritory = 'ESTUDO_LEITURA'}
              class="flex items-center gap-2 p-2 border-2 border-black rounded text-left transition-all { selectedTerritory === 'ESTUDO_LEITURA' ? 'bg-primary-container text-white shadow-brutal-sm font-bold' : 'bg-surface-container text-zinc-800 hover:bg-surface-container-high' }"
            >
              <span>📖</span>
              <span class="text-[11px] uppercase truncate">Estudo & Leitura</span>
            </button>

            <button
              type="button"
              onclick={() => selectedTerritory = 'CRIACAO_BRUTA'}
              class="flex items-center gap-2 p-2 border-2 border-black rounded text-left transition-all { selectedTerritory === 'CRIACAO_BRUTA' ? 'bg-primary-container text-white shadow-brutal-sm font-bold' : 'bg-surface-container text-zinc-800 hover:bg-surface-container-high' }"
            >
              <span>✏️</span>
              <span class="text-[11px] uppercase truncate">Criação Bruta</span>
            </button>

            <button
              type="button"
              onclick={() => selectedTerritory = 'OFFLINE_TOTAL'}
              class="flex items-center gap-2 p-2 border-2 border-black rounded text-left transition-all { selectedTerritory === 'OFFLINE_TOTAL' ? 'bg-primary-container text-white shadow-brutal-sm font-bold' : 'bg-surface-container text-zinc-800 hover:bg-surface-container-high' }"
            >
              <span>🌲</span>
              <span class="text-[11px] uppercase truncate">Offline Total</span>
            </button>
          </div>
        </div>

        <!-- 3. Registro de Entrega do Bloco -->
        <div class="mb-4">
          <label for="mission-input" class="block font-mono text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
            3. Registro de Entrega da Missão
          </label>
          <div class="bg-surface-container-low p-2.5 border-2 border-black rounded shadow-inner">
            <input
              id="mission-input"
              type="text"
              bind:value={missionText}
              placeholder="Ex.: Refatorar módulo de autenticação sem abrir nenhuma rede social..."
              class="w-full bg-transparent font-body text-sm text-zinc-900 placeholder:text-zinc-500 outline-none"
            />
          </div>
        </div>

        <!-- Escudo do Ganso Switch -->
        <div class="p-3 bg-surface-container-highest rounded border border-black mb-5 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-full bg-secondary text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
              🛡️
            </div>
            <div>
              <p class="font-mono text-xs font-bold text-zinc-900 leading-tight">ESCUDO DO GANSO (ANTI-FEED)</p>
              <p class="font-mono text-[10px] text-zinc-600">Compromisso mental 100% blindado com áudio [HONK!]</p>
            </div>
          </div>
          <button
            type="button"
            onclick={() => shieldEnabled = !shieldEnabled}
            class="px-2.5 py-1 font-mono text-xs font-bold uppercase rounded border border-black shadow-brutal-sm transition-all { shieldEnabled ? 'bg-primary text-white' : 'bg-secondary text-white' }"
          >
            {shieldEnabled ? 'LIGADO' : 'PAUSADO'}
          </button>
        </div>

        <!-- GIANT ACTION CTA BUTTON -->
        <button
          type="button"
          onclick={handleStartSession}
          class="group w-full bg-primary hover:bg-primary-container text-white py-3.5 px-4 rounded-lg border-2 border-black shadow-brutal hover:translate-x-0.5 hover:translate-y-0.5 transition-all flex items-center justify-center gap-3 cursor-pointer"
        >
          <span class="text-xl">⏱️</span>
          <span class="font-headline text-lg sm:text-xl font-extrabold uppercase tracking-tight">
            INICIAR CONCENTRAÇÃO
          </span>
          <span class="font-mono text-xs bg-secondary text-white px-2 py-0.5 rounded font-bold uppercase border border-black/30 shadow-sm">
            [HONK!]
          </span>
        </button>

      </div>
    </section>

    <!-- ==========================================
         PANEL 3: TEMPO EFETIVO RESTANTE (3 COLS)
         ========================================== -->
    <section class="lg:col-span-3 flex flex-col gap-4">
      <div class="relative bg-surface-container-low p-5 rounded-lg border-2 border-black shadow-brutal flex flex-col">
        <div class="absolute -top-3 left-6 w-20 h-5 bg-primary-fixed/80 rotate-2 pointer-events-none border-t border-b border-black/20"></div>

        <h3 class="font-headline text-base font-bold text-primary tracking-tight mb-2">
          TEMPO EFETIVO HOJE
        </h3>

        <!-- Monumental Mono Counter -->
        <div class="bg-surface-bright p-4 rounded border-2 border-black shadow-brutal-sm flex flex-col items-center justify-center text-center my-2">
          <span class="font-mono text-[10px] uppercase font-bold text-secondary tracking-widest">
            FOCO ACUMULADO
          </span>
          <span class="font-mono text-3xl sm:text-4xl font-extrabold text-primary tracking-tight mt-1">
            {$dailyStatsStore.stats.formattedFocusTime}
          </span>
        </div>

        <!-- Receipt Breakdown -->
        <div class="mt-2 space-y-2 bg-surface p-3 rounded border border-black/30 font-mono text-xs">
          <div class="flex items-center justify-between pb-1 border-b border-black/10">
            <span class="text-zinc-600 uppercase">Blocos concluídos</span>
            <span class="font-bold text-primary bg-primary-fixed/50 px-1 rounded">
              {$dailyStatsStore.stats.completedBlocksCount} blocos
            </span>
          </div>

          <div class="flex items-center justify-between pb-1 border-b border-black/10">
            <span class="text-zinc-600 uppercase">Interrupções</span>
            <span class="font-bold text-secondary bg-secondary-fixed/50 px-1 rounded">
              {$dailyStatsStore.stats.interruptedBlocksCount}
            </span>
          </div>

          <div class="flex items-center justify-between pt-1 text-[11px] text-zinc-500">
            <span>Seu tempo, seu osso.</span>
            <span class="font-bold text-primary">100% LOCAL</span>
          </div>
        </div>

      </div>
    </section>

  </div>
</div>
