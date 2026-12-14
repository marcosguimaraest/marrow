<script lang="ts">
  import { onMount, type Snippet } from 'svelte';

  interface Props { title: string; suspended?: boolean; onClose?: () => void; restoreFocus?: () => void; children?: Snippet }
  let { title, suspended = false, onClose, restoreFocus, children }: Props = $props();
  let panel: HTMLElement;
  const instanceId = $props.id();
  const titleId = `${instanceId}-title`;

  onMount(() => {
    const previous = document.activeElement;
    const restore = restoreFocus;
    if (!suspended) panel.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      if (restore) restore();
      else if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  });

  function handleKeydown(event: KeyboardEvent) {
    if (suspended) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose?.(); }
    if (event.key !== 'Tab') return;
    const controls = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'));
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
</script>

<div inert={suspended} aria-hidden={suspended} class="fixed inset-0 z-40 flex items-center justify-center bg-ink-black/40 p-4">
  <div bind:this={panel} role="dialog" aria-modal={suspended ? undefined : true} aria-labelledby={titleId} tabindex="-1" onkeydown={handleKeydown} class="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-marrow bg-surface-bright text-ink-black stamp-border shadow-brutal-lg">
    <header class="flex items-center justify-between gap-4 border-b border-ink-black p-5"><h2 id={titleId} class="font-headline-sm text-headline-sm">{title}</h2><button type="button" aria-label="Fechar painel" class="btn-press rounded-md px-3 py-2 stamp-border hover:bg-surface-container" onclick={() => onClose?.()}>FECHAR</button></header>
    <div data-panel-scroll class="min-h-0 flex-1 overflow-y-auto p-5">{@render children?.()}</div>
  </div>
</div>
