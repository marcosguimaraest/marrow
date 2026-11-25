<script lang="ts">
  interface Props {
    isDrawerOpen?: boolean;
    goalsCount?: number;
    drawerId?: string;
    onToggleDrawer?: () => void;
  }

  let {
    isDrawerOpen = false,
    goalsCount = 0,
    drawerId,
    onToggleDrawer,
  }: Props = $props();
</script>

<div class="flex flex-col items-center max-w-xl px-4 text-center">
  <!-- Toggle Button for Split-Plane Goals Drawer -->
  <button
    type="button"
    class="btn-press inline-flex items-center gap-2 mb-3 px-4 py-1.5 rounded-full border border-ink-black shadow-brutal-sm transition-all cursor-pointer font-label-md text-label-md font-bold uppercase tracking-wider text-ink-black {isDrawerOpen ? 'bg-surface-container-high' : 'bg-surface-bright hover:bg-surface-container'}"
    onclick={() => onToggleDrawer?.()}
    aria-expanded={isDrawerOpen}
    aria-controls={drawerId}
  >
    {#if isDrawerOpen}
      <span>✕</span>
      <span>OCULTAR METAS & MARCOS</span>
    {:else}
      <span>🚩</span>
      <span>METAS & MARCOS ({goalsCount})</span>
    {/if}
  </button>

  <!-- Monumental MARROW Title -->
  <h1 class="font-headline-xl text-headline-xl text-ink-black tracking-tight leading-none uppercase mb-3 text-center font-bold">
    MARROW
  </h1>

  <!-- Manifesto Statement -->
  <p class="font-body-lg text-body-lg text-on-surface max-w-xl font-medium tracking-tight text-center">
    Sua atenção é o osso. <span class="text-terracotta font-semibold">Não entregue aos algoritmos.</span>
  </p>
</div>

<style>
  @media (min-width: 768px) and (max-height: 850px) {
    h1 {
      font-family: var(--font-headline-lg);
      font-size: var(--text-headline-lg);
      margin-bottom: 0.5rem;
    }
    button { margin-bottom: 0.5rem; }
  }

  @media (min-width: 768px) and (max-height: 760px) {
    :global(.hub-screen) h1 { margin-bottom: 0.25rem; }
    :global(.hub-screen) button { margin-bottom: 0.35rem; }
    :global(.hub-screen) p { line-height: 1.25; }
  }
</style>
