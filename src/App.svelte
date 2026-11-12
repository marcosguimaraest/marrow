<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import './app.css';
  import { windowStore } from './stores';
  import ExpandedHubView from './components/ExpandedHubView.svelte';
  import ActiveSessionView from './components/ActiveSessionView.svelte';

  let isPreview = $state(import.meta.env.DEV && window.location.hash === '#preview');
  let Preview = $state<Component | null>(null);
  let loadingPreview = $state(false);
  let previewError = $state(false);
  let mounted = false;
  let loadVersion = 0;
  const hubHref = `${window.location.pathname}${window.location.search}#`;

  async function loadPreview() {
    if (!import.meta.env.DEV) return;
    const version = ++loadVersion;
    loadingPreview = true;
    previewError = false;
    try {
      const module = await import('./components/preview/ComponentPreview.svelte');
      if (mounted && isPreview && version === loadVersion) Preview = module.default;
    } catch {
      if (mounted && isPreview && version === loadVersion) previewError = true;
    } finally {
      if (mounted && version === loadVersion) loadingPreview = false;
    }
  }

  function syncPreviewRoute() {
    const requested = window.location.hash === '#preview';
    if (isPreview === requested && (!requested || Preview || loadingPreview || previewError)) return;
    isPreview = requested;
    loadVersion += 1;
    loadingPreview = false;
    previewError = false;
    if (isPreview && !Preview) void loadPreview();
  }

  function handlePreviewShortcut(event: KeyboardEvent) {
    if (!import.meta.env.DEV || event.defaultPrevented || event.repeat || !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 'p') return;
    event.preventDefault();
    window.location.hash = isPreview ? '' : 'preview';
    syncPreviewRoute();
  }

  onMount(() => {
    if (!import.meta.env.DEV) return;
    mounted = true;
    syncPreviewRoute();
    window.addEventListener('hashchange', syncPreviewRoute);
    window.addEventListener('keydown', handlePreviewShortcut);
    return () => {
      mounted = false;
      loadVersion += 1;
      window.removeEventListener('hashchange', syncPreviewRoute);
      window.removeEventListener('keydown', handlePreviewShortcut);
    };
  });
</script>

<div class="min-h-screen bg-surface text-on-surface">
  {#if import.meta.env.DEV && isPreview}
    {#if Preview}
      <Preview />
    {:else}
      <main aria-label="Prévia de componentes" class="mx-auto flex max-w-xl flex-col gap-4 p-8">
        {#if previewError}
          <p role="alert">Não foi possível carregar a prévia de componentes.</p>
          <button type="button" class="btn-press rounded-marrow bg-surface-bright p-3 stamp-border" onclick={() => void loadPreview()}>TENTAR NOVAMENTE</button>
        {:else}
          <p role="status">Carregando prévia de componentes…</p>
        {/if}
        <a href={hubHref} class="underline">Voltar ao Hub</a>
      </main>
    {/if}
  {:else if $windowStore === 'HUB'}
    <ExpandedHubView />
  {:else}
    <ActiveSessionView />
  {/if}
</div>
