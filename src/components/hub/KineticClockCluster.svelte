<script lang="ts">
  interface Props {
    formattedTime?: string;
    modeLabel?: string;
    state?: 'ready' | 'focusing' | 'paused';
    disabled?: boolean;
    busy?: boolean;
    onActivate?: () => void;
    sessionId?: string;
    buttonElement?: HTMLButtonElement;
  }

  let {
    formattedTime = '45:00',
    modeLabel = 'BLOCO PADRÃO',
    state = 'ready',
    disabled = false,
    busy = false,
    onActivate,
    sessionId,
    buttonElement = $bindable(),
  }: Props = $props();

  const descriptionId = $props.id();

  const actionLabels = { ready: 'Iniciar foco', focusing: 'Pausar foco', paused: 'Retomar foco' } as const;
  const cueLabels = { ready: 'CLIQUE PARA INICIAR', focusing: 'CLIQUE PARA PAUSAR', paused: 'CLIQUE PARA RETOMAR' } as const;

  let actionLabel = $derived(actionLabels[state]);
  let cueLabel = $derived(cueLabels[state]);

  // An awaited command sets busy without native disabled, so the button keeps
  // keyboard focus; unavailable controls use native disabled. Guard both, and
  // ignore the trailing clicks of a double/triple click so one pointer
  // sequence cannot start a block and then immediately pause it.
  function activate(event: MouseEvent) {
    if (event.detail > 1) return;
    if (disabled || busy) return;
    onActivate?.();
  }
</script>

<div class="kinetic-clock relative w-64 h-64 md:w-80 md:h-80 flex items-center justify-center mb-6" class:clock-in-session={state !== 'ready'}>
  {#if onActivate}
    <button
      bind:this={buttonElement}
      type="button"
      class="clock-trigger"
      aria-label={actionLabel}
      aria-describedby={descriptionId}
      class:clock-trigger--busy={busy}
      disabled={disabled}
      aria-disabled={busy ? 'true' : undefined}
      onclick={activate}
    >
      {@render dial()}
      <span id={descriptionId} class="sr-only">{formattedTime}, {modeLabel}</span>
      <span class="clock-cue font-label-sm text-label-sm uppercase tracking-widest" aria-hidden="true">{cueLabel}</span>
    </button>
  {:else}
    <div class="clock-trigger clock-trigger--passive">
      {@render dial()}
    </div>
  {/if}
</div>

{#snippet dial()}
  <!-- Subtle Radial Calibration Circles & Kinetic Accents -->
  <svg class="absolute inset-0 w-full h-full pointer-events-none" fill="none" viewBox="0 0 320 320" aria-hidden="true">
    <!-- Outer segmented tick circle: the single animated ring -->
    {#key sessionId}
      <circle
        data-testid="clock-outer-ring"
        class="clock-ring text-ink-black"
        class:clock-ring--active={state === 'focusing'}
        class:clock-ring--paused={state === 'paused'}
        cx="160"
        cy="160"
        opacity="0.65"
        r="148"
        stroke="currentColor"
        stroke-dasharray="3 13"
        stroke-width="1.5"
      ></circle>
    {/key}
    <!-- Secondary forest circle -->
    <circle cx="160" cy="160" r="130" stroke="currentColor" class="text-forest-dark" stroke-dasharray="16 10 4 10" stroke-width="1.5"></circle>
    <!-- Amber Gold accent ring with dashed segments -->
    <circle cx="160" cy="160" opacity="0.85" r="112" stroke="currentColor" class="text-amber-gold" stroke-dasharray="2 12" stroke-width="1.5"></circle>
    <!-- Cardinal Crosshair lines -->
    <line stroke="currentColor" class="text-ink-black" stroke-linecap="square" stroke-width="2" x1="160" x2="160" y1="12" y2="28"></line>
    <line stroke="currentColor" class="text-ink-black" stroke-linecap="square" stroke-width="2" x1="160" x2="160" y1="292" y2="308"></line>
    <line stroke="currentColor" class="text-ink-black" stroke-linecap="square" stroke-width="2" x1="12" x2="28" y1="160" y2="160"></line>
    <line stroke="currentColor" class="text-ink-black" stroke-linecap="square" stroke-width="2" x1="292" x2="308" y1="160" y2="160"></line>
  </svg>

  <!-- Center Dial Face -->
  <div class="clock-face relative w-40 h-40 md:w-48 md:h-48 bg-surface-bright rounded-full border-2 border-ink-black shadow-brutal-lg flex flex-col items-center justify-center z-10">
    <div class="font-metric-display text-metric-display text-ink-black tracking-tight font-bold" data-testid="timer-display">
      {formattedTime}
    </div>
    <span class="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant font-bold mt-1">
      {modeLabel}
    </span>
  </div>
{/snippet}

<style>
  .clock-trigger {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    border-radius: 9999px;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .clock-trigger--passive { cursor: default; }

  .clock-trigger:focus-visible {
    outline: 2px solid var(--color-forest-dark);
    outline-offset: 6px;
  }

  .clock-trigger:disabled,
  .clock-trigger--busy { cursor: not-allowed; }

  .clock-ring {
    transform-box: view-box;
    transform-origin: 160px 160px;
  }

  /* Shared by the focusing and paused classes so Svelte can scope the
     animation-name alongside the keyframes; only play-state varies. */
  .clock-ring--active,
  .clock-ring--paused {
    animation-name: clock-ring-spin;
    animation-duration: 60s;
    animation-timing-function: linear;
    animation-iteration-count: infinite;
    animation-play-state: running;
  }

  .clock-ring--paused { animation-play-state: paused; }

  @keyframes clock-ring-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  .clock-cue {
    position: absolute;
    bottom: 0.25rem;
    left: 50%;
    padding: 0.15rem 0.5rem;
    border-radius: var(--radius-full);
    background: var(--color-surface-bright);
    color: var(--color-forest-dark);
    opacity: 0;
    pointer-events: none;
    transform: translateX(-50%);
    transition: opacity var(--motion-press-duration) ease;
    white-space: nowrap;
  }

  .clock-trigger:not(:disabled):not(.clock-trigger--busy):hover .clock-cue,
  .clock-trigger:not(.clock-trigger--busy):focus-visible .clock-cue {
    opacity: 1;
  }

  @media (prefers-reduced-motion: reduce) {
    .clock-ring { animation: none !important; }
    .clock-cue { transition: none; }
  }

  @media (min-width: 768px) and (max-height: 850px) {
    .kinetic-clock { width: 16rem; height: 16rem; margin-bottom: 0.75rem; }
    .clock-face { width: 10rem; height: 10rem; }
  }

  @media (min-width: 768px) and (max-height: 760px) {
    :global(.hub-screen) .kinetic-clock { width: 13rem; height: 13rem; margin-bottom: 0.5rem; }
    :global(.hub-screen) .clock-face { width: 8.5rem; height: 8.5rem; }
  }

  @media (min-width: 768px) and (760px < height <= 800px) {
    :global(.hub-screen) .clock-in-session { width: 13rem; height: 13rem; margin-bottom: 0.5rem; }
    :global(.hub-screen) .clock-in-session .clock-face { width: 8.5rem; height: 8.5rem; }
  }

  @media (min-width: 768px) and (max-height: 800px) {
    :global(.hub-screen) .clock-in-session .clock-trigger:focus-visible { outline-offset: -2px; }
  }
</style>
