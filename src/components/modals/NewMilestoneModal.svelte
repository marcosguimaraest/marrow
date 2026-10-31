<script lang="ts">
  import { categoryStore, milestoneStore } from '../../stores';
  import type { Milestone, MilestoneStatus, MilestoneColorTheme } from '../../domain/milestone';

  export let isOpen: boolean = false;
  export let milestoneToEdit: Milestone | null = null;
  export let onClose: () => void;

  let title: string = '';
  let description: string = '';
  let selectedCategoryId: string | null = null;
  let targetDate: string = '';
  let selectedColorTheme: MilestoneColorTheme = 'FOREST';
  let selectedStatus: MilestoneStatus = 'ACTIVE';
  let isSubmitting: boolean = false;
  let errorMessage: string | null = null;
  let wasOpen: boolean = false;

  function initForm() {
    errorMessage = null;
    isSubmitting = false;
    if (milestoneToEdit) {
      title = milestoneToEdit.title;
      description = milestoneToEdit.description || '';
      selectedCategoryId = milestoneToEdit.categoryId || null;
      targetDate = milestoneToEdit.targetDate || '';
      selectedColorTheme = milestoneToEdit.colorTheme || 'FOREST';
      selectedStatus = milestoneToEdit.status;
    } else {
      title = '';
      description = '';
      selectedCategoryId = $categoryStore.selectedCategoryId || null;
      targetDate = '';
      selectedColorTheme = 'FOREST';
      selectedStatus = 'ACTIVE';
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

  async function handleSave() {
    if (!title.trim() || isSubmitting) return;

    isSubmitting = true;
    errorMessage = null;

    try {
      if (milestoneToEdit) {
        await milestoneStore.updateMilestone(milestoneToEdit.id, {
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          categoryId: selectedCategoryId ?? null,
          targetDate: targetDate.trim() ? targetDate.trim() : null,
          colorTheme: selectedColorTheme,
          status: selectedStatus,
        });
      } else {
        await milestoneStore.createMilestone({
          title: title.trim(),
          description: description.trim() || undefined,
          categoryId: selectedCategoryId || undefined,
          targetDate: targetDate.trim() || undefined,
          colorTheme: selectedColorTheme,
        });
      }

      title = '';
      description = '';
      targetDate = '';
      wasOpen = false;
      onClose();
    } catch (err) {
      console.error('Falha ao salvar milestone:', err);
      errorMessage = 'Não foi possível salvar o marco. Tente novamente.';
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
      <div class="absolute -top-3.5 left-8 px-4 py-1 washi-tape-terracotta -rotate-2 rounded-sm pointer-events-none flex items-center justify-center">
        <span class="text-[10px] text-surface-bright font-extrabold uppercase tracking-widest">FICHA DE MARCO</span>
      </div>

      <!-- Header -->
      <div class="flex items-center justify-between pt-1 border-b-2 border-ink-black/15 pb-3">
        <div>
          <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-tight uppercase">
            {milestoneToEdit ? 'EDITAR MILESTONE' : 'CRIAR NOVO MILESTONE'}
          </h2>
          <p class="text-xs text-on-surface-variant font-medium mt-0.5">Grandes Entregas & Projetos Conscientes</p>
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
        <!-- 1. Título do Marco -->
        <div>
          <label for="ms-title-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            1. Título do Milestone *
          </label>
          <input
            id="ms-title-input"
            type="text"
            bind:value={title}
            placeholder="Ex.: Ler Livro 'Deep Work', Lançar Projeto X..."
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium focus:bg-surface-bright transition-all"
          />
        </div>

        <!-- 2. Descrição -->
        <div>
          <label for="ms-desc-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            2. Descrição / Objetivo Geral
          </label>
          <input
            id="ms-desc-input"
            type="text"
            bind:value={description}
            placeholder="Ex.: Leitura aprofundada com fichamento de cada capítulo..."
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium focus:bg-surface-bright transition-all"
          />
        </div>

        <!-- 3. Categoria Principal (Opcional) -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            3. Território / Categoria Principal (Opcional)
          </span>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              onclick={() => selectedCategoryId = null}
              class="btn-press flex items-center gap-2 p-2 rounded-lg text-left stamp-border transition-all {selectedCategoryId === null ? 'bg-forest-dark text-surface-bright brutal-shadow-sm font-bold' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
            >
              <span class="material-symbols-outlined text-[18px] {selectedCategoryId === null ? 'text-amber-gold' : 'text-forest-dark'}">layers_clear</span>
              <span class="text-xs truncate">Nenhuma (Geral)</span>
            </button>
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

        <!-- 4. Data Alvo / Prazo (Opcional) -->
        <div>
          <label for="ms-target-date" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            4. Data Alvo / Prazo (Opcional)
          </label>
          <input
            id="ms-target-date"
            type="date"
            bind:value={targetDate}
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black outline-none font-medium focus:bg-surface-bright transition-all"
          />
        </div>

        <!-- 5. Paleta de Cor Recomendada -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1.5">
            5. Paleta de Cor Recomendada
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

        <!-- 5. Estado do Milestone (apenas na edição) -->
        {#if milestoneToEdit}
          <div>
            <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
              5. Estado do Ciclo de Vida
            </span>
            <div class="grid grid-cols-4 gap-2">
              <button
                type="button"
                onclick={() => selectedStatus = 'ACTIVE'}
                class="btn-press py-2 text-center rounded-lg stamp-border text-xs transition-all {selectedStatus === 'ACTIVE' ? 'bg-forest-dark text-surface-bright font-bold brutal-shadow-sm' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
              >
                ATIVO
              </button>
              <button
                type="button"
                onclick={() => selectedStatus = 'COMPLETED'}
                class="btn-press py-2 text-center rounded-lg stamp-border text-xs transition-all {selectedStatus === 'COMPLETED' ? 'bg-terracotta text-surface-bright font-bold brutal-shadow-sm' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
              >
                CONCLUÍDO
              </button>
              <button
                type="button"
                onclick={() => selectedStatus = 'ARCHIVED'}
                class="btn-press py-2 text-center rounded-lg stamp-border text-xs transition-all {selectedStatus === 'ARCHIVED' ? 'bg-forest-container text-surface-bright font-bold brutal-shadow-sm' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
              >
                ARQUIVADO
              </button>
              <button
                type="button"
                onclick={() => selectedStatus = 'ABANDONED'}
                class="btn-press py-2 text-center rounded-lg stamp-border text-xs transition-all {selectedStatus === 'ABANDONED' ? 'bg-ink-black text-surface-bright font-bold brutal-shadow-sm' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}"
              >
                ABANDONADO
              </button>
            </div>
            <p class="text-[10px] text-terracotta font-medium mt-1">
              * Alterar o estado do Milestone cascateará o mesmo estado para todas as metas vinculadas.
            </p>
          </div>
        {/if}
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
          {isSubmitting ? 'Salvando...' : (milestoneToEdit ? 'Salvar Alterações' : 'Salvar Milestone')}
        </button>
      </div>
    </div>
  </div>
{/if}