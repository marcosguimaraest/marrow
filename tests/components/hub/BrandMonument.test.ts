// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import BrandMonument from '../../../src/components/hub/BrandMonument.svelte';

describe('BrandMonument (Pure Presentational)', () => {
  it('renders title, manifesto statement and closed drawer button', () => {
    const target = document.createElement('div');
    const comp = mount(BrandMonument, {
      target,
      props: {
        isDrawerOpen: false,
        goalsCount: 6,
      },
    });

    expect(target.textContent).toContain('MARROW');
    expect(target.textContent).toContain('Sua atenção é o osso.');
    expect(target.textContent).toContain('Não entregue aos algoritmos.');
    expect(target.textContent).toContain('METAS & MARCOS (6)');
    unmount(comp);
  });

  it('renders open drawer state and dispatches onToggleDrawer', () => {
    const target = document.createElement('div');
    const onToggleDrawer = vi.fn();
    const comp = mount(BrandMonument, {
      target,
      props: {
        isDrawerOpen: true,
        goalsCount: 6,
        onToggleDrawer,
      },
    });

    expect(target.textContent).toContain('OCULTAR METAS & MARCOS');

    const btn = target.querySelector('button');
    expect(btn?.getAttribute('aria-expanded')).toBe('true');
    btn?.click();
    expect(onToggleDrawer).toHaveBeenCalledTimes(1);

    unmount(comp);
  });
});
