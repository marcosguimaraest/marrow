<script lang="ts">
  import { categoryStore } from '../../stores';
  import type { Category } from '../../domain/category';

  export let isOpen: boolean = false;
  export let categoryToEdit: Category | null = null;
  export let onClose: () => void;

  let name: string = '';
  let selectedIcon: string = 'folder';
  let isSubmitting: boolean = false;
  let errorMessage: string | null = null;
  let wasOpen: boolean = false;

  function initForm() {
    errorMessage = null;
    isSubmitting = false;
    if (categoryToEdit) {
      name = categoryToEdit.name;
      selectedIcon = categoryToEdit.icon;
    } else {
      name = '';
      selectedIcon = 'folder';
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

  const iconOptions = [
    'folder',
    'terminal',
    'code',
    'auto_stories',
    'menu_book',
    'history_edu',
    'brush',
    'palette',
    'headphones',
    'psychology',
    'fitness_center',
    'construction',
    'biotech',
    'science',
    'edit_note',
  ];

  async function handleSave() {
    if (!name.trim() || isSubmitting) return;

    isSubmitting = true;
    errorMessage = null;

    try {
      if (categoryToEdit) {
        await categoryStore.updateCategory(categoryToEdit.id, {
          name: name.trim(),
          icon: selectedIcon,
        });
      } else {
        await categoryStore.createCategory({
          name: name.trim(),
          icon: selectedIcon,
        });
      }

      name = '';
      wasOpen = false;
      onClose();
    } catch (err) {
      console.error('Falha ao salvar categoria:', err);
      errorMessage = 'Não foi possível salvar a categoria. Tente novamente.';
    } finally {
      isSubmitting = false;
    }
  }
</script>

{#if isOpen}
  <!-- Backdrop -->
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-black/60 backdrop-blur-xs select-none">
    <div class="relative w-full max-w-md bg-surface-bright rounded-marrow stamp-border-thick brutal-shadow-lg p-6 flex flex-col gap-4 text-on-surface">
      <!-- Washi tape clip -->
      <div class="absolute -top-3.5 left-8 px-4 py-1 washi-tape-terracotta rotate-1 rounded-sm pointer-events-none flex items-center justify-center">
        <span class="text-[10px] text-surface-bright font-extrabold uppercase tracking-widest">CATEGORIA</span>
      </div>

      <!-- Header -->
      <div class="flex items-center justify-between pt-1 border-b-2 border-ink-black/15 pb-3">
        <div>
          <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-tight uppercase">
            {categoryToEdit ? 'EDITAR CATEGORIA' : 'NOVA CATEGORIA'}
          </h2>
          <p class="text-xs text-on-surface-variant font-medium mt-0.5">Território de Trabalho Consciente</p>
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
        <!-- 1. Nome -->
        <div>
          <label for="cat-name-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            Nome da Categoria *
          </label>
          <input
            id="cat-name-input"
            type="text"
            bind:value={name}
            placeholder="Ex.: DESIGN & UI, PODCAST, PESQUISA..."
            class="w-full bg-surface-container-low p-2.5 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium focus:bg-surface-bright uppercase transition-all"
          />
        </div>

        <!-- 2. Ícone -->
        <div>
          <span class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">
            Selecione um Ícone
          </span>
          <div class="grid grid-cols-5 gap-2">
            {#each iconOptions as icon}
              <button
                type="button"
                onclick={() => selectedIcon = icon}
                class="btn-press p-2.5 rounded-lg stamp-border flex items-center justify-center transition-all cursor-pointer {selectedIcon === icon ? 'bg-forest-dark text-amber-gold brutal-shadow-sm' : 'bg-surface-container text-forest-dark hover:bg-surface-container-high'}"
              >
                <span class="material-symbols-outlined text-[20px]">{icon}</span>
              </button>
            {/each}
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
          disabled={!name.trim() || isSubmitting}
          class="btn-press px-5 py-2 rounded-lg bg-forest-dark hover:bg-forest-container disabled:opacity-50 text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
        >
          <span class="material-symbols-outlined text-[16px] text-amber-gold">
            {isSubmitting ? 'hourglass_top' : (categoryToEdit ? 'check_circle' : 'add_circle')}
          </span>
          {isSubmitting ? 'Salvando...' : (categoryToEdit ? 'Salvar Alterações' : 'Criar Categoria')}
        </button>
      </div>
    </div>
  </div>
{/if}
