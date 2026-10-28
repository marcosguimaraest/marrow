<script lang="ts">
  import { onMount } from 'svelte';
  import './app.css';
  import { windowStore } from './stores';
  import ExpandedHubView from './components/ExpandedHubView.svelte';
  import ActiveSessionView from './components/ActiveSessionView.svelte';
  import MiniWidgetView from './components/MiniWidgetView.svelte';

  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  let isWidgetWindow = $state(urlParams?.get('view') === 'widget');

  $effect(() => {
    if (typeof document !== 'undefined') {
      if (isWidgetWindow) {
        document.documentElement.classList.add('overflow-hidden');
        document.body.classList.add('overflow-hidden');
        document.documentElement.style.backgroundColor = 'transparent';
        document.body.style.backgroundColor = 'transparent';
      } else {
        document.documentElement.classList.remove('overflow-hidden');
        document.body.classList.remove('overflow-hidden');
        document.documentElement.style.backgroundColor = '';
        document.body.style.backgroundColor = '';
      }
    }
  });

  onMount(() => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/webviewWindow').then(({ getCurrentWebviewWindow }) => {
        try {
          const current = getCurrentWebviewWindow();
          if (current.label === 'widget') {
            isWidgetWindow = true;
          }
        } catch (err) {
          console.warn('Could not determine current webview window label:', err);
        }
      });
    }

    if (!isWidgetWindow) {
      const cleanup = windowStore.setupFocusListener();
      return () => {
        cleanup();
      };
    }
  });
</script>

{#if isWidgetWindow}
  <MiniWidgetView />
{:else}
  <main class="min-h-screen bg-surface grid-paper text-on-surface">
    {#if $windowStore === 'HUB'}
      <ExpandedHubView />
    {:else}
      <ActiveSessionView />
    {/if}
  </main>
{/if}
