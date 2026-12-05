// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { writable } from 'svelte/store';

let svelte: typeof import('svelte');
let StubHub: typeof import('../src/components/hub/BrandMonument.svelte').default;
let StubPreview: typeof import('../src/components/hub/KineticClockCluster.svelte').default;
let StubActiveSession: typeof import('../src/components/hub/FocusSummary.svelte').default;
let component: ReturnType<typeof import('svelte').mount> | undefined;
let target: HTMLDivElement;
const mode = writable<'HUB' | 'ACTIVE_SESSION'>('HUB');
const previewImport = vi.fn();

async function render(development = true) {
  vi.stubEnv('DEV', development);
  const { default: App } = await import('../src/App.svelte');
  target = document.createElement('div');
  document.body.append(target);
  component = svelte.mount(App, { target });
  svelte.flushSync();
  await svelte.tick();
}

function setHash(hash: string) {
  window.location.hash = hash;
  window.dispatchEvent(new Event('hashchange'));
  svelte.flushSync();
}

function shortcut(options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true, ...options });
  window.dispatchEvent(event);
  svelte.flushSync();
  return event;
}

const hasPreview = () => target.querySelector('[data-testid="timer-display"]') !== null;
const hasHub = () => target.querySelector('h1')?.textContent?.trim() === 'MARROW';

beforeEach(async () => {
  vi.resetModules();
  svelte = await import('svelte');
  StubHub = (await import('../src/components/hub/BrandMonument.svelte')).default;
  StubPreview = (await import('../src/components/hub/KineticClockCluster.svelte')).default;
  StubActiveSession = (await import('../src/components/hub/FocusSummary.svelte')).default;
  mode.set('HUB');
  window.history.replaceState({}, '', '/');
  previewImport.mockReset().mockResolvedValue({ default: StubPreview });
  vi.doMock('../src/stores', () => ({ windowStore: mode }));
  vi.doMock('../src/components/ExpandedHubView.svelte', () => ({ default: StubHub }));
  vi.doMock('../src/components/ActiveSessionView.svelte', () => ({ default: StubActiveSession }));
  vi.doMock('../src/components/preview/ComponentPreview.svelte', () => previewImport());
});

afterEach(async () => {
  if (component) await svelte.unmount(component);
  component = undefined;
  target?.remove();
  vi.unstubAllEnvs();
  window.history.replaceState({}, '', '/');
});

describe('App development preview routing', () => {
  it('opens an initial development hash without mounting the Hub', async () => {
    window.location.hash = '#preview';
    await render();
    await vi.waitFor(() => expect(hasPreview()).toBe(true));
    expect(hasHub()).toBe(false);
    expect(previewImport).toHaveBeenCalledOnce();
  });

  it('follows hash changes while preserving HUB and ACTIVE_SESSION routing', async () => {
    await render();
    expect(hasHub()).toBe(true);
    setHash('#preview');
    await vi.waitFor(() => expect(hasPreview()).toBe(true));
    mode.set('ACTIVE_SESSION'); svelte.flushSync();
    expect(hasPreview()).toBe(true);
    setHash('');
    expect(target.textContent).toContain('FOCO LIVRE');
    expect(hasPreview()).toBe(false);
    mode.set('HUB'); svelte.flushSync();
    expect(hasHub()).toBe(true);
  });

  it('toggles with Ctrl+Shift+P and only prevents the matching shortcut', async () => {
    await render();
    expect(shortcut({ ctrlKey: false }).defaultPrevented).toBe(false);
    expect(shortcut({ altKey: true }).defaultPrevented).toBe(false);
    expect(shortcut({ repeat: true }).defaultPrevented).toBe(false);
    expect(shortcut().defaultPrevented).toBe(true);
    expect(window.location.hash).toBe('#preview');
    await vi.waitFor(() => expect(hasPreview()).toBe(true));
    expect(shortcut({ key: 'p' }).defaultPrevented).toBe(true);
    expect(window.location.hash).toBe('');
    expect(hasHub()).toBe(true);
  });

  it('ignores the hash and shortcut in production and never loads the preview', async () => {
    window.location.hash = '#preview';
    await render(false);
    expect(hasHub()).toBe(true);
    expect(hasPreview()).toBe(false);
    expect(shortcut().defaultPrevented).toBe(false);
    expect(window.location.hash).toBe('#preview');
    expect(previewImport).not.toHaveBeenCalled();
  });

  it('removes its listeners when unmounted', async () => {
    await render();
    await svelte.unmount(component!); component = undefined;
    expect(shortcut().defaultPrevented).toBe(false);
    expect(window.location.hash).toBe('');
    setHash('#preview');
    expect(previewImport).not.toHaveBeenCalled();
  });

  it('ignores a late lazy import after leaving the preview route', async () => {
    let resolve!: (module: { default: typeof StubPreview }) => void;
    previewImport.mockReturnValue(new Promise(value => { resolve = value; }));
    window.location.hash = '#preview';
    await render();
    await vi.waitFor(() => expect(previewImport).toHaveBeenCalledOnce());
    setHash('');
    resolve({ default: StubPreview });
    await svelte.tick(); await svelte.tick();
    expect(hasHub()).toBe(true);
    expect(hasPreview()).toBe(false);
  });

  it('shows a lazy-load error and provides recovery to the Hub', async () => {
    previewImport.mockRejectedValue(new Error('Unavailable preview module'));
    window.location.hash = '#preview';
    await render();
    await vi.waitFor(() => expect(target.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível carregar'));
    expect(target.querySelector('button')?.textContent).toContain('TENTAR NOVAMENTE');
    const back = target.querySelector<HTMLAnchorElement>('a[href$="#"]')!;
    expect(back.textContent).toContain('Voltar ao Hub');
    setHash('');
    expect(hasHub()).toBe(true);
  });
});
