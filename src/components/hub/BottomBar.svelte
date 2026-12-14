<script lang="ts">
  import { version as packageVersion } from '../../../package.json';
  interface Props {
    shieldEnabled?: boolean;
    version?: string;
    actionLabel?: string | null;
    actionIcon?: string;
    disabled?: boolean;
    showStartShortcut?: boolean;
    onAction?: (event: MouseEvent) => void;
    onOpenStats?: () => void;
    onNavigate?: (route: string) => void;
  }

  let {
    shieldEnabled = true,
    version = `v${packageVersion}`,
    actionLabel = 'INICIAR FOCO',
    actionIcon = 'arrow_forward',
    disabled = false,
    showStartShortcut = true,
    onAction,
    onOpenStats,
    onNavigate,
  }: Props = $props();

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'DASHBOARD' },
    { id: 'ciclos', label: 'CICLOS' },
    { id: 'historico', label: 'HISTÓRICO' },
    { id: 'ajustes', label: 'AJUSTES' },
  ] as const;
</script>

<footer class="relative z-30 flex shrink-0 flex-col lg:flex-row items-stretch lg:items-end justify-between gap-6 w-full pt-2">
  <!-- Bottom-Left: Launch Action & Auxiliary Controls -->
  <div class="flex flex-col gap-3">
    <!-- Action Cluster -->
    <div class="flex flex-wrap items-center gap-3">
      {#if actionLabel}
        <button
          type="button"
          class="group btn-press flex items-center justify-center gap-3 bg-forest-dark text-on-primary px-6 py-3.5 rounded-marrow border border-ink-black shadow-brutal-sm hover:bg-forest-container transition-all cursor-pointer"
          onclick={(event) => {
            // A trailing click must not activate the action shown after start.
            if (event.detail > 1) return;
            onAction?.(event);
          }}
          {disabled}
          aria-label={actionLabel}
        >
          <span class="font-label-lg text-label-lg uppercase tracking-wider text-on-primary font-bold">{actionLabel}</span>
          <span aria-hidden="true" class="material-symbols-outlined text-xl transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">{actionIcon}</span>
        </button>
      {/if}

      <button
        type="button"
        class="btn-press flex items-center justify-center gap-2 bg-surface-bright text-ink-black px-5 py-3.5 rounded-marrow border border-ink-black shadow-brutal-sm hover:bg-surface-container-low transition-all cursor-pointer"
        onclick={() => onOpenStats?.()}
      >
        <span class="font-label-lg text-label-lg uppercase tracking-wider font-bold">ESTATÍSTICAS</span>
        <span class="material-symbols-outlined text-lg">insights</span>
      </button>
    </div>

    <!-- Navigation Strip -->
    <nav aria-label="Menu Peripheral" class="flex items-center flex-wrap bg-surface-bright border border-ink-black rounded-marrow shadow-brutal-sm p-1 w-fit divide-x divide-ink-black">
      {#each NAV_ITEMS as item}
        <button
          type="button"
          class="px-3 py-1.5 font-label-md text-label-md uppercase text-ink-black hover:bg-surface-container font-semibold transition-colors cursor-pointer"
          onclick={() => onNavigate?.(item.id)}
        >
          {item.label}
        </button>
      {/each}
    </nav>

    {#if showStartShortcut}
      <div class="flex items-center gap-2 pt-0.5">
        <span class="font-label-sm text-label-sm bg-surface-container px-2 py-0.5 rounded-marrow border border-ink-black shadow-brutal-sm text-ink-black font-bold">ESPAÇO</span>
        <span class="font-body-sm text-body-sm text-on-surface-variant font-medium">Iniciar foco rápido</span>
      </div>
    {/if}
  </div>

  <!-- Bottom-Right: System Status & Shield -->
  <div class="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-2.5">
    {#if shieldEnabled}
      <div class="flex items-center gap-2 bg-secondary-fixed border border-ink-black px-3.5 py-1.5 rounded-marrow shadow-brutal-sm">
        <span class="material-symbols-outlined text-terracotta text-sm">shield</span>
        <span class="font-label-md text-label-md text-terracotta uppercase font-bold tracking-wide">ESCUDO ATIVO</span>
      </div>
    {/if}

    <div class="flex items-center gap-3 bg-surface-bright border border-ink-black px-3.5 py-1.5 rounded-marrow shadow-brutal-sm">
      <span class="font-label-sm text-label-sm text-ink-black uppercase font-bold">MARROW</span>
      <span class="font-label-sm text-label-sm text-on-surface-variant uppercase font-semibold">{version}</span>
    </div>
  </div>
</footer>

<style>
  @media (prefers-reduced-motion: reduce) {
    button.group:active { transform: none; }
  }
</style>
