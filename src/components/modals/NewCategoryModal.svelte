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
  let stage: 'identity' | 'icon' = 'identity';

  function initForm() {
    errorMessage = null;
    isSubmitting = false;
    stage = 'identity';
    if (categoryToEdit) {
      name = categoryToEdit.name;
      selectedIcon = categoryToEdit.icon;
    } else {
      name = '';
      selectedIcon = 'folder';
    }
  }

  function continueToIconSelection() {
    if (!name.trim()) return;
    stage = 'icon';
  }

  function returnToIdentity() {
    stage = 'identity';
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
    if (stage !== 'icon' || !name.trim() || isSubmitting) return;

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
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-black/60 backdrop-blur-xs select-none">
    <div class="w-full max-w-md bg-surface-bright rounded-marrow stamp-border-thick brutal-shadow-lg p-6 flex flex-col gap-4 text-on-surface">
      <div class="flex items-center justify-between border-b-2 border-ink-black/15 pb-3">
        <div>
          <p class="text-xs font-bold uppercase tracking-wider text-terracotta">{stage === 'identity' ? 'ETAPA 1 DE 2 · IDENTIDADE' : 'ETAPA 2 DE 2 · ÍCONE'}</p>
          <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-tight uppercase">{categoryToEdit ? 'EDITAR CATEGORIA' : 'NOVA CATEGORIA'}</h2>
          <p class="text-xs text-on-surface-variant font-medium mt-0.5">{stage === 'identity' ? 'Dê um nome ao seu território de foco' : 'Escolha um ícone para identificar a categoria'}</p>
        </div>
        <button type="button" onclick={onClose} aria-label="Fechar categoria" class="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high stamp-border flex items-center justify-center text-forest-dark btn-press cursor-pointer" title="Fechar">
          <span class="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      {#if stage === 'identity'}
        <div>
          <label for="cat-name-input" class="block text-xs font-bold uppercase tracking-wider text-forest-dark mb-1">Nome da Categoria *</label>
          <input id="cat-name-input" type="text" bind:value={name} placeholder="Ex.: DESIGN & UI, PODCAST, PESQUISA..." class="w-full bg-surface-container-low p-3 rounded-lg stamp-border text-sm text-ink-black placeholder:text-paper-border outline-none font-medium focus:bg-surface-bright uppercase transition-all" />
        </div>
      {:else}
        <section aria-label="Ícones da categoria">
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm font-bold text-ink-black">{name.trim()}</span>
            <span class="text-xs text-on-surface-variant">15 opções</span>
          </div>
          <div class="grid grid-cols-5 gap-2">
            {#each iconOptions as icon}
              <button type="button" data-category-icon={icon} aria-label={icon} aria-pressed={selectedIcon === icon} onclick={() => selectedIcon = icon} class="btn-press min-h-11 p-2.5 rounded-lg stamp-border flex items-center justify-center transition-all cursor-pointer {selectedIcon === icon ? 'bg-forest-dark text-amber-gold brutal-shadow-sm' : 'bg-surface-container text-forest-dark hover:bg-surface-container-high'}">
                <span class="material-symbols-outlined text-[20px]">{icon}</span>
              </button>
            {/each}
          </div>
        </section>
      {/if}

      {#if errorMessage}
        <div role="alert" class="px-3 py-2 rounded-lg bg-terracotta/15 border border-terracotta text-terracotta text-xs font-semibold">{errorMessage}</div>
      {/if}

      <div data-testid="category-form-actions" class="pt-3 border-t-2 border-ink-black/15 flex items-center justify-end gap-2.5">
        {#if stage === 'icon'}
          <button type="button" onclick={returnToIdentity} disabled={isSubmitting} class="btn-press px-4 py-2 rounded-lg stamp-border text-xs font-bold uppercase text-on-surface-variant hover:bg-surface-container disabled:opacity-50 cursor-pointer">Voltar</button>
        {/if}
        <button type="button" onclick={onClose} disabled={isSubmitting} class="btn-press px-4 py-2 rounded-lg stamp-border text-xs font-bold uppercase text-on-surface-variant hover:bg-surface-container disabled:opacity-50 cursor-pointer">Cancelar</button>
        {#if stage === 'identity'}
          <button type="button" onclick={continueToIconSelection} disabled={!name.trim() || isSubmitting} class="btn-press px-5 py-2 rounded-lg bg-forest-dark hover:bg-forest-container disabled:opacity-50 text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer">Escolher ícone <span class="material-symbols-outlined text-[16px] text-amber-gold">arrow_forward</span></button>
        {:else}
          <button type="button" onclick={handleSave} disabled={!name.trim() || isSubmitting} class="btn-press px-5 py-2 rounded-lg bg-forest-dark hover:bg-forest-container disabled:opacity-50 text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer">
            <span class="material-symbols-outlined text-[16px] text-amber-gold">{isSubmitting ? 'hourglass_top' : (categoryToEdit ? 'check_circle' : 'add_circle')}</span>
            {isSubmitting ? 'Salvando...' : (categoryToEdit ? 'Salvar Alterações' : 'Salvar Categoria')}
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
