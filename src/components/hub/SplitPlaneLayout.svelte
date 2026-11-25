<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    isDrawerOpen?: boolean;
    drawer?: Snippet;
    children?: Snippet;
  }

  let { isDrawerOpen = false, drawer, children }: Props = $props();
</script>

<div class="split-plane relative flex w-full flex-1 min-h-0 items-center justify-center overflow-hidden py-6">
  <div class="pointer-events-none absolute inset-0 overflow-hidden">
  <svg data-reticle aria-hidden="true" focusable="false" viewBox="0 0 1000 1000" fill="none" class="pointer-events-none absolute left-1/2 top-1/2 w-full max-w-[900px] -translate-x-1/2 -translate-y-1/2 text-ink-black opacity-[0.035]">
    <circle cx="500" cy="500" r="480" stroke="currentColor" stroke-width="2" stroke-dasharray="8 12" />
    <circle cx="500" cy="500" r="360" stroke="currentColor" stroke-width="1.5" />
    <line x1="500" y1="0" x2="500" y2="1000" stroke="currentColor" stroke-dasharray="4 8" />
    <line x1="0" y1="500" x2="1000" y2="500" stroke="currentColor" stroke-dasharray="4 8" />
  </svg>
  </div>

  <div class="stage-inner relative z-10" class:drawer-open={isDrawerOpen}>
    <aside aria-label="Painel de Metas e Marcos" aria-hidden={!isDrawerOpen} inert={!isDrawerOpen} class="planning-plane">
      {@render drawer?.()}
    </aside>
    <section aria-label="Painel Central de Foco" class="clock-plane">
      <div class="clock-content">
        {@render children?.()}
      </div>
    </section>
  </div>
</div>

<style>
  .stage-inner {
    display: grid;
    grid-template-columns: minmax(0, 0fr) minmax(0, 1fr);
    align-items: center;
    gap: 0;
    width: 100%;
    max-width: 72rem;
    height: 100%;
    min-height: 0;
    max-height: 100%;
    transition: grid-template-columns 500ms var(--motion-ease-marrow), gap 500ms var(--motion-ease-marrow);
  }

  .stage-inner.drawer-open {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
    gap: clamp(1rem, 3vw, 3rem);
  }

  .planning-plane {
    display: flex;
    min-width: 0;
    max-width: 28.75rem;
    max-height: 0;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
    transform: translateX(-3rem);
    transition: opacity 500ms var(--motion-ease-marrow), transform 500ms var(--motion-ease-marrow), visibility 0s 500ms;
  }

  .drawer-open .planning-plane {
    height: 100%;
    max-height: 100%;
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateX(0);
    transition-delay: 0s;
  }

  .clock-plane {
    display: flex;
    min-width: 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0.5rem;
  }

  .clock-content { display: contents; }

  @media (min-width: 768px) {
    :global(.hub-screen) .stage-inner {
      grid-template-rows: minmax(0, 1fr);
      align-items: stretch;
    }

    :global(.hub-screen) .planning-plane { min-height: 0; }

    :global(.hub-screen) .clock-plane {
      display: block;
      height: 100%;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
    }

    :global(.hub-screen) .clock-content {
      display: flex;
      min-height: 100%;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
  }

  @media (max-width: 767px) {
    .stage-inner, .stage-inner.drawer-open {
      grid-template-columns: minmax(0, 1fr);
    }

    .planning-plane {
      grid-row: 2;
      max-width: none;
    }

    .drawer-open .planning-plane {
      height: 36rem;
      max-height: 36rem;
    }

    .clock-plane {
      grid-row: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .stage-inner, .planning-plane {
      transition: none;
    }
  }

  @media (min-width: 768px) and (max-height: 850px) {
    .split-plane { padding-block: 0.75rem; }
    .clock-plane { padding: 0; }
  }

  @media (min-width: 768px) and (max-height: 760px) {
    :global(.hub-screen) .split-plane { padding-block: 0.5rem; }
  }
</style>
