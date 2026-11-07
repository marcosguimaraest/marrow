<script lang="ts">
  import './app.css';
  import { windowStore } from './stores';
  import ExpandedHubView from './components/ExpandedHubView.svelte';
  import ActiveSessionView from './components/ActiveSessionView.svelte';
</script>

<main class="min-h-screen bg-surface text-on-surface">
  {#if $windowStore === 'HUB'}
    <ExpandedHubView />
  {:else}
    <ActiveSessionView />
  {/if}
</main>
