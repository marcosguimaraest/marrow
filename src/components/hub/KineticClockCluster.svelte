<script lang="ts">
  interface Props {
    formattedTime?: string;
    modeLabel?: string;
  }

  let {
    formattedTime = '45:00',
    modeLabel = 'BLOCO PADRÃO',
  }: Props = $props();
</script>

<div class="kinetic-clock relative w-64 h-64 md:w-80 md:h-80 flex items-center justify-center mb-6">
  <!-- Subtle Radial Calibration Circles & Kinetic Accents -->
  <svg class="absolute inset-0 w-full h-full pointer-events-none" fill="none" viewBox="0 0 320 320">
    <!-- Outer segmented tick circle -->
    <circle cx="160" cy="160" opacity="0.65" r="148" stroke="currentColor" class="text-ink-black" stroke-dasharray="3 13" stroke-width="1.5"></circle>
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
</div>

<style>
  @media (min-width: 768px) and (max-height: 850px) {
    .kinetic-clock { width: 16rem; height: 16rem; margin-bottom: 0.75rem; }
    .clock-face { width: 10rem; height: 10rem; }
  }

  @media (min-width: 768px) and (max-height: 760px) {
    :global(.hub-screen) .kinetic-clock { width: 13rem; height: 13rem; margin-bottom: 0.5rem; }
    :global(.hub-screen) .clock-face { width: 8.5rem; height: 8.5rem; }
  }
</style>
