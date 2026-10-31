<script lang="ts">
  import { categoryStore, goalStore, milestoneStore } from '../../stores';
  import type { Goal, GoalType, GoalColorTheme } from '../../domain/goal';
  import { getLocalDateString } from '../../domain/date-utils';

  export let isOpen: boolean = false;
  export let goalToEdit: Goal | null = null;
  export let initialMilestoneId: string | null = null;
  export let onClose: () => void;

  let title: string = '';
  let description: string = '';
  let selectedCategoryId: string = '';
  let selectedType: GoalType = 'FIXED_DAILY';
  let targetMinutes: number = 45;
  let selectedMilestoneId: string | null = null;
  let selectedColorTheme: GoalColorTheme = 'FOREST';
  let isSubmitting: boolean = false;
  let errorMessage: string | null = null;
  let wasOpen: boolean = false;

  function initForm() {
    errorMessage = null;
    isSubmitting = false;
    if (goalToEdit) {
      title = goalToEdit.title;
      description = goalToEdit.description || '';
      selectedCategoryId = goalToEdit.categoryId;
      selectedType = goalToEdit.type;
      targetMinutes = Math.max(5, Math.round(goalToEdit.targetDurationSec / 60));
      selectedMilestoneId = goalToEdit.milestoneId || null;
      selectedColorTheme = goalToEdit.colorTheme || 'FOREST';
    } else {
      title = '';
      description = '';
      selectedType = 'FIXED_DAILY';
      targetMinutes = 45;
      selectedMilestoneId = initialMilestoneId || null;
      selectedColorTheme = 'FOREST';

      if (selectedMilestoneId) {
        const ms = $milestoneStore.milestonesWithProgress.find(m => m.milestone.id === selectedMilestoneId);
        if (ms && ms.milestone.categoryId) {
          selectedCategoryId = ms.milestone.categoryId;
        } else {
          selectedCategoryId = $categoryStore.selectedCategoryId || ($categoryStore.categories[0]?.id ?? '');
        }
      } else {
        selectedCategoryId = $categoryStore.selectedCategoryId || ($categoryStore.categories[0]?.id ?? '');
      }
    }
  }

  $: if (isOpen) {
    if (!wasOpen) {
      initForm();
      wasOpen = true;
    }
  } else {
    wasOpen = false;
  }

  function handleMilestoneSelectChange(event: Event) {
    const target = event.target as HTMLSelectElement;
    const value = target.value;
    selectedMilestoneId = value ? value : null;

    if (selectedMilestoneId) {
      const ms = $milestoneStore.milestonesWithProgress.find(m => m.milestone.id === selectedMilestoneId);
      if (ms && ms.milestone.categoryId) {
        selectedCategoryId = ms.milestone.categoryId;
      }
    }
  }

  const durationPresets = [30, 45, 60, 90, 120];

  async function handleSave() {
    if (!title.trim() || isSubmitting) return;

    isSubmitting = true;
    errorMessage = null;

    try {
      if (goalToEdit) {
        await goalStore.updateGoal(goalToEdit.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          categoryId: selectedCategoryId,
          type: selectedType,
          targetDurationSec: targetMinutes * 60,
          date: selectedType === 'DAILY' ? (goalToEdit.date || getLocalDateString()) : undefined,
          cycleId: selectedType === 'CYCLE' ? (goalToEdit.cycleId || 'cycle_08') : undefined,
          milestoneId: selectedMilestoneId !== null ? selectedMilestoneId : null,
          colorTheme: selectedColorTheme,
        });
      } else {
        await goalStore.createGoal({
          title: title.trim(),
          description: description.trim() || undefined,
          categoryId: selectedCategoryId,
          type: selectedType,
          targetDurationSec: targetMinutes * 60,
          date: selectedType === 'DAILY' ? getLocalDateString() : undefined,
          cycleId: selectedType === 'CYCLE' ? 'cycle_08' : undefined,
          milestoneId: selectedMilestoneId || undefined,
          colorTheme: selectedColorTheme,
        });
      }

      await milestoneStore.refresh();
      title = '';
      description = '';
      wasOpen = false;
      onClose();
    } catch (err) {
      console.error('Falha ao salvar meta:', err);
      errorMessage = 'Não foi possível salvar a meta. Tente novamente.';
    } finally {
      isSubmitting = false;
    }
  }
</script>

{#if isOpen}
  <!-- Backdrop -->
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-black/60 backdrop-blur-xs select-none">
    <!-- Modal Card (Analog Kraft Paper Index Card) -->
    <div class="relative w-full max-w-lg bg-surface-bright rounded-marrow stamp-border-thick brutal-shadow-lg p-6 flex flex-col gap-4 text-on-surface">
      <!-- Washi tape clip -->
      <div class="absolute -top-3.5 left-8 px-4 py-1 washi-tape-amber -rotate-2 rounded-sm pointer-events-none flex items-center justify-center">
        <span class="text-[10px] text-forest-dark font-extrabold uppercase tracking-widest">FICHA DE META</span>
      </div>

      <!-- Header -->
      <div class="flex items-center justify-between pt-1 border-b-2 border-ink-black/15 pb-3">
        <div>
          <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-tight uppercase">
            {goalToEdit ? 'EDITAR META' : 'CRIAR NOVA META'}
          </h2>
          <p class="text-xs text-on-surface-variant font-medium mt-0.5">Caderno de Compromissos Analógicos</p>
        </div>
        <button
          type="button"
          onclick={onClose}
          class="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high stamp-border flex items-center justify-center text-forest-dark btn-press cursor-pointer"
          title="Fechar"
        >
          <span class="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      <!-- Form Content -->
      <div class="space-y-4">
        <!-- 1. Título -->
        <div>
          <label for="goal-title-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            1. Título da Meta *
          </label>
          <input
            id="goal-title-input"
            type="text"
            bind:value={title}
            placeholder="Ex.: Refatorar Arquitetura DataStore..."
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium focus:bg-surface-bright transition-all"
          />
        </div>

        <!-- 2. Descrição / Entrega -->
        <div>
          <label for="goal-desc-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            2. Descrição / Critério de Entrega
          </label>
          <input
            id="goal-desc-input"
            type="text"
            bind:value={description}
            placeholder="Ex.: Schemas validados e 100% dos testes passando..."
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium focus:bg-surface-bright transition-all"
          />
        </div>

        <!-- Vínculo com Milestone (Opcional) -->
        <div>
          <label for="goal-ms-select" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            Milestone Vinculado (Opcional)
          </label>
          <select
            id="goal-ms-select"
            value={selectedMilestoneId ?? ''}
            onchange={handleMilestoneSelectChange}
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black font-medium outline-none focus:bg-surface-bright transition-all"
          >
            <option value="">Nenhum (Meta Avulsa)</option>
            {#each $milestoneStore.milestonesWithProgress.filter(m => m.milestone.status === 'ACTIVE') as m (m.milestone.id)}
              <option value={m.milestone.id}>🎯 {m.milestone.title}</option>
            {/each}
          </select>
        </div>

        <!-- 3. Categoria de Trabalho -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            3. Categoria de Trabalho
          </span>
          <div class="grid grid-cols-2 gap-2">
            {#each $categoryStore.categories as cat (cat.id)}
              <button
                type="button"
                onclick={() => selectedCategoryId = cat.id}
                class="btn-press flex items-center gap-2 p-2 rounded-lg text-left stamp-border transition-all {selectedCategoryId === cat.id ? 'bg-forest-dark text-surface-bright brutal-shadow-sm font-bold' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
              >
                <span class="material-symbols-outlined text-[18px] {selectedCategoryId === cat.id ? 'text-amber-gold' : 'text-forest-dark'}">{cat.icon}</span>
                <span class="text-xs truncate">{cat.name}</span>
              </button>
            {/each}
          </div>
        </div>

        <!-- 4. Tipo de Meta -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            4. Ciclo & Escopo
          </span>
          <div class="grid grid-cols-3 gap-2">
            <button
              type="button"
              onclick={() => selectedType = 'FIXED_DAILY'}
              class="btn-press py-2 px-1 text-center rounded-lg stamp-border transition-all {selectedType === 'FIXED_DAILY' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm font-bold' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="block text-[11px] leading-tight">FIXA DIÁRIA</span>
              <span class="block text-[9px] opacity-75 mt-0.5">Renova todo dia</span>
            </button>

            <button
              type="button"
              onclick={() => selectedType = 'DAILY'}
              class="btn-press py-2 px-1 text-center rounded-lg stamp-border transition-all {selectedType === 'DAILY' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm font-bold' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="block text-[11px] leading-tight">SÓ HOJE</span>
              <span class="block text-[9px] opacity-75 mt-0.5">Meta pontual</span>
            </button>

            <button
              type="button"
              onclick={() => selectedType = 'CYCLE'}
              class="btn-press py-2 px-1 text-center rounded-lg stamp-border transition-all {selectedType === 'CYCLE' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm font-bold' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="block text-[11px] leading-tight">CICLO</span>
              <span class="block text-[9px] opacity-75 mt-0.5">Semanal / Longo</span>
            </button>
          </div>
        </div>

        <!-- 5. Duração Alvo -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            5. Duração Alvo: <span class="text-terracotta font-extrabold">{targetMinutes >= 60 ? `${Math.floor(targetMinutes / 60)}h ${targetMinutes % 60 ? (targetMinutes % 60) + 'm' : ''}` : `${targetMinutes}m`}</span>
          </span>
          <div class="flex items-center gap-1.5 flex-wrap">
            {#each durationPresets as preset}
              <button
                type="button"
                onclick={() => targetMinutes = preset}
                class="btn-press px-3 py-1 rounded-md text-xs stamp-border transition-all {targetMinutes === preset ? 'bg-terracotta text-surface-bright font-bold brutal-shadow-sm' : 'bg-surface-container text-ink-black hover:bg-surface-container-high'}"
              >
                {preset >= 60 ? `${preset / 60}h` : `${preset}m`}
              </button>
            {/each}
            <div class="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onclick={() => targetMinutes = Math.max(10, targetMinutes - 5)}
                class="w-7 h-7 bg-surface-container hover:bg-surface-container-high rounded stamp-border flex items-center justify-center font-bold text-xs"
              >
                -
              </button>
              <button
                type="button"
                onclick={() => targetMinutes = Math.min(480, targetMinutes + 5)}
                class="w-7 h-7 bg-surface-container hover:bg-surface-container-high rounded stamp-border flex items-center justify-center font-bold text-xs"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <!-- 6. Cor da Meta -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            6. Cor da Meta
          </span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onclick={() => selectedColorTheme = 'FOREST'}
              class="btn-press flex items-center gap-2 p-2 rounded-lg text-left stamp-border transition-all {selectedColorTheme === 'FOREST' ? 'bg-forest-dark text-surface-bright brutal-shadow-sm font-bold ring-2 ring-forest-dark' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="w-4 h-4 rounded-full bg-[#13542e] border border-ink-black shrink-0"></span>
              <span class="text-xs truncate">Floresta</span>
            </button>
            <button
              type="button"
              onclick={() => selectedColorTheme = 'AMBER'}
              class="btn-press flex items-center gap-2 p-2 rounded-lg text-left stamp-border transition-all {selectedColorTheme === 'AMBER' ? 'bg-amber-gold text-ink-black brutal-shadow-sm font-bold ring-2 ring-ink-black' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="w-4 h-4 rounded-full bg-[#f2a900] border border-ink-black shrink-0"></span>
              <span class="text-xs truncate">Âmbar</span>
            </button>
            <button
              type="button"
              onclick={() => selectedColorTheme = 'TERRACOTTA'}
              class="btn-press flex items-center gap-2 p-2 rounded-lg text-left stamp-border transition-all {selectedColorTheme === 'TERRACOTTA' ? 'bg-terracotta text-surface-bright brutal-shadow-sm font-bold ring-2 ring-terracotta' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="w-4 h-4 rounded-full bg-[#c04b12] border border-ink-black shrink-0"></span>
              <span class="text-xs truncate">Terracota</span>
            </button>
            <button
              type="button"
              onclick={() => selectedColorTheme = 'INK'}
              class="btn-press flex items-center gap-2 p-2 rounded-lg text-left stamp-border transition-all {selectedColorTheme === 'INK' ? 'bg-ink-black text-surface-bright brutal-shadow-sm font-bold ring-2 ring-ink-black' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="w-4 h-4 rounded-full bg-[#181816] border border-ink-black shrink-0"></span>
              <span class="text-xs truncate">Nanquim</span>
            </button>
          </div>
        </div>
      </div>

      {#if errorMessage}
        <div class="px-3 py-2 rounded-lg bg-terracotta/15 border border-terracotta text-terracotta text-xs font-semibold">
          {errorMessage}
        </div>
      {/if}

      <!-- Actions -->
      <div class="pt-3 border-t-2 border-ink-black/15 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onclick={onClose}
          disabled={isSubmitting}
          class="btn-press px-4 py-2 rounded-lg stamp-border text-xs font-bold uppercase text-on-surface-variant hover:bg-surface-container disabled:opacity-50 cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          onclick={handleSave}
          disabled={!title.trim() || isSubmitting}
          class="btn-press px-5 py-2 rounded-lg bg-forest-dark hover:bg-forest-container disabled:opacity-50 text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
        >
          <span class="material-symbols-outlined text-[16px] text-amber-gold">
            {isSubmitting ? 'hourglass_top' : 'check_circle'}
          </span>
          {isSubmitting ? 'Salvando...' : (goalToEdit ? 'Salvar Alterações' : 'Salvar Meta')}
        </button>
      </div>
    </div>
  </div>
{/if}
