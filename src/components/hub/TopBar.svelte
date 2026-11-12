<script lang="ts">
  interface Props {
    availableTimeFormatted?: string;
    selectedDurationMin?: number;
    isMuted?: boolean;
    statusLabel?: string;
    durationLocked?: boolean;
    onSelectDuration?: (mins: number) => void;
    onToggleAudio?: () => void;
  }

  let {
    availableTimeFormatted = '06h 00m RESTANTES',
    selectedDurationMin = 45,
    isMuted = false,
    statusLabel = 'PRONTO',
    durationLocked = false,
    onSelectDuration,
    onToggleAudio,
  }: Props = $props();

  const PRESETS = [25, 45, 90] as const;
</script>

<header class="relative z-30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full">
  <!-- Top-Left: Identity & Status -->
  <div class="flex flex-wrap items-center gap-3">
    <div class="flex items-center gap-2.5 bg-surface-bright px-3.5 py-1.5 rounded-marrow border border-ink-black shadow-brutal-sm">
      <span class="font-headline-sm text-headline-sm uppercase tracking-tight text-ink-black font-bold">MARROW</span>
    </div>
    <div class="flex items-center gap-2 bg-surface-bright px-3 py-1.5 rounded-full border border-ink-black shadow-brutal-sm">
      <span class="font-label-md text-label-md text-forest-dark uppercase tracking-wider font-bold">{statusLabel}</span>
    </div>
    <button
      type="button"
      class="btn-press flex items-center justify-center w-9 h-9 bg-surface-bright rounded-marrow border border-ink-black shadow-brutal-sm hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
      onclick={() => onToggleAudio?.()}
      title={isMuted ? 'Ativar som' : 'Silenciar som'}
      aria-pressed={isMuted}
    >
      <span class="material-symbols-outlined text-ink-black text-lg">
        {isMuted ? 'volume_off' : 'graphic_eq'}
      </span>
    </button>
  </div>

  <!-- Top-Right: Telemetry & Energy Snapshot -->
  <div class="bg-surface-bright p-3 rounded-marrow border border-ink-black shadow-brutal-sm w-full md:w-auto">
    <div class="flex items-center justify-between gap-6 pb-2 mb-2 border-b border-surface-container-high px-1">
      <span class="font-label-sm text-label-sm text-on-surface-variant font-bold uppercase tracking-wider">SALDO DISPONÍVEL</span>
      <span class="font-label-lg text-label-lg text-forest-dark font-bold tracking-tight">{availableTimeFormatted}</span>
    </div>
    <!-- Mode Selectors -->
    <div aria-label="Modo de Foco" class="grid grid-cols-3 gap-1.5" role="group">
      {#each PRESETS as mins}
        {@const isActive = selectedDurationMin === mins}
        <button
          type="button"
          disabled={durationLocked}
          aria-pressed={isActive}
          class="mode-btn btn-press px-2.5 py-1 text-center font-label-md text-label-md uppercase transition-all cursor-pointer border border-ink-black rounded-md shadow-brutal-sm {isActive ? 'bg-forest-dark text-on-primary font-bold' : 'bg-surface-bright text-ink-black font-semibold hover:bg-surface-container'}"
          onclick={() => onSelectDuration?.(mins)}
        >
          {mins} MIN
        </button>
      {/each}
    </div>
  </div>
</header>
