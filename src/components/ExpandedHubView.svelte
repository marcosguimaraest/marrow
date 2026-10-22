<script lang="ts">
  import { onMount } from 'svelte';
  import {
    sessionStore,
    dailyStatsStore,
    windowStore,
    categoryStore,
    goalStore,
    audioService,
  } from '../stores';
  import { formatDurationMinutesSeconds } from '../domain/daily-stats';
  import NewGoalModal from './modals/NewGoalModal.svelte';
  import NewCategoryModal from './modals/NewCategoryModal.svelte';
  import type { GoalFilter } from '../stores/goal-store';
  import type { LifeTerritory } from '../domain/session';

  let selectedDurationMin: number = 45;
  let customDurationMin: number = 30;
  let isCustomDurationActive: boolean = false;
  let missionText: string = '';
  let shieldEnabled: boolean = true;
  let newSubactivityName: string = '';

  let isNewGoalModalOpen: boolean = false;
  let isNewCategoryModalOpen: boolean = false;

  onMount(async () => {
    await categoryStore.init();
    await dailyStatsStore.refresh();
    await goalStore.refresh();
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

  async function handleAddSubactivity() {
    if (!newSubactivityName.trim()) return;
    await categoryStore.createSubactivity(newSubactivityName.trim());
    newSubactivityName = '';
  }

  function mapCategoryToLegacyTerritory(catName: string): LifeTerritory {
    if (catName.includes('DEV') || catName.includes('CÓDIGO')) return 'TRABALHO_PROFUNDO';
    if (catName.includes('ESTUDO') || catName.includes('LEITURA')) return 'ESTUDO_LEITURA';
    if (catName.includes('ESCRITA') || catName.includes('ZINE')) return 'CRIACAO_BRUTA';
    return 'OFFLINE_TOTAL';
  }

  async function handleStartSession() {
    const activeCat = $categoryStore.categories.find(c => c.id === $categoryStore.selectedCategoryId);
    const activeSub = $categoryStore.subactivities.find(s => s.id === $categoryStore.selectedSubactivityId);
    const mission = missionText.trim() || (activeSub ? activeSub.name : (activeCat ? activeCat.name : 'Bloco de Foco Consciente'));

    const legacyTerritory = activeCat ? mapCategoryToLegacyTerritory(activeCat.name) : 'TRABALHO_PROFUNDO';

    await sessionStore.startSession({
      mission,
      territory: legacyTerritory,
      plannedDurationSec: selectedDurationMin * 60,
      shieldEnabled,
      categoryId: $categoryStore.selectedCategoryId,
      subactivityId: $categoryStore.selectedSubactivityId ?? undefined,
      goalId: $goalStore.selectedGoalId ?? undefined,
    });

    windowStore.toActiveSession();
  }

  async function handleResumeInterrupted(sessionId: string) {
    await sessionStore.resumeInterruptedSession(sessionId);
    windowStore.toActiveSession();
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

  $: completedGoalsCount = $goalStore.goalsWithProgress.filter(g => g.progress.isCompleted).length;
  $: activeGoalsCount = $goalStore.goalsWithProgress.filter(g => g.progress.accumulatedSec > 0).length;

  function setGoalFilter(filter: GoalFilter) {
    goalStore.setFilter(filter);
  }

  function toggleGoalSelection(goalId: string) {
    if ($goalStore.selectedGoalId === goalId) {
      goalStore.selectGoal(null);
    } else {
      goalStore.selectGoal(goalId);
      const target = $goalStore.goalsWithProgress.find(g => g.goal.id === goalId);
      if (target && target.goal.categoryId) {
        categoryStore.selectCategory(target.goal.categoryId);
      }
    }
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
        </nav>
      </div>

      <!-- Right Header Actions -->
      <div class="flex items-center gap-3">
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
         PANEL 1: METAS FIXAS & DIÁRIAS (4 COLS)
         ========================================== -->
    <section class="lg:col-span-4 flex flex-col">
      <div class="relative bg-surface-container p-5 rounded-marrow stamp-border-thick brutal-shadow flex flex-col">
        <!-- Washi label badge -->
        <div class="absolute -top-3.5 left-6 px-4 py-1 washi-tape-amber -rotate-2 pointer-events-none rounded-sm flex items-center justify-center">
          <span class="text-[10px] text-forest-dark font-extrabold uppercase tracking-widest">SISTEMA DE METAS</span>
        </div>

        <div class="flex items-center justify-between pb-3 pt-2">
          <div>
            <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-none">METAS DO CICLO</h2>
            <p class="text-xs font-medium text-on-surface-variant mt-1">Fixas &amp; Diárias do Dia</p>
          </div>
          <button
            type="button"
            onclick={() => isNewGoalModalOpen = true}
            class="btn-press flex items-center gap-1 text-[11px] bg-forest-dark hover:bg-forest-container text-surface-bright px-3 py-1.5 rounded-lg stamp-border brutal-shadow-sm font-bold uppercase tracking-wider transition-all cursor-pointer"
          >
            <span class="material-symbols-outlined text-[14px]">add</span>Nova Meta
          </button>
        </div>

        <!-- Filter tabs styled as analog index pills -->
        <div class="flex items-center gap-1 my-3 p-1 bg-surface-dim rounded-lg stamp-border text-center">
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
              <div
                class="relative overflow-hidden rounded-marrow p-3.5 stamp-border brutal-shadow transition-transform hover:-translate-y-0.5 cursor-pointer {item.progress.isCompleted ? 'bg-forest-dark text-surface-bright' : 'bg-surface-bright text-on-surface'} {isSelected ? 'ring-2 ring-terracotta shadow-brutal-terracotta' : ''}"
                onclick={() => toggleGoalSelection(item.goal.id)}
                role="button"
                tabindex="0"
                onkeydown={(e) => { if (e.key === 'Enter') toggleGoalSelection(item.goal.id); }}
              >
                <!-- Amber / Sage Progress Wash for In-Progress Cards -->
                {#if !item.progress.isCompleted && item.progress.percentage > 0}
                  <div
                    class="absolute top-0 bottom-0 left-0 bg-amber-gold/25 pointer-events-none rounded-l-[14px]"
                    style="width: {item.progress.percentage}%;"
                  ></div>
                {/if}

                <div class="relative z-10">
                  <div class="flex items-start justify-between gap-2 mb-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider {item.progress.isCompleted ? 'bg-[#002110] text-primary-fixed-dim' : 'bg-surface-container-highest text-on-surface'}">
                        {cat ? cat.name : 'GERAL'}
                      </span>
                      <span class="text-[10px] px-2 py-0.5 rounded-full font-semibold {item.progress.isCompleted ? 'bg-forest-container text-surface-bright' : 'bg-surface-container text-on-surface'}">
                        {item.goal.type === 'FIXED_DAILY' ? 'FIXA DIÁRIA' : (item.goal.type === 'CYCLE' ? 'CICLO' : 'SÓ HOJE')}
                      </span>
                    </div>

                    <div class="flex items-center gap-1">
                      {#if isSelected}
                        <span class="text-[10px] font-extrabold uppercase bg-terracotta text-surface-bright px-2 py-0.2 rounded-full stamp-border">
                          ALVO ATIVO
                        </span>
                      {/if}
                      {#if item.progress.isCompleted}
                        <div class="w-6 h-6 rounded-full bg-surface-bright text-forest-dark flex items-center justify-center font-bold text-xs stamp-border">
                          ✓
                        </div>
                      {:else}
                        <span class="text-[11px] font-bold {item.progress.percentage > 0 ? 'bg-terracotta text-surface-bright' : 'bg-surface-container text-paper-border'} px-2 py-0.5 rounded-full brutal-shadow-sm">
                          {item.progress.percentage}%
                        </span>
                      {/if}
                    </div>
                  </div>

                  <div>
                    <h4 class="text-[15px] font-bold leading-snug tracking-tight mb-0.5 {item.progress.isCompleted ? 'text-white' : 'text-forest-dark'}">
                      {item.goal.title}
                    </h4>
                    {#if item.goal.description}
                      <p class="text-[11px] {item.progress.isCompleted ? 'text-primary-fixed-dim' : 'text-on-surface-variant'}">
                        {item.goal.description}
                      </p>
                    {/if}
                  </div>

                  <div class="mt-3 pt-2.5 border-t {item.progress.isCompleted ? 'border-forest-container' : 'border-paper-border-variant'} flex items-center justify-between">
                    <div class="flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-[15px] {item.progress.isCompleted ? 'text-primary-fixed' : (item.progress.percentage > 0 ? 'text-terracotta' : 'text-paper-border')}">
                        {item.progress.isCompleted ? 'check_circle' : (item.progress.percentage > 0 ? 'hourglass_top' : 'radio_button_unchecked')}
                      </span>
                      <span class="text-[11px] font-bold uppercase {item.progress.isCompleted ? 'text-surface-bright' : 'text-on-surface-variant'}">
                        {item.progress.statusText}
                      </span>
                    </div>
                    <span class="text-[11px] px-2.5 py-0.5 rounded-md font-bold stamp-border {item.progress.isCompleted ? 'bg-[#002110] text-primary-fixed' : 'bg-surface-container-high text-forest-dark'}">
                      {item.progress.formattedProgress}
                    </span>
                  </div>
                </div>
              </div>
            {/each}
          {/if}
        </div>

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
         PANEL 2: CENTRO DE DISPARO (5 COLS)
         ========================================== -->
    <section class="lg:col-span-5 flex flex-col">
      <div class="relative bg-surface p-5 lg:p-6 rounded-marrow stamp-border-thick brutal-shadow-forest flex flex-col">
        <!-- Washi tape corner clip -->
        <div class="absolute -bottom-2 -left-2 w-28 h-5 washi-tape-amber -rotate-3 rounded-sm pointer-events-none"></div>

        <div class="mb-5">
          <span class="text-[11px] font-bold uppercase tracking-wider text-terracotta">DISPARADOR DE HIPERFOCO</span>
          <h2 class="text-2xl font-extrabold text-forest-dark tracking-tight mt-0.5 leading-tight">COMEÇAR OS TRABALHOS</h2>
        </div>

        <!-- 1. DURATION SELECTOR -->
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

        <!-- 2. DOMAIN / CATEGORY CHIPS -->
        <div class="mb-5">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs text-ink-black font-extrabold uppercase tracking-wider flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px] text-forest-dark">folder_open</span>
              2. CATEGORIA DE TRABALHO
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 mb-3">
            {#each $categoryStore.categories as cat (cat.id)}
              {@const isSelected = $categoryStore.selectedCategoryId === cat.id}
              <button
                type="button"
                onclick={() => categoryStore.selectCategory(cat.id)}
                class="btn-press flex items-center justify-between p-2.5 rounded-marrow stamp-border text-left transition-transform cursor-pointer {isSelected ? 'bg-forest-dark text-surface-bright brutal-shadow -rotate-0.5 font-bold' : 'bg-surface-container text-on-surface brutal-shadow-sm hover:bg-surface-container-high'}"
              >
                <div class="flex items-center gap-2.5">
                  <span class="material-symbols-outlined text-[20px] {isSelected ? 'text-amber-gold' : 'text-forest-dark'}">{cat.icon}</span>
                  <div>
                    <span class="text-xs font-bold tracking-tight block uppercase leading-none">{cat.name}</span>
                  </div>
                </div>
                {#if isSelected}
                  <span class="text-[9px] bg-terracotta text-surface-bright px-2 py-0.5 rounded-full font-bold uppercase stamp-border">ATIVO</span>
                {/if}
              </button>
            {/each}
          </div>

          <!-- Nova Categoria button -->
          <button
            type="button"
            onclick={() => isNewCategoryModalOpen = true}
            class="btn-press w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-surface-container-high hover:bg-surface-container-highest border border-dashed border-ink-black text-ink-black rounded-marrow text-xs font-bold uppercase transition-all brutal-shadow-sm cursor-pointer mb-3"
          >
            <span class="material-symbols-outlined text-[15px]">add</span>Nova Categoria de Trabalho
          </button>

          <!-- Sub-activities compartment -->
          <div class="p-3.5 bg-surface-container rounded-marrow stamp-border brutal-shadow-sm relative overflow-hidden">
            <div class="flex items-center justify-between gap-1.5 mb-2.5">
              <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px] text-terracotta">bookmark</span>
                <span class="text-xs font-bold uppercase text-forest-dark tracking-wide">
                  SUB-ATIVIDADES • [{$categoryStore.categories.find(c => c.id === $categoryStore.selectedCategoryId)?.name || 'CATEGORIA'}]
                </span>
              </div>
            </div>

            <!-- Subactivity chips -->
            <div class="flex flex-wrap gap-1.5 mb-3">
              {#each $categoryStore.subactivities as sub (sub.id)}
                {@const isSubSelected = $categoryStore.selectedSubactivityId === sub.id}
                <button
                  type="button"
                  onclick={() => categoryStore.selectSubactivity(isSubSelected ? null : sub.id)}
                  class="btn-press text-[11px] px-3 py-1 rounded-full font-medium stamp-border transition-all flex items-center gap-1 cursor-pointer {isSubSelected ? 'bg-forest-dark text-surface-bright font-bold -rotate-0.5' : 'bg-surface-bright text-on-surface hover:bg-surface-container-high'}"
                >
                  {#if isSubSelected}
                    <span class="material-symbols-outlined text-[13px] text-primary-fixed">check</span>
                  {/if}
                  <span>{sub.name}</span>
                </button>
              {/each}
            </div>

            <!-- Input inline add subactivity -->
            <div class="flex items-center gap-2 p-1.5 bg-surface-bright rounded-xl border border-dashed border-ink-black">
              <span class="material-symbols-outlined text-[18px] text-forest-dark ml-1">add_circle</span>
              <input
                type="text"
                bind:value={newSubactivityName}
                onkeydown={(e) => { if (e.key === 'Enter') handleAddSubactivity(); }}
                placeholder="Nova sub-atividade (ex: Revisão Mensal)..."
                class="flex-1 bg-transparent text-xs text-on-surface placeholder:text-paper-border outline-none px-1 py-0.5 font-medium"
              />
              <button
                type="button"
                onclick={handleAddSubactivity}
                class="btn-press px-3 py-1 bg-forest-dark text-surface-bright text-[10px] font-bold rounded-lg uppercase tracking-wider stamp-border hover:bg-forest-container transition-all cursor-pointer"
              >
                + Adicionar
              </button>
            </div>
          </div>
        </div>

        <!-- 3. OBJECTIVE / NOTE INPUT -->
        <div class="mb-5">
          <label for="hub-mission-input" class="block text-xs text-ink-black font-extrabold uppercase tracking-wider mb-2">
            3. REGISTRO DE ENTREGA DO BLOCO
          </label>
          <div class="bg-surface-container-low p-3 rounded-marrow stamp-border brutal-shadow-sm">
            <input
              id="hub-mission-input"
              type="text"
              bind:value={missionText}
              placeholder="Ex.: Redigir reflexão semanal sem interrupções e sem alternar abas..."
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
            INICIAR CONCENTRAÇÃO
          </span>
          <span class="text-xs bg-terracotta px-2.5 py-0.5 rounded-full text-surface-bright uppercase font-extrabold tracking-widest stamp-border">
            [HONK!]
          </span>
        </button>
      </div>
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
  onClose={() => isNewGoalModalOpen = false}
/>

<NewCategoryModal
  isOpen={isNewCategoryModalOpen}
  onClose={() => isNewCategoryModalOpen = false}
/>
