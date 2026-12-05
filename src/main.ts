import { mount } from 'svelte';
import App from './App.svelte';

async function bootstrap() {
  if (import.meta.env.MODE === 'bombadil') {
    const { installBombadilHarness } = await import('../tests/bombadil/app/bombadil-harness');
    await installBombadilHarness();
  }

  return mount(App, {
    target: document.getElementById('app')!,
  });
}

export default bootstrap();
