import { expect, test } from '@playwright/test';
import { fullscreenViewports, frameGeometry, inspectHubSession, returnToHub, seedPanelContent, seedPlanning } from './helpers/hub-fixtures';

async function sampleDockDuringToggle(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const toggle = document.querySelector<HTMLButtonElement>('button[aria-controls="hub-planning-drawer"]');
    const nav = document.querySelector<HTMLElement>('nav[aria-label="Menu Peripheral"]');
    if (!toggle || !nav) throw new Error('Expected planning toggle and primary navigation');
    const samples: Array<{ top: number; left: number; right: number; bottom: number }> = [];
    await new Promise<void>(resolve => {
      const started = performance.now();
      const sample = () => {
        const rect = nav.getBoundingClientRect();
        samples.push({ top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom });
        if (performance.now() - started >= 600) resolve();
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      toggle.click();
    });
    return samples;
  });
}

function expectDockStable(samples: Awaited<ReturnType<typeof sampleDockDuringToggle>>) {
  expect(samples.length).toBeGreaterThan(5);
  for (const edge of ['top', 'left', 'right', 'bottom'] as const) {
    expect(Math.max(...samples.map(sample => sample[edge])) - Math.min(...samples.map(sample => sample[edge]))).toBeLessThanOrEqual(1);
  }
}

for (const viewport of fullscreenViewports) {
  test(`hub frame contains document and required controls at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await expect(page.getByRole('button', { name: /INICIAR FOCO/ })).toBeVisible();

    const closed = await frameGeometry(page);
    expect(closed.document.scrollWidth - closed.document.clientWidth).toBeLessThanOrEqual(1);
    expect(closed.document.scrollHeight - closed.document.clientHeight).toBeLessThanOrEqual(1);
    expect(closed.body.scrollWidth - closed.body.clientWidth).toBeLessThanOrEqual(1);
    expect(closed.body.scrollHeight - closed.body.clientHeight).toBeLessThanOrEqual(1);
    expect(closed.frame?.left).toBeGreaterThanOrEqual(-1);
    expect(closed.frame?.top).toBeGreaterThanOrEqual(-1);
    expect(closed.frame?.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(closed.frame?.bottom).toBeLessThanOrEqual(viewport.height + 1);
    expect(closed.header?.bottom).toBeLessThanOrEqual(closed.stage?.top! + 1);
    expect(closed.stage?.bottom).toBeLessThanOrEqual(closed.footer?.top! + 1);

    const centralControls = [page.getByTestId('timer-display'), page.locator('.clock-plane h1').first(), page.getByRole('button', { name: 'CONFIGURAR BLOCO' })];
    for (const control of centralControls) {
      const box = await control.boundingBox();
      expect(box, 'clock and central actions remain rendered').not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(closed.stage!.top - 1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(closed.stage!.bottom + 1);
    }

    const controls = [page.getByRole('button', { name: /INICIAR FOCO/ }), page.getByRole('button', { name: /ESTATÍSTICAS/ }), page.getByRole('button', { name: 'DASHBOARD' }), page.getByRole('button', { name: 'CICLOS' }), page.getByRole('button', { name: 'HISTÓRICO' }), page.getByRole('button', { name: 'AJUSTES' }), page.getByRole('button', { name: /METAS & MARCOS/ })];
    for (const control of controls) {
      const box = await control.boundingBox();
      expect(box, 'required hub control has a rendered rectangle').not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
      const hittable = await control.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].every(([x, y]) => {
          const hit = document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height * y);
          return !!hit && (hit === element || element.contains(hit));
        });
      });
      expect(hittable, 'required hub control is hit-testable before driver scrolling').toBe(true);
    }

    expectDockStable(await sampleDockDuringToggle(page));
    await expect(page.getByRole('region', { name: 'Planejamento' })).toBeVisible();
    await seedPlanning(page, { goals: 60, milestones: 12, linkedGoals: 20 });
    const drawer = page.getByRole('region', { name: 'Planejamento' });
    await expect(drawer.locator('[data-goal-id="browser-goal-59"]')).toBeAttached();
    const open = await frameGeometry(page);
    expect(open.document.scrollHeight - open.document.clientHeight).toBeLessThanOrEqual(1);
    expect(open.document.scrollWidth - open.document.clientWidth).toBeLessThanOrEqual(1);
    expect(open.stage?.top).toBeGreaterThanOrEqual(open.header?.bottom! - 1);
    expect(open.stage?.bottom).toBeLessThanOrEqual(open.footer?.top! + 1);
    await expect(page.getByRole('button', { name: 'DASHBOARD' })).toBeInViewport();
    const planningControls = [drawer.locator('header'), drawer.locator('[role="tablist"]'), drawer.locator('[role="group"][aria-label="Filtrar metas"]'), drawer.locator('[aria-label="Alocação de energia"]')];
    const planningControlRects = [];
    for (const control of planningControls) {
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box, 'planning controls stay inside the planning surface').not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(open.stage!.top);
      expect(box!.y + box!.height).toBeLessThanOrEqual(open.stage!.bottom);
      planningControlRects.push(box!);
    }
    const planningList = drawer.locator('[role="tabpanel"]');
    const listBox = await planningList.boundingBox();
    expect(listBox).not.toBeNull();
    await page.mouse.move(listBox!.x + listBox!.width / 2, listBox!.y + listBox!.height / 2);
    let listMetrics = { scrollTop: 0, scrollHeight: 0, clientHeight: 0 };
    for (let attempt = 0; attempt < 20; attempt++) {
      await page.mouse.wheel(0, 1200);
      listMetrics = await planningList.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
      if (listMetrics.scrollHeight - listMetrics.clientHeight - listMetrics.scrollTop <= 1) break;
    }
    expect(listMetrics.scrollHeight).toBeGreaterThan(listMetrics.clientHeight);
    expect(listMetrics.scrollTop).toBeGreaterThan(0);
    expect(listMetrics.scrollHeight - listMetrics.clientHeight - listMetrics.scrollTop).toBeLessThanOrEqual(1);
    for (let index = 0; index < planningControls.length; index++) {
      const after = await planningControls[index].boundingBox();
      expect(after).not.toBeNull();
      expect(Math.abs(after!.x - planningControlRects[index].x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after!.y - planningControlRects[index].y)).toBeLessThanOrEqual(1);
    }
    await expect(drawer.locator('[data-goal-id="browser-goal-59"]')).toBeInViewport();
    const documentAfterWheel = await frameGeometry(page);
    expect(documentAfterWheel.document.scrollX).toBeLessThanOrEqual(1);
    expect(documentAfterWheel.document.scrollY).toBeLessThanOrEqual(1);
    await page.keyboard.press('PageDown');
    await page.keyboard.press('Tab');
    await page.evaluate(() => window.scrollTo(0, 128));
    const afterNavigationAttempt = await frameGeometry(page);
    expect(afterNavigationAttempt.document.scrollX).toBeLessThanOrEqual(1);
    expect(afterNavigationAttempt.document.scrollY).toBeLessThanOrEqual(1);
    expectDockStable(await sampleDockDuringToggle(page));
    await expect(page.locator('aside[aria-label="Painel de Metas e Marcos"]')).toHaveAttribute('aria-hidden', 'true');
    expect(await page.locator('aside[aria-label="Painel de Metas e Marcos"]').evaluate(element => (element as HTMLElement).inert)).toBe(true);
  });
}

for (const viewport of fullscreenViewports) {
  test(`expanded milestone owns a continuous linked-goal scroll region at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedPlanning(page, { goals: 0, milestones: 1, linkedGoals: 20 });
    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
    const drawer = page.getByRole('region', { name: 'Planejamento' });
    await drawer.getByRole('tab', { name: /MARCOS/ }).click();
    await drawer.getByRole('button', { name: 'Expandir marco: Projeto de teste 0' }).click();
    const milestone = drawer.locator('[data-milestone-id="browser-milestone-0"]');
    const linkedGoals = milestone.locator('[data-linked-goal-scroll]');
    await expect(linkedGoals.locator('[data-goal-id="browser-linked-goal-19"]')).toBeAttached();
    expect(await milestone.locator('[data-milestone-header]').evaluate(element => element.closest('[data-linked-goal-scroll]'))).toBeNull();
    expect(await milestone.locator('[data-link-goal]').evaluate(element => element.closest('[data-linked-goal-scroll]'))).toBeNull();
    const parentList = drawer.locator('[role="tabpanel"]');
    await linkedGoals.scrollIntoViewIfNeeded();
    const parentBefore = await parentList.evaluate(element => element.scrollTop);
    const linkedBox = await linkedGoals.boundingBox();
    expect(linkedBox).not.toBeNull();
    const linkedBefore = await linkedGoals.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight, overflowY: getComputedStyle(element).overflowY, rect: element.getBoundingClientRect().toJSON() }));
    expect(linkedBefore.scrollHeight).toBeGreaterThan(linkedBefore.clientHeight);
    expect(linkedBefore.overflowY).toBe('auto');
    await page.mouse.move(linkedBox!.x + linkedBox!.width / 2, linkedBox!.y + linkedBox!.height / 2);
    const wheelTarget = await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return { tag: hit?.tagName, text: hit?.textContent?.trim().slice(0, 40), inLinkedList: !!hit?.closest('[data-linked-goal-scroll]') };
    }, { x: linkedBox!.x + linkedBox!.width / 2, y: linkedBox!.y + linkedBox!.height / 2 });
    await page.mouse.wheel(0, 400);
    await expect.poll(() => linkedGoals.evaluate(element => element.scrollTop), { timeout: 1000, message: JSON.stringify({ linkedBefore, linkedBox, wheelTarget }) }).toBeGreaterThan(0);
    const linkedTop = await linkedGoals.evaluate(element => element.scrollTop);
    expect(await parentList.evaluate(element => element.scrollTop)).toBe(parentBefore);
    for (let attempt = 0; attempt < 20; attempt++) {
      await page.mouse.wheel(0, 1200);
      const atBottom = await linkedGoals.evaluate(element => element.scrollHeight - element.clientHeight - element.scrollTop <= 1);
      if (atBottom) break;
    }
    await expect(linkedGoals.locator('[data-goal-id="browser-linked-goal-19"]')).toBeInViewport();
  });

  for (const panel of ['stats', 'history', 'setup'] as const) {
    test(`${panel} panel keeps its heading and close action stationary at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.locator('.hub-screen')).toBeVisible();
      await seedPanelContent(page);
      const trigger = panel === 'stats' ? page.getByRole('button', { name: 'DASHBOARD' }) : panel === 'history' ? page.getByRole('button', { name: 'HISTÓRICO' }) : page.getByRole('button', { name: 'CONFIGURAR BLOCO' });
      await trigger.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const heading = dialog.locator('header');
      const close = dialog.getByRole('button', { name: 'Fechar painel' });
      const scrollRegion = dialog.locator('[data-panel-scroll]');
      await expect(scrollRegion).toBeVisible();
      const headingBefore = await heading.boundingBox();
      const closeBefore = await close.boundingBox();
      const scrollBox = await scrollRegion.boundingBox();
      expect(headingBefore).not.toBeNull();
      expect(closeBefore).not.toBeNull();
      expect(scrollBox).not.toBeNull();
      expect(await heading.evaluate(element => element.closest('[data-panel-scroll]'))).toBeNull();
      expect(await close.evaluate(element => element.closest('[data-panel-scroll]'))).toBeNull();
      await page.mouse.move(scrollBox!.x + scrollBox!.width / 2, scrollBox!.y + scrollBox!.height / 2);
      for (let attempt = 0; attempt < 20; attempt++) {
        await page.mouse.wheel(0, 1000);
        const atBottom = await scrollRegion.evaluate(element => element.scrollHeight - element.clientHeight - element.scrollTop <= 1);
        if (atBottom) break;
      }
      const scrollMetrics = await scrollRegion.evaluate(element => ({ top: element.scrollTop, height: element.scrollHeight, client: element.clientHeight }));
      expect(scrollMetrics.height).toBeGreaterThan(scrollMetrics.client);
      expect(scrollMetrics.top).toBeGreaterThan(0);
      expect(scrollMetrics.height - scrollMetrics.client - scrollMetrics.top).toBeLessThanOrEqual(1);
      const headingAfter = await heading.boundingBox();
      const closeAfter = await close.boundingBox();
      expect(Math.abs(headingAfter!.y - headingBefore!.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(closeAfter!.y - closeBefore!.y)).toBeLessThanOrEqual(1);
      if (panel === 'setup') await expect(scrollRegion.getByRole('button', { name: 'Editar categoria: CATEGORIA DE PAINEL 35' })).toBeInViewport();
      if (panel === 'history') await expect(scrollRegion.getByText('Histórico de teste 59')).toBeInViewport();
      if (panel === 'stats') await expect(scrollRegion.getByText('CATEGORIA DE PAINEL 35')).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      const geometry = await frameGeometry(page);
      expect(geometry.document.scrollHeight - geometry.document.clientHeight).toBeLessThanOrEqual(1);
    });
  }
}

for (const viewport of fullscreenViewports) {
  test(`keyboard ownership, reduced motion, and session continuity at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();

    const drawer = page.locator('aside[aria-label="Painel de Metas e Marcos"]');
    await expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(await drawer.evaluate(element => (element as HTMLElement).inert)).toBe(true);
    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
    await expect(drawer).toHaveAttribute('aria-hidden', 'false');
    expect(await page.locator('.stage-inner').evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0s');
    await page.getByRole('button', { name: /OCULTAR METAS & MARCOS/ }).click();
    await expect(drawer).toHaveAttribute('aria-hidden', 'true');

    await page.getByRole('button', { name: 'CONFIGURAR BLOCO' }).click();
    const mission = page.locator('input[id$="-focus-mission"]');
    await mission.fill('Manter estado entre painel e foco');
    await mission.press('Space');
    expect((await inspectHubSession(page)).activeSession).toBeNull();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'CONFIGURAR BLOCO' }).click();
    await expect(page.locator('input[id$="-focus-mission"]')).toHaveValue('Manter estado entre painel e foco ');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'CICLOS' }).click();
    const planning = page.getByRole('region', { name: 'Planejamento' });
    await expect(planning.locator('[data-goal-filter="CYCLE"]')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /OCULTAR METAS & MARCOS/ }).click();
    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
    await expect(planning.locator('[data-goal-filter="CYCLE"]')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /OCULTAR METAS & MARCOS/ }).click();

    await page.getByRole('button', { name: 'INICIAR FOCO' }).click();
    await expect(page.locator('.hub-screen')).toHaveCount(0);
    const firstRun = await inspectHubSession(page);
    expect(firstRun.activeSession?.id).toBeTruthy();
    expect(firstRun.sessions).toHaveLength(1);
    await returnToHub(page);
    await expect(page.locator('.hub-screen')).toBeVisible();
    await page.getByRole('button', { name: 'VOLTAR AO FOCO' }).click();
    const returned = await inspectHubSession(page);
    expect(returned.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(returned.sessions).toHaveLength(1);
    await page.getByRole('button', { name: 'PAUSAR SESSÃO' }).click();
    await expect(page.getByText('PAUSA TÉCNICA', { exact: true })).toBeVisible();
    const paused = await inspectHubSession(page);
    expect(paused.isPaused).toBe(true);
    expect(paused.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(paused.sessions).toHaveLength(1);
    await returnToHub(page);
    await page.getByRole('button', { name: 'VOLTAR AO FOCO' }).click();
    expect((await inspectHubSession(page)).isPaused).toBe(true);
    await page.getByRole('button', { name: 'RETOMAR FOCO' }).click();
    const resumed = await inspectHubSession(page);
    expect(resumed.isPaused).toBe(false);
    expect(resumed.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(resumed.sessions).toHaveLength(1);
    await returnToHub(page);
  });

  test(`development preview route stays independent from fullscreen hub sizing at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/#preview');
    await expect(page.locator('.hub-screen')).toHaveCount(0);
    await expect(page.locator('[data-preview-root] h1').first()).toHaveText('PRÉVIA DE COMPONENTES', { timeout: 15_000 });
    const styles = await page.evaluate(() => ({
      bodyOverflow: getComputedStyle(document.body).overflowY,
      documentScrollHeight: document.documentElement.scrollHeight,
      documentClientHeight: document.documentElement.clientHeight,
    }));
    expect(styles.bodyOverflow).toBe('visible');
    expect(styles.documentScrollHeight).toBeGreaterThan(styles.documentClientHeight);
  });
}
