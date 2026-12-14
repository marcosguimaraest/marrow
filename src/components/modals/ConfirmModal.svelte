<script lang="ts">
  export let isOpen: boolean = false;
  export let title: string = 'CONFIRMAR AÇÃO';
  export let subtitle: string = 'Aviso do Sistema';
  export let message: string = '';
  export let confirmText: string = 'Confirmar';
  export let cancelText: string = 'Cancelar';
  export let isAlertOnly: boolean = false;
  export let isDestructive: boolean = false;
  export let onConfirm: () => void = () => {};
  export let onClose: () => void;
</script>

{#if isOpen}
  <!-- Backdrop -->
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-black/60 backdrop-blur-xs select-none">
    <div class="relative w-full max-w-md bg-surface-bright rounded-marrow stamp-border-thick brutal-shadow-lg p-6 flex flex-col gap-4 text-on-surface">
      <!-- Washi tape clip -->
      <div class="absolute -top-3.5 left-8 px-4 py-1 {isDestructive ? 'washi-tape-terracotta' : 'washi-tape-amber'} -rotate-1 rounded-sm pointer-events-none flex items-center justify-center">
        <span class="text-[10px] {isDestructive ? 'text-surface-bright' : 'text-forest-dark'} font-extrabold uppercase tracking-widest">
          {isDestructive ? 'ATENÇÃO' : 'AVISO'}
        </span>
      </div>

      <!-- Header -->
      <div class="flex items-center justify-between pt-1 border-b-2 border-ink-black/15 pb-3">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-[24px] {isDestructive ? 'text-terracotta' : 'text-forest-dark'}">
            {isDestructive ? 'warning' : 'info'}
          </span>
          <div>
            <h2 class="text-xl font-bold text-forest-dark tracking-tight leading-tight uppercase">{title}</h2>
            <p class="text-xs text-on-surface-variant font-medium mt-0.5">{subtitle}</p>
          </div>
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

      <!-- Content -->
      <div class="py-2">
        <p class="text-sm font-medium text-ink-black leading-relaxed whitespace-pre-line">
          {message}
        </p>
        <slot />
      </div>

      <!-- Actions -->
      <div class="pt-3 border-t-2 border-ink-black/15 flex items-center justify-end gap-2.5">
        {#if !isAlertOnly}
          <button
            type="button"
            onclick={onClose}
            class="btn-press px-4 py-2 rounded-lg stamp-border text-xs font-bold uppercase text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onclick={async () => {
              try {
                await onConfirm();
              } finally {
                onClose();
              }
            }}
            class="btn-press px-5 py-2 rounded-lg {isDestructive ? 'bg-terracotta hover:bg-terracotta-dark' : 'bg-forest-dark hover:bg-forest-container'} text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <span class="material-symbols-outlined text-[16px]">{isDestructive ? 'delete' : 'check'}</span>
            {confirmText}
          </button>
        {:else}
          <button
            type="button"
            onclick={onClose}
            class="btn-press px-5 py-2 rounded-lg bg-forest-dark hover:bg-forest-container text-surface-bright stamp-border brutal-shadow text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <span class="material-symbols-outlined text-[16px]">check</span>
            Entendido
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
