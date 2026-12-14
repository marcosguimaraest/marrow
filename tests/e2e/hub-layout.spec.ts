import { expect, test, type Locator, type Page } from '@playwright/test';
import { centerScrollMetrics, compactDesktopViewports, frameGeometry, fullscreenViewports, hubViewports, inspectHubSession, longTargetCopy, scrollCenterToEdge, seedLongTarget, seedPanelContent, seedPlanning } from './helpers/hub-fixtures';

async function hubBars(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector<HTMLElement>('.hub-screen > div')?.getBoundingClientRect();
    const footer = document.querySelector<HTMLElement>('.hub-screen > footer')?.getBoundingClientRect();
    return {
      header: header && { top: header.top, left: header.left, right: header.right, bottom: header.bottom },
      footer: footer && { top: footer.top, left: footer.left, right: footer.right, bottom: footer.bottom },
    };
  });
}

async function hittablePoint(locator: Locator) {
  return locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    for (const yRatio of [0.15, 0.5, 0.85]) {
      for (const xRatio of [0.15, 0.5, 0.85]) {
        const x = rect.left + rect.width * xRatio;
        const y = rect.top + rect.height * yRatio;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === element || element.contains(hit))) return { x, y };
      }
    }
    return null;
  });
}

/** Wheels the center column until the given element is actually hit-testable, then returns its click point. */
async function wheelCenterUntilHittable(page: Page, locator: Locator) {
  const plane = page.locator('.clock-plane');
  const box = await plane.boundingBox();
  if (!box) throw new Error('Expected the Hub center plane to render');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let attempt = 0; attempt < 12; attempt++) {
    const point = await hittablePoint(locator);
    if (point) return point;
    await page.mouse.wheel(0, 400);
  }
  for (let attempt = 0; attempt < 24; attempt++) {
    const point = await hittablePoint(locator);
    if (point) return point;
    await page.mouse.wheel(0, -400);
  }
  return hittablePoint(locator);
}

async function scrollListToEnd(page: Page, list: Locator) {
  const box = await list.boundingBox();
  expect(box, 'scrollable list has a rendered rectangle').not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + Math.min(box!.height / 2, box!.height - 8));
  let metrics = await list.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
  for (let attempt = 0; attempt < 260; attempt++) {
    if (metrics.scrollHeight - metrics.clientHeight - metrics.scrollTop <= 1) break;
    await page.mouse.wheel(0, 1200);
    await page.waitForTimeout(360);
    metrics = await list.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
  }
  return metrics;
}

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

async function ringStyle(page: Page) {
  return page.getByTestId('clock-outer-ring').evaluate(element => {
    const style = getComputedStyle(element);
    return {
      transform: style.transform,
      animationName: style.animationName,
      duration: style.animationDuration,
      timing: style.animationTimingFunction,
      playState: style.animationPlayState,
    };
  });
}

/**
 * Holds the real sessionStore.startSession promise for at least 300 ms so the
 * busy clock contract can be exercised. Release it with __releaseClockStart().
 */
async function gateClockStart(page: Page) {
  await page.evaluate(async () => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    const original = stores.sessionStore.startSession.bind(stores.sessionStore);
    const state = window as unknown as { __clockStartPending?: boolean; __releaseClockStart?: () => void };
    stores.sessionStore.startSession = async (...args: Parameters<typeof original>) => {
      state.__clockStartPending = true;
      const startedAt = performance.now();
      await new Promise<void>(resolve => {
        state.__releaseClockStart = () => {
          setTimeout(resolve, Math.max(0, 300 - (performance.now() - startedAt)));
        };
      });
      state.__clockStartPending = false;
      return original(...args);
    };
  });
}

for (const viewport of hubViewports) {
  test(`hub frame contains document and required controls at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(150000);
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
    for (let attempt = 0; attempt < 260; attempt++) {
      const currentBox = (await planningList.boundingBox())!;
      await page.mouse.move(currentBox.x + 8, currentBox.y + currentBox.height / 2);
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(400);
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

for (const viewport of hubViewports) {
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
    const headerBefore = await milestone.locator('[data-milestone-header]').boundingBox();
    const linkBefore = await milestone.locator('[data-link-goal]').boundingBox();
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
    const headerAfterWheel = await milestone.locator('[data-milestone-header]').boundingBox();
    const linkAfterWheel = await milestone.locator('[data-link-goal]').boundingBox();
    expect(Math.abs(headerAfterWheel!.y - headerBefore!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(linkAfterWheel!.y - linkBefore!.y)).toBeLessThanOrEqual(1);
    for (let attempt = 0; attempt < 20; attempt++) {
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(400);
      const atBottom = await linkedGoals.evaluate(element => element.scrollHeight - element.clientHeight - element.scrollTop <= 1);
      if (atBottom) break;
    }
    const linkedMetrics = await linkedGoals.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
    expect(linkedMetrics.scrollHeight - linkedMetrics.clientHeight - linkedMetrics.scrollTop).toBeLessThanOrEqual(1);
    const lastLinkedGoal = linkedGoals.locator('[data-goal-id="browser-linked-goal-19"] [role="button"]');
    const lastLinkedPoint = await hittablePoint(lastLinkedGoal);
    expect(lastLinkedPoint, JSON.stringify(linkedMetrics)).not.toBeNull();
    await page.mouse.click(lastLinkedPoint!.x, lastLinkedPoint!.y);
    await expect(lastLinkedGoal).toHaveAttribute('aria-pressed', 'true');
    let linkPoint = await hittablePoint(milestone.locator('[data-link-goal]'));
    for (let attempt = 0; attempt < 20 && !linkPoint; attempt++) {
      await page.mouse.wheel(0, 600);
      linkPoint = await hittablePoint(milestone.locator('[data-link-goal]'));
    }
    expect(linkPoint, 'the link action stays reachable outside the linked-goal scroll region').not.toBeNull();
    await page.mouse.click(linkPoint!.x, linkPoint!.y);
    const linkForm = page.locator('#goal-title-input');
    await expect(linkForm).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(linkForm).toHaveCount(0);
    const linkedGeometry = await frameGeometry(page);
    expect(linkedGeometry.document.scrollHeight - linkedGeometry.document.clientHeight).toBeLessThanOrEqual(1);
    expect(linkedGeometry.document.scrollY).toBeLessThanOrEqual(1);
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

for (const viewport of compactDesktopViewports) {
  test(`dense planning lists and hub bars stay reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(150000);
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedPlanning(page, { goals: 60, milestones: 12, linkedGoals: 20 });
    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
    await page.waitForTimeout(600);

    const drawer = page.getByRole('region', { name: 'Planejamento' });
    const drawerPlane = page.locator('aside[aria-label="Painel de Metas e Marcos"]');
    const stageFrame = await frameGeometry(page);
    expect(stageFrame.stage, 'the hub stage owns the space between both bars').not.toBeNull();
    expect(stageFrame.stage!.top).toBeGreaterThanOrEqual(stageFrame.header!.bottom - 1);
    expect(stageFrame.stage!.bottom).toBeLessThanOrEqual(stageFrame.footer!.top + 1);
    const planeBox = await drawerPlane.boundingBox();
    expect(planeBox, 'the planning plane renders').not.toBeNull();
    const planeTop = planeBox!.y;
    const planeBottom = planeBox!.y + planeBox!.height;
    expect(planeTop).toBeGreaterThanOrEqual(stageFrame.stage!.top - 1);
    expect(planeBottom).toBeLessThanOrEqual(stageFrame.stage!.bottom + 1);

    const goalControls = [drawer.locator('header'), drawer.locator('[data-create]'), drawer.locator('[role="tablist"]'), drawer.locator('[role="group"][aria-label="Filtrar metas"]'), drawer.locator('[aria-label="Alocação de energia"]')];
    const goalControlRects = [];
    for (const control of goalControls) {
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box, 'fixed planning controls render').not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(planeTop - 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(planeBottom + 1);
      goalControlRects.push(box!);
    }
    const barsBefore = await hubBars(page);
    const planningList = drawer.locator('[role="tabpanel"]');
    const listBefore = await planningList.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
    expect(listBefore.scrollHeight).toBeGreaterThan(listBefore.clientHeight);

    await scrollListToEnd(page, planningList);
    const lastGoalSelection = drawer.locator('[data-goal-id="browser-goal-59"] [role="button"]');
    const goalPoint = await hittablePoint(lastGoalSelection);
    expect(goalPoint, 'last goal card is reachable after the user scrolls the list').not.toBeNull();
    await page.mouse.click(goalPoint!.x, goalPoint!.y);
    await expect(lastGoalSelection).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('region', { name: 'Compromisso alvo' })).toBeVisible();

    for (let index = 0; index < goalControls.length; index++) {
      const after = await goalControls[index].boundingBox();
      expect(after).not.toBeNull();
      expect(Math.abs(after!.x - goalControlRects[index].x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after!.y - goalControlRects[index].y)).toBeLessThanOrEqual(1);
    }
    const afterGoalBars = await hubBars(page);
    for (const edge of ['top', 'left', 'right', 'bottom'] as const) {
      expect(Math.abs(afterGoalBars.header![edge] - barsBefore.header![edge])).toBeLessThanOrEqual(1);
      expect(Math.abs(afterGoalBars.footer![edge] - barsBefore.footer![edge])).toBeLessThanOrEqual(1);
    }

    await drawer.locator('[data-goal-filter="FIXED"]').click();
    await expect(drawer.locator('[data-goal-filter="FIXED"]')).toHaveAttribute('aria-pressed', 'true');
    await drawer.locator('[data-goal-filter="ALL"]').click();

    await drawer.getByRole('tab', { name: /MARCOS/ }).click();
    const milestoneControls = [drawer.locator('header'), drawer.locator('[data-create]'), drawer.locator('[role="tablist"]'), drawer.locator('[role="group"][aria-label="Filtrar marcos"]'), drawer.locator('[aria-label="Alocação de energia"]')];
    const milestoneControlRects = [];
    for (const control of milestoneControls) {
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box, 'fixed milestone controls render').not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(planeTop - 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(planeBottom + 1);
      milestoneControlRects.push(box!);
    }
    const milestoneListBefore = await planningList.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
    expect(milestoneListBefore.scrollHeight).toBeGreaterThan(milestoneListBefore.clientHeight);

    await scrollListToEnd(page, planningList);
    const lastMilestone = drawer.locator('[data-milestone-id="browser-milestone-11"]');
    const milestonePoint = await hittablePoint(lastMilestone.locator('[data-milestone-header]'));
    expect(milestonePoint, 'last milestone card is reachable after the user scrolls the list').not.toBeNull();
    await page.mouse.click(milestonePoint!.x, milestonePoint!.y);
    await expect(lastMilestone.locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'true');

    for (let index = 0; index < milestoneControls.length; index++) {
      const after = await milestoneControls[index].boundingBox();
      expect(after).not.toBeNull();
      expect(Math.abs(after!.x - milestoneControlRects[index].x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after!.y - milestoneControlRects[index].y)).toBeLessThanOrEqual(1);
    }

    const mute = page.locator('button[title="Ativar som"], button[title="Silenciar som"]');
    const mutedBefore = await mute.getAttribute('aria-pressed');
    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', mutedBefore === 'true' ? 'false' : 'true');

    const finalFrame = await frameGeometry(page);
    expect(finalFrame.document.scrollX).toBeLessThanOrEqual(1);
    expect(finalFrame.document.scrollY).toBeLessThanOrEqual(1);
    expect(finalFrame.document.scrollHeight - finalFrame.document.clientHeight).toBeLessThanOrEqual(1);
    expect(finalFrame.stage!.top).toBeGreaterThanOrEqual(finalFrame.header!.bottom - 1);
    expect(finalFrame.stage!.bottom).toBeLessThanOrEqual(finalFrame.footer!.top + 1);
    const finalBars = await hubBars(page);
    for (const edge of ['top', 'left', 'right', 'bottom'] as const) {
      expect(Math.abs(finalBars.header![edge] - barsBefore.header![edge])).toBeLessThanOrEqual(1);
      expect(Math.abs(finalBars.footer![edge] - barsBefore.footer![edge])).toBeLessThanOrEqual(1);
    }
  });
}

for (const viewport of hubViewports) {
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

    const ring = page.getByTestId('clock-outer-ring');
    const clockStart = page.getByRole('button', { name: 'Iniciar foco', exact: true });
    await clockStart.focus();
    await expect(clockStart).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.hub-screen')).toBeVisible();
    const firstRun = await inspectHubSession(page);
    expect(firstRun.activeSession?.mission).toBe('Manter estado entre painel e foco');
    expect(firstRun.activeSession?.id).toBeTruthy();
    expect(firstRun.sessions).toHaveLength(1);

    const reducedRing = await ring.evaluate(element => {
      const style = getComputedStyle(element);
      return { animationName: style.animationName, duration: style.animationDuration, transform: style.transform };
    });
    expect(reducedRing.animationName === 'none' || reducedRing.duration === '0s').toBe(true);
    await page.waitForTimeout(700);
    expect(await ring.evaluate(element => getComputedStyle(element).transform)).toBe(reducedRing.transform);
    await expect(page.getByText('FOCO ATIVO', { exact: true }).first()).toBeVisible();

    const clockPause = page.getByRole('button', { name: 'Pausar foco', exact: true });
    await clockPause.focus();
    await page.keyboard.press('Space');
    const pausedOnHub = await inspectHubSession(page);
    expect(pausedOnHub.isPaused).toBe(true);
    expect(pausedOnHub.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(pausedOnHub.sessions).toHaveLength(1);
    await expect(page.getByText('EM PAUSA', { exact: true }).first()).toBeVisible();
    expect(await ring.evaluate(element => getComputedStyle(element).transform)).toBe(reducedRing.transform);

    const clockResume = page.getByRole('button', { name: 'Retomar foco', exact: true });
    await clockResume.focus();
    await page.keyboard.press('Space');
    const resumedOnHub = await inspectHubSession(page);
    expect(resumedOnHub.isPaused).toBe(false);
    expect(resumedOnHub.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(resumedOnHub.sessions).toHaveLength(1);
    await expect(page.locator('.hub-screen')).toBeVisible();
    expect(await ring.evaluate(element => getComputedStyle(element).transform)).toBe(reducedRing.transform);

    await page.getByRole('button', { name: 'PAUSA TEMPORIZADA' }).click();
    await page.getByRole('button', { name: '+10m Respirar' }).click();
    await expect(page.getByText(/^Pausa restante:/)).toBeVisible();
    const paused = await inspectHubSession(page);
    expect(paused.isPaused).toBe(true);
    expect(paused.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(paused.sessions).toHaveLength(1);
    await expect(page.locator('.hub-screen')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retomar foco', exact: true })).toBeVisible();
    await expect(clockResume).toBeFocused();
    await page.keyboard.press('Space');
    const resumed = await inspectHubSession(page);
    expect(resumed.isPaused).toBe(false);
    expect(resumed.activeSession?.id).toBe(firstRun.activeSession?.id);
    expect(resumed.sessions).toHaveLength(1);
    await expect(page.locator('.hub-screen')).toBeVisible();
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

    const stage = page.locator('[data-component="SplitPlaneLayout"]');
    const clock = stage.locator('.kinetic-clock');
    const clockPlane = stage.getByRole('region', { name: 'Painel Central de Foco' });
    expect(await clockPlane.evaluate(element => getComputedStyle(element).overflowY)).toBe('visible');
    const expectedClockSize = viewport.height <= 850 ? 256 : 320;
    expect(await clock.boundingBox()).toMatchObject({ width: expectedClockSize, height: expectedClockSize });

    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await stage.getByRole('button', { name: /METAS & MARCOS/ }).click();
    await expect(stage.getByRole('region', { name: 'Planejamento' })).toBeVisible();
    await stage.getByRole('button', { name: /OCULTAR METAS & MARCOS/ }).click();
    await expect(stage.locator('aside')).toHaveAttribute('aria-hidden', 'true');
  });
}

for (const viewport of compactDesktopViewports) {
  test(`long target summary and unlink action stay reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedLongTarget(page, { goals: 24 });
    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();

    const drawer = page.getByRole('region', { name: 'Planejamento' });
    const goalCard = drawer.locator('[data-goal-id="browser-long-goal"]');
    await goalCard.scrollIntoViewIfNeeded();
    await goalCard.locator('[role="button"]').click();
    const summary = page.getByRole('region', { name: 'Compromisso alvo' });
    await expect(summary).toBeVisible();
    await expect(page.getByTestId('timer-display')).toBeInViewport();
    await expect(page.getByRole('button', { name: /OCULTAR METAS & MARCOS/ })).toBeInViewport();

    const planningList = drawer.locator('[role="tabpanel"]');
    const listTopBefore = await planningList.evaluate(element => element.scrollTop);
    const initialCenter = await centerScrollMetrics(page);
    expect(initialCenter.scrollTop, 'overflow starts aligned with the top of the center content').toBeLessThanOrEqual(1);

    const goalHeading = summary.getByRole('heading', { name: longTargetCopy.goalTitle });
    expect(await wheelCenterUntilHittable(page, goalHeading), 'long target title is reachable').not.toBeNull();
    const categoryLine = summary.getByText(/TEMPO RESTANTE FIXO/);
    expect(await wheelCenterUntilHittable(page, categoryLine), 'fixed duration detail is reachable').not.toBeNull();
    const milestoneTitle = summary.getByText(longTargetCopy.milestoneTitle, { exact: true });
    expect(await wheelCenterUntilHittable(page, milestoneTitle), 'linked milestone detail is reachable').not.toBeNull();
    const milestoneProgress = summary.getByText(/metas concluídas/);
    expect(await wheelCenterUntilHittable(page, milestoneProgress), 'linked milestone progress is reachable').not.toBeNull();

    await scrollCenterToEdge(page, 'end');
    const unlink = summary.getByRole('button', { name: 'Desvincular Meta' });
    await expect(unlink).toBeInViewport({ ratio: 1 });
    const unlinkPoint = await hittablePoint(unlink);
    expect(unlinkPoint, 'unlink action is hit-testable after the user scrolls the center').not.toBeNull();
    await page.mouse.click(unlinkPoint!.x, unlinkPoint!.y);
    await expect(summary).toHaveCount(0);
    expect(await planningList.evaluate(element => element.scrollTop)).toBe(listTopBefore);
    let geometry = await frameGeometry(page);
    expect(geometry.document.scrollHeight - geometry.document.clientHeight).toBeLessThanOrEqual(1);
    expect(geometry.document.scrollY).toBeLessThanOrEqual(1);

    await goalCard.scrollIntoViewIfNeeded();
    await goalCard.locator('[role="button"]').click();
    await expect(summary).toBeVisible();
    const centerBeforeDrawerWheel = await centerScrollMetrics(page);
    const drawerListBox = await planningList.boundingBox();
    expect(drawerListBox).not.toBeNull();
    await page.mouse.move(drawerListBox!.x + drawerListBox!.width / 2, drawerListBox!.y + drawerListBox!.height / 2);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => planningList.evaluate(element => element.scrollTop)).toBeGreaterThan(listTopBefore);
    expect((await centerScrollMetrics(page)).scrollTop, 'scrolling the drawer leaves the center position stable').toBe(centerBeforeDrawerWheel.scrollTop);
    await page.getByRole('button', { name: /OCULTAR METAS & MARCOS/ }).click();
    await expect(page.locator('aside[aria-label="Painel de Metas e Marcos"]')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.getByRole('button', { name: /METAS & MARCOS/ })).toBeInViewport();

    await scrollCenterToEdge(page, 'start');
    await expect(page.getByTestId('timer-display')).toBeInViewport();
    await expect(page.getByRole('button', { name: /METAS & MARCOS/ })).toBeInViewport();
    expect(await wheelCenterUntilHittable(page, summary.getByRole('heading', { name: longTargetCopy.goalTitle })), 'long target title is reachable with the drawer closed').not.toBeNull();
    await scrollCenterToEdge(page, 'end');
    const closedUnlink = summary.getByRole('button', { name: 'Desvincular Meta' });
    await expect(closedUnlink).toBeInViewport({ ratio: 1 });
    const closedUnlinkPoint = await hittablePoint(closedUnlink);
    expect(closedUnlinkPoint, 'unlink action is hit-testable with the drawer closed').not.toBeNull();

    await closedUnlink.focus();
    await expect(closedUnlink).toBeFocused();
    await page.keyboard.press('Tab');
    const setup = page.getByRole('button', { name: 'CONFIGURAR BLOCO' });
    await expect(setup).toBeFocused();
    expect(await hittablePoint(setup)).not.toBeNull();
    await page.keyboard.press('Shift+Tab');
    await expect(closedUnlink).toBeFocused();
    geometry = await frameGeometry(page);
    expect(geometry.document.scrollHeight - geometry.document.clientHeight).toBeLessThanOrEqual(1);
    expect(geometry.document.scrollY).toBeLessThanOrEqual(1);

    const finalUnlinkPoint = await hittablePoint(closedUnlink);
    expect(finalUnlinkPoint).not.toBeNull();
    await page.mouse.click(finalUnlinkPoint!.x, finalUnlinkPoint!.y);
    await expect(summary).toHaveCount(0);
  });
}

test('timed pause fits the Hub at 1366x768 and restores pointer and keyboard focus', async ({ page }, testInfo) => {
  async function capture(name: string) {
    const path = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path });
    await testInfo.attach(name, { path, contentType: 'image/png' });
  }

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const start = page.getByRole('button', { name: 'INICIAR FOCO', exact: true });
  const setup = page.getByRole('button', { name: 'CONFIGURAR BLOCO' });
  await setup.click();
  await page.getByLabel('MISSÃO DO BLOCO').fill('Leitura');
  await page.keyboard.press('Escape');

  await expect(start).toBeInViewport({ ratio: 1 });
  await capture('ready-hub');
  const startPoint = await hittablePoint(start);
  expect(startPoint).not.toBeNull();
  await page.mouse.click(startPoint!.x, startPoint!.y);

  const summary = page.getByRole('region', { name: 'Controles da sessão ativa' });
  const trigger = page.getByRole('button', { name: 'PAUSA TEMPORIZADA' });
  const pauseClock = page.getByRole('button', { name: 'Pausar foco', exact: true });
  await expect(trigger).toBeInViewport({ ratio: 1 });
  await expect(pauseClock).toBeInViewport({ ratio: 1 });
  await expect(summary).toBeInViewport({ ratio: 1 });
  expect((await centerScrollMetrics(page)).scrollTop).toBe(0);
  await capture('running-hub');

  await trigger.evaluate(element => (document.activeElement as HTMLElement)?.blur());
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const point = await hittablePoint(trigger);
  expect(point).not.toBeNull();
  await page.mouse.click(point!.x, point!.y);

  const dialog = page.getByRole('dialog', { name: 'PAUSA TEMPORIZADA' });
  const close = dialog.getByRole('button', { name: 'Fechar painel' });
  const first = dialog.getByRole('button', { name: '+5m Café' });
  const last = dialog.getByRole('button', { name: '+15m Alongar' });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  await expect(last).toHaveCSS('outline-style', 'auto');
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await capture('timed-pause-panel');
  await page.keyboard.press('Space');

  const resume = page.getByRole('button', { name: 'Retomar foco', exact: true });
  await expect(dialog).toHaveCount(0);
  await expect(resume).toBeFocused();
  await expect(summary).toBeInViewport({ ratio: 1 });
  await expect(summary.getByText(/^Pausa restante:/)).toBeVisible();
  await expect(resume).toBeInViewport({ ratio: 1 });
  expect((await centerScrollMetrics(page)).scrollTop).toBe(0);
  await capture('paused-hub');
});

for (const viewport of compactDesktopViewports) {
  test(`active session summary actions stay reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    const longMission = 'Sessão de foco com uma missão longa para validar todos os controles do resumo central no Hub em viewport baixo';
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedPlanning(page, { goals: 30, milestones: 5, linkedGoals: 3 });

    await page.getByRole('button', { name: 'CONFIGURAR BLOCO' }).click();
    const missionInput = page.locator('input[id$="-focus-mission"]');
    await missionInput.fill(longMission);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: /INICIAR FOCO/ }).click();
    await expect(page.locator('.hub-screen')).toBeVisible();
    const started = await inspectHubSession(page);
    expect(started.activeSession?.mission).toBe(longMission);
    expect(started.sessions).toHaveLength(1);

    const summary = page.getByRole('region', { name: 'Controles da sessão ativa' });
    await expect(summary).toBeVisible();
    await expect(page.getByTestId('timer-display')).toBeInViewport();
    await expect(page.getByRole('button', { name: /METAS & MARCOS/ })).toBeInViewport();
    expect(await wheelCenterUntilHittable(page, summary.getByRole('heading', { name: longMission })), 'long mission is reachable in the session summary').not.toBeNull();
    expect(await wheelCenterUntilHittable(page, summary.getByText('FOCO ATIVO')), 'session status is reachable').not.toBeNull();
    for (const name of ['CONCLUIR BLOCO', 'INTERROMPER']) {
      expect(await wheelCenterUntilHittable(page, summary.getByRole('button', { name })), `${name} is reachable`).not.toBeNull();
    }
    expect(await wheelCenterUntilHittable(page, page.getByRole('button', { name: 'CONFIGURAR BLOCO' })), 'block setup action is reachable').not.toBeNull();

    const pausePoint = await wheelCenterUntilHittable(page, page.getByRole('button', { name: 'Pausar foco', exact: true }));
    expect(pausePoint).not.toBeNull();
    await page.mouse.click(pausePoint!.x, pausePoint!.y);
    await expect(summary.getByText('EM PAUSA', { exact: true })).toBeVisible();
    const paused = await inspectHubSession(page);
    expect(paused.isPaused).toBe(true);
    expect(paused.activeSession?.id).toBe(started.activeSession?.id);
    expect(paused.sessions).toHaveLength(1);

    const resumePoint = await wheelCenterUntilHittable(page, page.getByRole('button', { name: 'Retomar foco', exact: true }));
    expect(resumePoint).not.toBeNull();
    await page.mouse.click(resumePoint!.x, resumePoint!.y);
    await expect(summary.getByText('FOCO ATIVO', { exact: true })).toBeVisible();
    const resumed = await inspectHubSession(page);
    expect(resumed.isPaused).toBe(false);
    expect(resumed.activeSession?.id).toBe(started.activeSession?.id);

    const interruptPoint = await wheelCenterUntilHittable(page, summary.getByRole('button', { name: 'INTERROMPER' }));
    expect(interruptPoint).not.toBeNull();
    await page.mouse.click(interruptPoint!.x, interruptPoint!.y);
    const dialogHeading = page.getByRole('heading', { name: 'INTERROMPER BLOCO' });
    await expect(dialogHeading).toBeVisible();
    await expect(page.getByLabel('Motivo da Interrupção (Opcional)')).toBeFocused();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogHeading).toHaveCount(0);
    const afterCancel = await inspectHubSession(page);
    expect(afterCancel.activeSession?.id).toBe(started.activeSession?.id);
    expect(afterCancel.isPaused).toBe(false);
    expect(afterCancel.sessions).toHaveLength(1);

    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
    const drawer = page.getByRole('region', { name: 'Planejamento' });
    const planningList = drawer.locator('[role="tabpanel"]');
    const drawerMetrics = await planningList.evaluate(element => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
    await scrollCenterToEdge(page, 'start');
    await expect(page.getByTestId('timer-display')).toBeInViewport();
    await expect(page.getByRole('button', { name: /OCULTAR METAS & MARCOS/ })).toBeInViewport();
    expect(await wheelCenterUntilHittable(page, summary.getByRole('heading', { name: longMission })), 'mission stays reachable with the drawer open').not.toBeNull();
    expect(await wheelCenterUntilHittable(page, summary.getByRole('button', { name: 'INTERROMPER' })), 'interrupt stays reachable with the drawer open').not.toBeNull();
    expect(await wheelCenterUntilHittable(page, page.getByRole('button', { name: 'CONFIGURAR BLOCO' })), 'block setup stays reachable with the drawer open').not.toBeNull();
    expect(await planningList.evaluate(element => element.scrollTop), 'exploring the center leaves the planning list scroll untouched').toBe(drawerMetrics.scrollTop);

    const finish = summary.getByRole('button', { name: 'CONCLUIR BLOCO' });
    expect(await wheelCenterUntilHittable(page, finish)).not.toBeNull();
    await finish.focus();
    await expect(finish).toBeFocused();
    await page.keyboard.press('Tab');
    const interrupt = summary.getByRole('button', { name: 'INTERROMPER' });
    await expect(interrupt).toBeFocused();
    expect(await hittablePoint(interrupt)).not.toBeNull();
    await page.keyboard.press('Tab');
    const setup = page.getByRole('button', { name: 'CONFIGURAR BLOCO' });
    await expect(setup).toBeFocused();
    expect(await hittablePoint(setup)).not.toBeNull();
    expect(await planningList.evaluate(element => element.scrollTop)).toBe(drawerMetrics.scrollTop);
    const geometry = await frameGeometry(page);
    expect(geometry.document.scrollHeight - geometry.document.clientHeight).toBeLessThanOrEqual(1);
    expect(geometry.document.scrollX).toBeLessThanOrEqual(1);
    expect(geometry.document.scrollY).toBeLessThanOrEqual(1);
    expect((await inspectHubSession(page)).activeSession?.id).toBe(started.activeSession?.id);

    const freePause = await wheelCenterUntilHittable(page, page.getByRole('button', { name: 'Pausar foco', exact: true }));
    expect(freePause).not.toBeNull();
    await page.mouse.click(freePause!.x, freePause!.y);
    expect(await wheelCenterUntilHittable(page, summary.getByText(/Tempo em pausa/))).not.toBeNull();
    expect(await wheelCenterUntilHittable(page, page.getByRole('button', { name: 'Retomar foco', exact: true }))).not.toBeNull();
    expect(await wheelCenterUntilHittable(page, interrupt)).not.toBeNull();
    const pausedFinish = await wheelCenterUntilHittable(page, finish);
    expect(pausedFinish).not.toBeNull();
    await page.mouse.click(pausedFinish!.x, pausedFinish!.y);
    await expect(summary).toHaveCount(0);
    const completed = await inspectHubSession(page);
    expect(completed.activeSession).toBeNull();
    expect(completed.sessions).toMatchObject([{ id: started.activeSession?.id, status: 'COMPLETED' }]);
  });
}

for (const viewport of [{width:1336,height:768},{width:1920,height:1080}]) {
 test(`planning wheel snaps adjacent cards ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await page.goto('/');await seedPlanning(page,{goals:6,milestones:6,linkedGoals:0});
  await page.getByRole('button',{name:/METAS & MARCOS/}).click();
  const drawer=page.getByRole('region',{name:'Planejamento'});const list=drawer.locator('[role=tabpanel]');
  for(const tab of ['METAS','MARCOS']){
   await drawer.getByRole('tab',{name:new RegExp(tab)}).click();await page.waitForTimeout(500);
   await list.evaluate(e=>{e.scrollTop=0;});
   const stops=await list.evaluate(e=>{const p=parseFloat(getComputedStyle(e).paddingTop);const max=e.scrollHeight-e.clientHeight;const base=e.getBoundingClientRect().top;return [...new Set([0,max,...Array.from(e.children).map(c=>Math.max(0,Math.min(max,c.getBoundingClientRect().top-base+e.scrollTop-p)))])].sort((a,b)=>a-b);});
   const box=(await list.boundingBox())!;await page.mouse.move(box.x+8,box.y+10);
   const gesture=async(delta:number,destination:number)=>{await page.mouse.wheel(0,delta);await page.waitForTimeout(400);expect(Math.abs(await list.evaluate(e=>e.scrollTop)-destination)).toBeLessThanOrEqual(1);};
   for(const stop of stops.slice(1))await gesture(1200,stop);
   await gesture(1200,stops.at(-1)!);
   for(const stop of stops.slice(0,-1).reverse())await gesture(-1200,stop);
   await gesture(-1200,0);
   await page.emulateMedia({reducedMotion:'reduce'});await gesture(1200,stops[1]);
   await page.setViewportSize({width:viewport.width-10,height:viewport.height});await page.waitForTimeout(150);await list.evaluate(e=>{e.scrollTop=0;});
   await gesture(-1200,0);await page.setViewportSize(viewport);
  }
 });
}

test('tall planning card exposes both ends before leaving for its neighbor',async({page})=>{
 await page.goto('/');await seedPlanning(page,{goals:3,milestones:0,linkedGoals:0});await page.getByRole('button',{name:/METAS & MARCOS/}).click();
 const list=page.getByRole('region',{name:'Planejamento'}).locator('[role=tabpanel]');await page.waitForTimeout(500);
 const end=await list.evaluate(e=>{const card=e.children[0] as HTMLElement;card.style.minHeight=`${e.clientHeight+200}px`;return 200+parseFloat(getComputedStyle(e).paddingTop)+parseFloat(getComputedStyle(e).paddingBottom);});await page.waitForTimeout(100);
 const box=(await list.boundingBox())!;await page.mouse.move(box.x+8,box.y+10);await page.mouse.wheel(0,1000);await page.waitForTimeout(400);
 expect(Math.abs(await list.evaluate(e=>e.scrollTop)-end)).toBeLessThanOrEqual(1);
 await page.mouse.wheel(0,1000);await page.waitForTimeout(400);expect(await list.evaluate(e=>e.scrollTop)).toBeGreaterThan(end);
});





test('Tab entering the planning list cancels a pending wheel snap',async({page})=>{
 await page.goto('/');await seedPlanning(page,{goals:6,milestones:0,linkedGoals:0});
 await page.getByRole('button',{name:/METAS & MARCOS/}).click();await page.waitForTimeout(500);
 const drawer=page.getByRole('region',{name:'Planejamento'});const list=drawer.locator('[role=tabpanel]');
 await drawer.locator('[data-goal-filter="CYCLE"]').focus();
 const box=(await list.boundingBox())!;await page.mouse.move(box.x+8,box.y+10);await page.mouse.wheel(0,1200);await page.keyboard.press('Tab');await page.waitForTimeout(450);
 const focus=await list.evaluate(e=>{const active=document.activeElement;const rect=active?.getBoundingClientRect();const area=e.getBoundingClientRect();return {inside:!!active&&e.contains(active),visible:!!rect&&rect.bottom>area.top&&rect.top<area.bottom};});
 expect(focus.inside).toBe(true);expect(focus.visible).toBe(true);
});

for (const viewport of hubViewports) {
  test(`clock start collapses and reopens the planning drawer at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedLongTarget(page, { goals: 4 });

    const drawer = page.locator('aside[aria-label="Painel de Metas e Marcos"]');
    await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
    await expect(drawer).toHaveAttribute('aria-hidden', 'false');
    const goalCard = page.getByRole('region', { name: 'Planejamento' }).locator('[data-goal-id="browser-long-goal"]');
    await goalCard.scrollIntoViewIfNeeded();
    await goalCard.locator('[role="button"]').click();
    await expect(page.getByRole('region', { name: 'Compromisso alvo' })).toBeVisible();

    const clockStart = page.getByRole('button', { name: 'Iniciar foco', exact: true });
    await clockStart.focus();
    await expect(clockStart).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('.hub-screen')).toBeVisible();
    const started = await inspectHubSession(page);
    expect(started.activeSession?.goalId).toBe('browser-long-goal');
    expect(started.sessions).toHaveLength(1);
    await expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(await drawer.evaluate(element => (element as HTMLElement).inert)).toBe(true);

    const toggle = page.getByRole('button', { name: /METAS & MARCOS/ });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(drawer).toHaveAttribute('aria-hidden', 'false');

    const clockPause = page.getByRole('button', { name: 'Pausar foco', exact: true });
    await clockPause.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('EM PAUSA', { exact: true }).first()).toBeVisible();
    await expect(drawer).toHaveAttribute('aria-hidden', 'false');
    const paused = await inspectHubSession(page);
    expect(paused.isPaused).toBe(true);
    expect(paused.activeSession?.id).toBe(started.activeSession?.id);
    expect(paused.sessions).toHaveLength(1);

    const clockResume = page.getByRole('button', { name: 'Retomar foco', exact: true });
    await clockResume.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('FOCO ATIVO', { exact: true }).first()).toBeVisible();
    await expect(drawer).toHaveAttribute('aria-hidden', 'false');
    const resumed = await inspectHubSession(page);
    expect(resumed.isPaused).toBe(false);
    expect(resumed.activeSession?.id).toBe(started.activeSession?.id);
    expect(resumed.sessions).toHaveLength(1);
    await expect(page.locator('.hub-screen')).toBeVisible();
  });
}

for (const viewport of fullscreenViewports) {
  test(`outer clock ring turns and freezes through pause and resume at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();

    const ring = page.getByTestId('clock-outer-ring');
    const ready = await ringStyle(page);
    expect(ready.transform).toBe('none');
    expect(ready.animationName === 'none' || ready.duration === '0s').toBe(true);

    const clockStart = page.getByRole('button', { name: 'Iniciar foco', exact: true });
    await clockStart.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('FOCO ATIVO', { exact: true }).first()).toBeVisible();
    expect((await inspectHubSession(page)).activeSession).not.toBeNull();

    const running = await ring.evaluate(element => element.getAnimations().map(animation => ({
      name: animation.animationName,
      playState: animation.playState,
      duration: animation.effect instanceof KeyframeEffect ? animation.effect.getTiming().duration : null,
    })));
    expect(running.length).toBeGreaterThan(0);
    expect(running.some(animation => animation.playState === 'running')).toBe(true);
    expect(running.some(animation => animation.duration === 60_000)).toBe(true);

    const firstFrame = await ring.evaluate(element => getComputedStyle(element).transform);
    await page.waitForTimeout(800);
    const secondFrame = await ring.evaluate(element => getComputedStyle(element).transform);
    expect(secondFrame).not.toBe(firstFrame);

    const clockPause = page.getByRole('button', { name: 'Pausar foco', exact: true });
    await clockPause.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('EM PAUSA', { exact: true }).first()).toBeVisible();
    expect((await ringStyle(page)).playState).toBe('paused');
    const frozen = await ring.evaluate(element => getComputedStyle(element).transform);
    await page.waitForTimeout(700);
    expect(await ring.evaluate(element => getComputedStyle(element).transform)).toBe(frozen);

    const clockResume = page.getByRole('button', { name: 'Retomar foco', exact: true });
    await clockResume.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('FOCO ATIVO', { exact: true }).first()).toBeVisible();
    await page.waitForTimeout(800);
    expect(await ring.evaluate(element => getComputedStyle(element).transform)).not.toBe(frozen);
    await expect(page.locator('.hub-screen')).toBeVisible();
  });
}

for (const viewport of fullscreenViewports) {
  test(`clock keeps keyboard focus through an awaited start at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await gateClockStart(page);

    const clockStart = page.getByRole('button', { name: 'Iniciar foco', exact: true });
    await clockStart.focus();
    await expect(clockStart).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __clockStartPending?: boolean }).__clockStartPending === true)).toBe(true);

    expect(await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      return {
        label: active?.getAttribute('aria-label') ?? null,
        disabled: active instanceof HTMLButtonElement ? active.disabled : null,
        ariaDisabled: active?.getAttribute('aria-disabled') ?? null,
      };
    })).toEqual({ label: 'Iniciar foco', disabled: false, ariaDisabled: 'true' });
    expect((await inspectHubSession(page)).activeSession).toBeNull();

    await page.evaluate(() => (window as unknown as { __releaseClockStart?: () => void }).__releaseClockStart?.());
    const clockPause = page.getByRole('button', { name: 'Pausar foco', exact: true });
    await expect(clockPause).toBeVisible();
    await expect(clockPause).toBeFocused();
    await expect(page.locator('.hub-screen')).toBeVisible();

    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Retomar foco', exact: true })).toBeVisible();
    const paused = await inspectHubSession(page);
    expect(paused.isPaused).toBe(true);
    expect(paused.sessions).toHaveLength(1);
    await expect(page.locator('.hub-screen')).toBeVisible();
  });
}

for (const viewport of fullscreenViewports) {
  test(`footer double click starts one focus session on the hub at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    const footerStart = page.locator('.hub-screen > footer button[aria-label]').first();
    await expect(footerStart).toHaveAttribute('aria-label', 'INICIAR FOCO');
    await footerStart.dblclick({ delay: 60 });
    await expect(page.locator('.hub-screen')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(footerStart).toHaveAttribute('aria-label', 'PAUSA TEMPORIZADA');
    const after = await inspectHubSession(page);
    expect(after.activeSession).not.toBeNull();
    expect(after.isPaused).toBe(false);
    expect(after.sessions).toHaveLength(1);
  });

  test(`ready clock double click starts one focus session on the hub at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    const clock = page.locator('.kinetic-clock button');
    await expect(clock).toHaveAttribute('aria-label', 'Iniciar foco');
    await clock.dblclick({ delay: 60 });
    await expect(page.locator('.hub-screen')).toBeVisible();
    const after = await inspectHubSession(page);
    expect(after.activeSession).not.toBeNull();
    expect(after.isPaused).toBe(false);
    expect(after.sessions).toHaveLength(1);
  });
}
