<script lang="ts">
  import { onMount } from 'svelte';
  import './app.css';
  import { windowStore } from './stores';
  import ExpandedHubView from './components/ExpandedHubView.svelte';
  import ActiveSessionView from './components/ActiveSessionView.svelte';
  import MiniWidgetView from './components/MiniWidgetView.svelte';

  onMount(() => {
    // Listen to window focus/blur for auto-widget transitions
    const cleanup = windowStore.setupFocusListener();
    return () => {
      cleanup();
    };
  });
</script>

<main class="min-h-screen bg-surface grid-paper text-on-surface">
  {#if $windowStore === 'HUB'}
    <ExpandedHubView />
  {:else if $windowStore === 'ACTIVE_SESSION'}
    <ActiveSessionView />
  {:else if $windowStore === 'WIDGET'}
    <MiniWidgetView />
  {/if}
</main>
