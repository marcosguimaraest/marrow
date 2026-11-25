import type { Page } from '@playwright/test';

export const fullscreenViewports = [
  { width: 1336, height: 768 },
  { width: 1920, height: 1080 },
] as const;

/** Common desktop window sizes where the usable CSS viewport is shorter than the fullscreen targets. */
export const compactDesktopViewports = [
  { width: 1366, height: 768 },
  { width: 1366, height: 697 },
] as const;

export const hubViewports = [...fullscreenViewports, ...compactDesktopViewports] as const;

export const longTargetCopy = {
  goalTitle: 'Meta vinculada com título longo para validar o resumo central em viewport baixo sem rolagem de página',
  milestoneTitle: 'Marco de longo prazo com um título suficientemente extenso para ocupar várias linhas no resumo central do Hub',
  goalDescription: 'Descrição densa da meta vinculada. '.repeat(8),
} as const;

export async function seedLongTarget(page: Page, options: { goals?: number } = {}) {
  const count = { goals: 0, ...options };
  await page.evaluate(async ({ goals, copy }) => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    await stores.categoryStore.init();
    const category = (await stores.categoryRepository.findAll())[0];
    if (!category) throw new Error('Hub fixture needs an initialized category');

    await stores.milestoneRepository.create({ id: 'browser-long-milestone', title: copy.milestoneTitle, categoryId: category.id });
    await stores.goalRepository.createGoal({
      id: 'browser-long-goal',
      title: copy.goalTitle,
      description: copy.goalDescription,
      categoryId: category.id,
      type: 'CYCLE',
      targetDurationSec: 5400,
      milestoneId: 'browser-long-milestone',
    });
    for (let index = 0; index < goals; index++) {
      await stores.goalRepository.createGoal({
        id: `browser-long-noise-${index}`,
        title: `Meta de contexto ${index}`,
        description: 'Conteúdo de contexto para manter a lista densa.',
        categoryId: category.id,
        type: 'DAILY',
        targetDurationSec: 1800,
      });
    }
    await stores.goalStore.refresh();
    await stores.milestoneStore.refresh();
  }, { ...count, copy: longTargetCopy });
}

export async function inspectHubSession(page: Page) {
  return page.evaluate(async () => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    return {
      activeSession: stores.sessionStore.getSnapshot().activeSession,
      isPaused: stores.sessionStore.getSnapshot().isPaused,
      focusRemainingSec: stores.sessionStore.getSnapshot().focusRemainingSec,
      sessions: await stores.sessionRepository.findAll(),
    };
  });
}

export async function returnToHub(page: Page) {
  await page.evaluate(async () => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    await stores.windowStore.toHub();
  });
}

export async function seedPlanning(page: Page, options: { goals?: number; milestones?: number; linkedGoals?: number } = {}) {
  const counts = { goals: 60, milestones: 12, linkedGoals: 20, ...options };
  await page.evaluate(async ({ goals, milestones, linkedGoals }) => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    await stores.categoryStore.init();
    const category = (await stores.categoryRepository.findAll())[0];
    if (!category) throw new Error('Hub fixture needs an initialized category');

    for (let index = 0; index < milestones; index++) {
      const milestoneId = `browser-milestone-${index}`;
      await stores.milestoneRepository.create({ id: milestoneId, title: `Projeto de teste ${index}`, categoryId: category.id });
      const count = index === 0 ? linkedGoals : 0;
      for (let linkedIndex = 0; linkedIndex < count; linkedIndex++) {
        await stores.goalRepository.createGoal({
          id: `browser-linked-goal-${linkedIndex}`,
          title: `Meta vinculada ${linkedIndex}`,
          description: 'Conteúdo de fixture para verificar alcance real do último card.',
          categoryId: category.id,
          type: 'CYCLE',
          targetDurationSec: 3600,
          milestoneId,
        });
      }
    }
    for (let index = 0; index < goals; index++) {
      await stores.goalRepository.createGoal({
        id: `browser-goal-${index}`,
        title: `Meta de planejamento ${index}`,
        description: `Descrição da meta ${index}. `.repeat(5),
        categoryId: category.id,
        type: index % 3 === 0 ? 'FIXED_DAILY' : index % 3 === 1 ? 'DAILY' : 'CYCLE',
        targetDurationSec: 3600,
      });
    }
    await stores.goalStore.refresh();
    await stores.milestoneStore.refresh();
  }, counts);
}

export async function seedPanelContent(page: Page, options: { categories?: number; sessions?: number } = {}) {
  const counts = { categories: 36, sessions: 60, ...options };
  await page.evaluate(async ({ categories, sessions }) => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    await stores.categoryStore.init();
    for (let index = 0; index < categories; index++) {
      await stores.categoryRepository.createCategory({ id: `browser-category-${index}`, name: `Categoria de painel ${index}`, icon: 'category' });
    }
    const allCategories = await stores.categoryRepository.findAll();
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    const date = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
    for (let index = 0; index < sessions; index++) {
      const status = index % 4 === 0 ? 'INTERRUPTED' : 'COMPLETED';
      const time = `${String(8 + Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}:00`;
      await stores.sessionRepository.save({
        id: `browser-session-${index}`,
        mission: `Histórico de teste ${index}`,
        territory: 'ESTUDO_LEITURA',
        plannedDurationSec: 1800,
        actualFocusSec: 600 + index,
        pauseDurationSec: 0,
        shieldEnabled: true,
        status,
        startedAt: `${date}T${time}-03:00`,
        completedAt: status === 'COMPLETED' ? `${date}T${time}-03:00` : undefined,
        date,
        categoryId: allCategories[index % allCategories.length].id,
      });
    }
    await stores.categoryStore.refresh();
    await stores.dailyStatsStore.refresh();
  }, counts);
}

export async function seedFormEntities(page: Page) {
  await page.evaluate(async () => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    await stores.categoryStore.init();
    await stores.milestoneRepository.create({ id: 'browser-form-milestone', title: 'Marco editável', categoryId: 'cat_study' });
    await stores.goalRepository.createGoal({
      id: 'browser-form-goal', title: 'Meta vinculada editável', categoryId: 'cat_study',
      type: 'CYCLE', targetDurationSec: 3600, milestoneId: 'browser-form-milestone',
    });
    await stores.goalStore.refresh();
    await stores.milestoneStore.refresh();
  });
}

export async function readFormRecord(page: Page, entity: 'goal' | 'milestone' | 'category', title: string) {
  return page.evaluate(async ({ entity, title }) => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    if (entity === 'goal') return (await stores.goalRepository.findAll()).find((record: { title: string }) => record.title === title) ?? null;
    if (entity === 'milestone') return (await stores.milestoneRepository.findAll()).find((record: { title: string }) => record.title === title) ?? null;
    return (await stores.categoryRepository.findAll()).find((record: { name: string }) => record.name === title) ?? null;
  }, { entity, title });
}

export async function setFormSaveBehavior(page: Page, storeName: 'goalStore' | 'milestoneStore' | 'categoryStore', methodName: 'createGoal' | 'createMilestone' | 'createCategory', behavior: 'reject' | 'pending') {
  await page.evaluate(async ({ storeName, methodName, behavior }) => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    const key = `${storeName}.${methodName}`;
    const global = window as typeof window & { __marrowFormSaves?: Record<string, { original: (...args: unknown[]) => unknown; calls: number; resolve?: () => void; behavior?: 'reject' | 'pending'; installed?: boolean }> };
    const state = global.__marrowFormSaves ??= {};
    const entry = state[key] ??= { original: stores[storeName][methodName], calls: 0 };
    entry.behavior = behavior;
    if (!entry.installed) {
      entry.installed = true;
      stores[storeName][methodName] = async () => {
        entry.calls++;
        if (entry.behavior === 'reject') throw new Error('browser fixture save rejected');
        return new Promise<void>(resolve => { entry.resolve = resolve; });
      };
    }
  }, { storeName, methodName, behavior });
}

export async function formSaveCalls(page: Page, storeName: 'goalStore' | 'milestoneStore' | 'categoryStore', methodName: 'createGoal' | 'createMilestone' | 'createCategory') {
  return page.evaluate(({ storeName, methodName }) => {
    const global = window as typeof window & { __marrowFormSaves?: Record<string, { calls: number }> };
    return global.__marrowFormSaves?.[`${storeName}.${methodName}`]?.calls ?? 0;
  }, { storeName, methodName });
}

export async function releaseFormSave(page: Page, storeName: 'goalStore' | 'milestoneStore' | 'categoryStore', methodName: 'createGoal' | 'createMilestone' | 'createCategory') {
  await page.evaluate(({ storeName, methodName }) => {
    const global = window as typeof window & { __marrowFormSaves?: Record<string, { resolve?: () => void }> };
    global.__marrowFormSaves?.[`${storeName}.${methodName}`]?.resolve?.();
  }, { storeName, methodName });
}

export async function restoreFormSave(page: Page, storeName: 'goalStore' | 'milestoneStore' | 'categoryStore', methodName: 'createGoal' | 'createMilestone' | 'createCategory') {
  await page.evaluate(async ({ storeName, methodName }) => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => entry.name)
      .filter(name => new URL(name).pathname === '/src/stores/index.ts'))];
    if (urls.length !== 1) throw new Error(`Expected exactly one loaded store module URL; found ${urls.length}`);
    const stores = await import(urls[0]);
    const global = window as typeof window & { __marrowFormSaves?: Record<string, { original: (...args: unknown[]) => unknown }> };
    const original = global.__marrowFormSaves?.[`${storeName}.${methodName}`]?.original;
    if (original) stores[storeName][methodName] = original;
  }, { storeName, methodName });
}

export async function centerScrollMetrics(page: Page) {
  return page.locator('.clock-plane').evaluate(element => ({
    scrollTop: element.scrollTop,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    overflowY: getComputedStyle(element).overflowY,
    top: element.getBoundingClientRect().top,
    bottom: element.getBoundingClientRect().bottom,
  }));
}

/** Wheels the Hub center to an edge with native scrolling only; the page itself receives no wheel input. */
export async function scrollCenterToEdge(page: Page, edge: 'start' | 'end') {
  const plane = page.locator('.clock-plane');
  const box = await plane.boundingBox();
  if (!box) throw new Error('Expected the Hub center plane to render');
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, box.height - 8));
  for (let attempt = 0; attempt < 24; attempt++) {
    const metrics = await centerScrollMetrics(page);
    if (edge === 'start' ? metrics.scrollTop <= 1 : metrics.scrollHeight - metrics.clientHeight - metrics.scrollTop <= 1) break;
    await page.mouse.wheel(0, edge === 'start' ? -1200 : 1200);
  }
  return centerScrollMetrics(page);
}

export async function frameGeometry(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    const frame = document.querySelector<HTMLElement>('.hub-screen');
    const header = frame?.querySelector<HTMLElement>(':scope > div');
    const stage = frame?.querySelector<HTMLElement>('.split-plane');
    const footer = frame?.querySelector<HTMLElement>(':scope > footer');
    const rect = frame?.getBoundingClientRect();
    const headerRect = header?.getBoundingClientRect();
    const stageRect = stage?.getBoundingClientRect();
    const footerRect = footer?.getBoundingClientRect();
    return {
      viewport: { width: innerWidth, height: innerHeight },
      document: { scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight, clientWidth: root.clientWidth, clientHeight: root.clientHeight, scrollX, scrollY },
      body: { scrollWidth: body.scrollWidth, scrollHeight: body.scrollHeight, clientWidth: body.clientWidth, clientHeight: body.clientHeight },
      frame: rect && { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      header: headerRect && { top: headerRect.top, bottom: headerRect.bottom },
      stage: stageRect && { top: stageRect.top, bottom: stageRect.bottom },
      footer: footerRect && { top: footerRect.top, bottom: footerRect.bottom },
    };
  });
}
