import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  formSaveCalls,
  fullscreenViewports,
  readFormRecord,
  releaseFormSave,
  restoreFormSave,
  seedFormEntities,
  setFormSaveBehavior,
} from './helpers/hub-fixtures';

async function openPlanning(page: Page, tab: 'METAS' | 'MARCOS' = 'METAS') {
  await page.getByRole('button', { name: /METAS & MARCOS/ }).click();
  const drawer = page.getByRole('region', { name: 'Planejamento' });
  if (tab === 'MARCOS') await drawer.getByRole('tab', { name: /MARCOS/ }).click();
  return drawer;
}

async function openCategoryForm(page: Page) {
  await page.getByRole('button', { name: 'AJUSTES' }).click();
  const setup = page.getByRole('dialog', { name: 'AJUSTES DO BLOCO' });
  await setup.getByRole('button', { name: 'NOVA CATEGORIA' }).click();
  return { setup, form: page.getByRole('dialog', { name: 'NOVA CATEGORIA' }) };
}

for (const viewport of fullscreenViewports) {
  test(`right-click opens planning menus and Escape restores focus at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await seedFormEntities(page);
    const drawer = await openPlanning(page);
    const menu = page.getByRole('menu', { name: 'Ações do planejamento' });

    const goal = drawer.getByRole('button', { name: 'Selecionar meta: Meta vinculada editável' });
    await goal.click({ button: 'right' });
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(goal).toBeFocused();

    await drawer.getByRole('tab', { name: /MARCOS/ }).click();
    const milestone = drawer.getByRole('button', { name: 'Expandir marco: Marco editável' });
    await milestone.click({ button: 'right' });
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(milestone).toBeFocused();
  });
}

async function assertDialogGeometry(page: Page, dialog: Locator, viewport: { width: number; height: number }) {
  const card = dialog.locator('div.fixed.inset-0 > div').first();
  await expect(card).toBeVisible();
  const bounds = await card.boundingBox();
  expect(bounds, 'form card has a rendered rectangle').not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(-1);
  expect(bounds!.y).toBeGreaterThanOrEqual(-1);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height + 1);

  const metrics = await card.evaluate(element => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    scrollOwners: [element, ...element.querySelectorAll<HTMLElement>('*')]
      .filter(node => ['auto', 'scroll'].includes(getComputedStyle(node).overflowY))
      .map(node => node.tagName.toLowerCase()),
  }));
  expect(metrics.scrollHeight - metrics.clientHeight).toBeLessThanOrEqual(1);
  expect(metrics.scrollOwners, 'forms introduce no scroll owner').toEqual([]);

  const controls = card.locator('button, input, select, textarea');
  const count = await controls.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index++) {
    const control = controls.nth(index);
    const box = await control.boundingBox();
    expect(box, `form control ${index} has a rendered rectangle`).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.y).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
    const hit = await control.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]].every(([x, y]) => {
        const target = document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height * y);
        return !!target && (target === element || element.contains(target));
      });
    });
    expect(hit, `form control ${index} is hittable before driver scrolling`).toBe(true);
  }

  const rootGeometry = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    documentHeight: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    bodyWidth: document.body.scrollWidth - document.body.clientWidth,
    bodyHeight: document.body.scrollHeight - document.body.clientHeight,
  }));
  expect(rootGeometry.documentWidth).toBeLessThanOrEqual(1);
  expect(rootGeometry.documentHeight).toBeLessThanOrEqual(1);
  expect(rootGeometry.bodyWidth).toBeLessThanOrEqual(1);
  expect(rootGeometry.bodyHeight).toBeLessThanOrEqual(1);
  return card;
}

async function assertModalTabLoop(page: Page, dialog: Locator) {
  const card = dialog.locator('div.fixed.inset-0 > div').first();
  const controls = card.locator('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]):not([disabled])');
  const first = controls.first();
  const last = controls.last();
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
}

async function injectSaveFailure(page: Page, target: 'goal' | 'milestone' | 'category') {
  if (target === 'goal') await setFormSaveBehavior(page, 'goalStore', 'createGoal', 'reject');
  else if (target === 'milestone') await setFormSaveBehavior(page, 'milestoneStore', 'createMilestone', 'reject');
  else await setFormSaveBehavior(page, 'categoryStore', 'createCategory', 'reject');
}

async function setSavePending(page: Page, target: 'goal' | 'milestone' | 'category') {
  if (target === 'goal') await setFormSaveBehavior(page, 'goalStore', 'createGoal', 'pending');
  else if (target === 'milestone') await setFormSaveBehavior(page, 'milestoneStore', 'createMilestone', 'pending');
  else await setFormSaveBehavior(page, 'categoryStore', 'createCategory', 'pending');
}

async function saveCallCount(page: Page, target: 'goal' | 'milestone' | 'category') {
  if (target === 'goal') return formSaveCalls(page, 'goalStore', 'createGoal');
  if (target === 'milestone') return formSaveCalls(page, 'milestoneStore', 'createMilestone');
  return formSaveCalls(page, 'categoryStore', 'createCategory');
}

async function finishSave(page: Page, target: 'goal' | 'milestone' | 'category') {
  if (target === 'goal') await releaseFormSave(page, 'goalStore', 'createGoal');
  else if (target === 'milestone') await releaseFormSave(page, 'milestoneStore', 'createMilestone');
  else await releaseFormSave(page, 'categoryStore', 'createCategory');
}

async function restoreSave(page: Page, target: 'goal' | 'milestone' | 'category') {
  if (target === 'goal') await restoreFormSave(page, 'goalStore', 'createGoal');
  else if (target === 'milestone') await restoreFormSave(page, 'milestoneStore', 'createMilestone');
  else await restoreFormSave(page, 'categoryStore', 'createCategory');
}

test('editing a milestone status refreshes its linked goal card and clears a completed target', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hub-screen')).toBeVisible();
  await seedFormEntities(page);
  await page.getByRole('button', { name: '90 MIN', exact: true }).click();
  const drawer = await openPlanning(page);
  const goal = drawer.locator('[data-goal-id="browser-form-goal"]');
  await goal.getByRole('button', { name: 'Selecionar meta: Meta vinculada editável' }).click();
  await expect(goal.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByRole('button', { name: 'INICIAR FOCO (60 MIN)', exact: true })).toBeEnabled();

  await drawer.getByRole('tab', { name: /MARCOS/ }).click();
  await drawer.getByRole('button', { name: 'Abrir menu do marco: Marco editável' }).click();
  await page.getByRole('menuitem', { name: 'EDITAR MARCO' }).click();
  const form = page.getByRole('dialog', { name: 'EDITAR MARCO' });
  await form.getByRole('button', { name: 'CONCLUÍDO', exact: true }).click();
  await form.getByRole('button', { name: 'Salvar Alterações' }).click();
  await expect(form).toHaveCount(0);

  await drawer.getByRole('tab', { name: /METAS/ }).click();
  await expect(goal.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  await expect(page.getByRole('button', { name: 'INICIAR FOCO', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: '45 MIN', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

for (const viewport of fullscreenViewports) {
  test(`goal create/edit fields and two-column geometry at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedFormEntities(page);
    const drawer = await openPlanning(page);
    await drawer.getByRole('button', { name: /NOVA META/ }).click();
    let form = page.getByRole('dialog', { name: 'NOVA META' });
    let card = await assertDialogGeometry(page, form, viewport);
    await expect(card.locator('[data-testid="goal-form-columns"]')).toBeVisible();
    await expect(card.locator('[data-testid="goal-form-actions"]')).toBeVisible();
    await expect(card.locator('#goal-title-input')).toBeVisible();
    await expect(card.locator('#goal-desc-input')).toBeVisible();
    await expect(card.locator('#goal-ms-select')).toBeVisible();
    await expect(card.locator('#goal-category-select')).toBeVisible();
    await expect(card.locator('legend', { hasText: 'Ciclo & Escopo' })).toBeVisible();
    await expect(card.locator('legend', { hasText: 'Cor da Meta' })).toBeVisible();
    await assertModalTabLoop(page, form);

    await card.locator('#goal-title-input').fill('Meta browser criada');
    await card.locator('#goal-desc-input').fill('Campos e escolhas completos');
    await card.locator('#goal-category-select').selectOption('cat_dev');
    await expect(card.locator('#goal-category-select')).toHaveValue('cat_dev');
    await card.locator('#goal-ms-select').selectOption('browser-form-milestone');
    await expect(card.locator('#goal-category-select')).toHaveValue('cat_study');
    for (const label of ['FIXA DIÁRIA', 'SÓ HOJE', 'CICLO']) {
      const choice = card.getByRole('button', { name: new RegExp(label) });
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    for (const label of ['30m', '45m', '1h', '1.5h', '2h']) {
      const choice = card.getByRole('button', { name: label, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    for (const label of ['Floresta', 'Âmbar', 'Terracota', 'Nanquim']) {
      const choice = card.getByRole('button', { name: label, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    await card.getByRole('button', { name: 'CICLO' }).click();
    await card.getByRole('button', { name: '1.5h' }).click();
    await card.getByRole('button', { name: 'Nanquim' }).click();
    await card.getByRole('button', { name: 'Salvar Meta' }).click();
    await expect(form).toHaveCount(0);
    const created = await readFormRecord(page, 'goal', 'Meta browser criada');
    expect(created).toMatchObject({ title: 'Meta browser criada', description: 'Campos e escolhas completos', categoryId: 'cat_study', milestoneId: 'browser-form-milestone', type: 'CYCLE', targetDurationSec: 5400, colorTheme: 'INK' });

    const createdCard = drawer.locator(`[data-goal-id="${created!.id}"]`);
    await createdCard.scrollIntoViewIfNeeded();
    await createdCard.getByRole('button', { name: 'Abrir menu da meta: Meta browser criada' }).click();
    await page.getByRole('menuitem', { name: 'EDITAR META' }).click();
    form = page.getByRole('dialog', { name: 'EDITAR META' });
    card = await assertDialogGeometry(page, form, viewport);
    await expect(card.locator('[data-testid="goal-form-columns"]')).toBeVisible();
    await expect(card.locator('#goal-title-input')).toHaveValue('Meta browser criada');
    await expect(card.locator('#goal-desc-input')).toHaveValue('Campos e escolhas completos');
    await expect(card.locator('#goal-ms-select')).toHaveValue('browser-form-milestone');
    await expect(card.locator('#goal-category-select')).toHaveValue('cat_study');
    await expect(card.getByRole('button', { name: 'CICLO' })).toHaveAttribute('aria-pressed', 'true');
    await expect(card.getByRole('button', { name: '1.5h' })).toHaveAttribute('aria-pressed', 'true');
    await expect(card.getByRole('button', { name: 'Nanquim' })).toHaveAttribute('aria-pressed', 'true');
    await card.locator('#goal-title-input').fill('Meta browser editada');
    await card.locator('#goal-desc-input').fill('Valores salvos e editados');
    await card.getByRole('button', { name: 'Terracota' }).click();
    await card.getByRole('button', { name: 'Salvar Alterações' }).click();
    await expect(form).toHaveCount(0);
    expect(await readFormRecord(page, 'goal', 'Meta browser editada')).toMatchObject({ categoryId: 'cat_study', milestoneId: 'browser-form-milestone', type: 'CYCLE', targetDurationSec: 5400, colorTheme: 'TERRACOTTA' });
  });

  test(`milestone create/edit lifecycle and geometry at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedFormEntities(page);
    const drawer = await openPlanning(page, 'MARCOS');
    await drawer.getByRole('button', { name: /NOVO MARCO/ }).click();
    let form = page.getByRole('dialog', { name: 'NOVO MARCO' });
    let card = await assertDialogGeometry(page, form, viewport);
    await expect(card.locator('[data-testid="milestone-form-columns"]')).toBeVisible();
    await expect(card.locator('#ms-title-input')).toBeVisible();
    await expect(card.locator('#ms-desc-input')).toBeVisible();
    await expect(card.locator('#ms-category-select')).toBeVisible();
    await expect(card.locator('#ms-target-date')).toBeVisible();
    await expect(card.locator('[data-testid="milestone-lifecycle"]')).toHaveCount(0);
    await expect(card).not.toContainText('estado de todas as metas vinculadas');
    await assertModalTabLoop(page, form);

    await card.locator('#ms-title-input').fill('Projeto browser criado');
    await card.locator('#ms-desc-input').fill('Campos opcionais preenchidos');
    await card.locator('#ms-category-select').selectOption('cat_dev');
    await card.locator('#ms-target-date').fill('2026-12-01');
    for (const label of ['Floresta', 'Âmbar', 'Terracota', 'Nanquim']) {
      const choice = card.getByRole('button', { name: label, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    await card.getByRole('button', { name: 'Terracota' }).click();
    await card.getByRole('button', { name: 'Salvar Milestone' }).click();
    await expect(form).toHaveCount(0);
    const created = await readFormRecord(page, 'milestone', 'Projeto browser criado');
    expect(created).toMatchObject({ title: 'Projeto browser criado', description: 'Campos opcionais preenchidos', categoryId: 'cat_dev', targetDate: '2026-12-01', colorTheme: 'TERRACOTTA', status: 'ACTIVE' });

    const createdCard = drawer.locator(`[data-milestone-id="${created!.id}"]`);
    await createdCard.scrollIntoViewIfNeeded();
    await createdCard.getByRole('button', { name: 'Abrir menu do marco: Projeto browser criado' }).click();
    await page.getByRole('menuitem', { name: 'EDITAR MARCO' }).click();
    form = page.getByRole('dialog', { name: 'EDITAR MARCO' });
    card = await assertDialogGeometry(page, form, viewport);
    await expect(card.locator('[data-testid="milestone-form-columns"]')).toBeVisible();
    await expect(card.locator('#ms-title-input')).toHaveValue('Projeto browser criado');
    await expect(card.locator('#ms-desc-input')).toHaveValue('Campos opcionais preenchidos');
    await expect(card.locator('#ms-category-select')).toHaveValue('cat_dev');
    await expect(card.locator('#ms-target-date')).toHaveValue('2026-12-01');
    await expect(card.locator('[data-testid="milestone-lifecycle"]')).toBeVisible();
    await expect(card).toContainText('estado de todas as metas vinculadas');
    await card.locator('#ms-title-input').fill('Projeto browser editado');
    for (const status of ['ATIVO', 'CONCLUÍDO', 'ARQUIVADO', 'ABANDONADO']) {
      const choice = card.getByRole('button', { name: status, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    await card.getByRole('button', { name: 'CONCLUÍDO' }).click();
    await card.getByRole('button', { name: 'Nanquim' }).click();
    await expect(card.locator('[data-testid="milestone-lifecycle"]')).toContainText('CONCLUÍDO');
    await card.getByRole('button', { name: 'Salvar Alterações' }).click();
    await expect(form).toHaveCount(0);
    expect(await readFormRecord(page, 'milestone', 'Projeto browser editado')).toMatchObject({ categoryId: 'cat_dev', targetDate: '2026-12-01', colorTheme: 'INK', status: 'COMPLETED' });
  });

  test(`category create/edit and all SC9 icons at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('.hub-screen')).toBeVisible();
    await seedFormEntities(page);
    const { setup, form } = await openCategoryForm(page);
    const trigger = setup.getByRole('button', { name: 'NOVA CATEGORIA' });
    expect(await form.locator('#cat-name-input').evaluate(element => document.activeElement === element)).toBe(true);
    expect(await page.locator('.fixed.inset-0.z-40').evaluate(element => (element as HTMLElement).inert)).toBe(true);
    await assertModalTabLoop(page, form);
    await page.keyboard.press('Escape');
    await expect(form).toHaveCount(0);
    await expect(setup).toBeVisible();
    await expect(trigger).toBeFocused();
    await trigger.click();

    let card = await assertDialogGeometry(page, page.getByRole('dialog', { name: 'NOVA CATEGORIA' }), viewport);
    await card.locator('#cat-name-input').fill('Pesquisa browser');
    await card.getByRole('button', { name: 'Escolher ícone' }).click();
    const iconForm = page.getByRole('dialog', { name: 'NOVA CATEGORIA' });
    card = await assertDialogGeometry(page, iconForm, viewport);
    const icons = card.locator('[data-category-icon]');
    await expect(icons).toHaveCount(15);
    const iconNames = await icons.evaluateAll(elements => elements.map(element => element.getAttribute('data-category-icon')));
    expect(iconNames).toEqual(['folder', 'terminal', 'code', 'auto_stories', 'menu_book', 'history_edu', 'brush', 'palette', 'headphones', 'psychology', 'fitness_center', 'construction', 'biotech', 'science', 'edit_note']);
    for (const iconName of iconNames) {
      const icon = card.locator(`[data-category-icon="${iconName}"]`);
      await icon.click();
      await expect(icon).toHaveAttribute('aria-pressed', 'true');
    }
    const beforeSave = await page.evaluate(async () => {
      const urls = [...new Set(performance.getEntriesByType('resource').map(entry => entry.name).filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
      if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
      const stores = await import(urls[0]);
      return (await stores.categoryRepository.findAll()).length;
    });
    await card.getByRole('button', { name: 'Voltar' }).click();
    card = await assertDialogGeometry(page, iconForm, viewport);
    await expect(card.locator('#cat-name-input')).toHaveValue('Pesquisa browser');
    expect((await page.evaluate(async () => {
      const urls = [...new Set(performance.getEntriesByType('resource').map(entry => entry.name).filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
      const stores = await import(urls[0]);
      return (await stores.categoryRepository.findAll()).length;
    }))).toBe(beforeSave);
    await card.getByRole('button', { name: 'Escolher ícone' }).click();
    card = await assertDialogGeometry(page, iconForm, viewport);
    await expect(card.locator('[data-category-icon="edit_note"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(card.getByText('15 opções')).toBeVisible();
    await card.getByRole('button', { name: 'science' }).click();
    await card.getByRole('button', { name: 'Salvar Categoria' }).click();
    await expect(form).toHaveCount(0);
    const created = await readFormRecord(page, 'category', 'PESQUISA BROWSER');
    expect(created).toMatchObject({ name: 'PESQUISA BROWSER', icon: 'science' });

    const editTrigger = setup.getByRole('button', { name: 'Editar categoria: PESQUISA BROWSER' });
    await editTrigger.click();
    const editForm = page.getByRole('dialog', { name: 'EDITAR CATEGORIA' });
    card = await assertDialogGeometry(page, editForm, viewport);
    await expect(card.locator('#cat-name-input')).toHaveValue('PESQUISA BROWSER');
    await card.locator('#cat-name-input').fill('Pesquisa revisada');
    await card.getByRole('button', { name: 'Escolher ícone' }).click();
    card = await assertDialogGeometry(page, editForm, viewport);
    await expect(card.locator('[data-category-icon="science"]')).toHaveAttribute('aria-pressed', 'true');
    await card.getByRole('button', { name: 'code' }).click();
    await card.getByRole('button', { name: 'Salvar Alterações' }).click();
    await expect(editForm).toHaveCount(0);
    expect(await readFormRecord(page, 'category', 'PESQUISA REVISADA')).toMatchObject({ name: 'PESQUISA REVISADA', icon: 'code' });
  });
}

for (const viewport of fullscreenViewports) {
  for (const target of ['goal', 'milestone', 'category'] as const) {
    test(`${target} create error and pending-save states fit at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.locator('.hub-screen')).toBeVisible();
      await seedFormEntities(page);
      let form: Locator;
      let card: Locator;
      let submit: Locator;

      if (target === 'goal') {
        const drawer = await openPlanning(page);
        await drawer.getByRole('button', { name: /NOVA META/ }).click();
        form = page.getByRole('dialog', { name: 'NOVA META' });
        card = form.locator('div.fixed.inset-0 > div').first();
        await card.locator('#goal-title-input').fill('Meta em envio');
        submit = card.locator('[data-testid="goal-form-actions"] button').last();
      } else if (target === 'milestone') {
        const drawer = await openPlanning(page, 'MARCOS');
        await drawer.getByRole('button', { name: /NOVO MARCO/ }).click();
        form = page.getByRole('dialog', { name: 'NOVO MARCO' });
        card = form.locator('div.fixed.inset-0 > div').first();
        await card.locator('#ms-title-input').fill('Projeto em envio');
        submit = card.locator('button').last();
      } else {
        const opened = await openCategoryForm(page);
        form = opened.form;
        card = form.locator('div.fixed.inset-0 > div').first();
        await card.locator('#cat-name-input').fill('Categoria em envio');
        await card.getByRole('button', { name: 'Escolher ícone' }).click();
        card = form.locator('div.fixed.inset-0 > div').first();
        await card.getByRole('button', { name: 'science' }).click();
        submit = card.locator('[data-testid="category-form-actions"] button').last();
      }

      await assertDialogGeometry(page, form!, viewport);
      await injectSaveFailure(page, target);
      await submit!.click();
      await expect(form!).toContainText('Não foi possível salvar');
      await expect(form!.getByRole('alert')).toBeVisible();
      await assertDialogGeometry(page, form!, viewport);

      await setSavePending(page, target);
      await submit!.click();
      await expect(submit!).toBeDisabled();
      await expect(submit!).toContainText('Salvando...');
      expect(await saveCallCount(page, target)).toBe(2);
      await expect(submit!).toBeVisible();
      await assertDialogGeometry(page, form!, viewport);
      await finishSave(page, target);
      await expect(form!).toHaveCount(0);
      await restoreSave(page, target);
    });
  }
}
