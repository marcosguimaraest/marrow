// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createRawSnippet, mount, unmount } from 'svelte';
import SplitPlaneLayout from '../../../src/components/hub/SplitPlaneLayout.svelte';

const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach(fn => fn()));

function render(isDrawerOpen = false) {
  const target = document.createElement('div');
  const component = mount(SplitPlaneLayout, {
    target,
    props: {
      isDrawerOpen,
      drawer: createRawSnippet(() => ({ render: () => '<button>Nova meta</button>' })),
      children: createRawSnippet(() => ({ render: () => '<div>45:00</div>' })),
    },
  });
  cleanup.push(() => { void unmount(component); });
  return target;
}

describe('SplitPlaneLayout', () => {
  it('centers the focus plane and excludes the collapsed drawer from interaction', () => {
    const target = render();
    const drawer = target.querySelector('aside')!;
    expect(drawer.getAttribute('aria-hidden')).toBe('true');
    expect(drawer.inert).toBe(true);
    expect(target.querySelector('.stage-inner')?.classList.contains('drawer-open')).toBe(false);
    expect(target.querySelector('[aria-label="Painel Central de Foco"]')?.textContent).toBe('45:00');
  });

  it('exposes the drawer alongside the clock when opened', () => {
    const target = render(true);
    const drawer = target.querySelector('aside')!;
    expect(drawer.getAttribute('aria-hidden')).toBe('false');
    expect(drawer.inert).toBe(false);
    expect(drawer.textContent).toBe('Nova meta');
    expect(target.querySelector('.stage-inner')?.classList.contains('drawer-open')).toBe(true);
  });

  it('renders a decorative engineering reticle outside the interactive planes', () => {
    const target = render();
    const reticle = target.querySelector('svg[data-reticle]')!;
    expect(reticle.getAttribute('aria-hidden')).toBe('true');
    expect(reticle.querySelectorAll('circle')).toHaveLength(2);
    expect(reticle.querySelectorAll('line')).toHaveLength(2);
  });
});
