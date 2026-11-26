<script lang="ts">
  import { version as packageVersion } from '../../../package.json';
  interface Props {
    shieldEnabled?: boolean;
    version?: string;
    startLabel?: string;
    disabled?: boolean;
    onStartFocus?: () => void;
    onOpenStats?: () => void;
    onNavigate?: (route: string) => void;
  }

  let {
    shieldEnabled = true,
    version = `v${packageVersion}`,
    startLabel = 'INICIAR FOCO',
    disabled = false,
    onStartFocus,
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
      <button
        type="button"
        class="group btn-press flex items-center justify-center gap-3 bg-forest-dark text-on-primary px-6 py-3.5 rounded-marrow border border-ink-black shadow-brutal-sm hover:bg-forest-container transition-all cursor-pointer"
        onclick={(event) => {
          // Ignore the trailing clicks of a multi-click pointer sequence so a
          // double click starts one block instead of also opening concentration.
          if (event.detail > 1) return;
          onStartFocus?.();
        }}
        {disabled}
        aria-label={startLabel}
      >
        <span class="font-label-lg text-label-lg uppercase tracking-wider text-on-primary font-bold">{startLabel}</span>
        <span class="material-symbols-outlined text-xl transition-transform group-hover:translate-x-1">arrow_forward</span>
      </button>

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

    <div class="flex items-center gap-2 pt-0.5">
      <span class="font-label-sm text-label-sm bg-surface-container px-2 py-0.5 rounded-marrow border border-ink-black shadow-brutal-sm text-ink-black font-bold">ESPAÇO</span>
      <span class="font-body-sm text-body-sm text-on-surface-variant font-medium">Iniciar foco rápido</span>
    </div>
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
