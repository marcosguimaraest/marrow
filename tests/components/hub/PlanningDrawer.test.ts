// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount, type ComponentProps } from 'svelte';
import PlanningDrawer from '../../../src/components/hub/PlanningDrawer.svelte';
import { categoryFixtures, goalFixture, milestoneFixture } from '../../../src/components/hub/hub.fixtures';

const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach(fn => fn()));

function render(props: ComponentProps<typeof PlanningDrawer> = {}) {
  const target = document.createElement('div');
  const component = mount(PlanningDrawer, { target, props });
  cleanup.push(() => { void unmount(component); });
  return target;
}

const goals = [
  goalFixture({ id: 'fixed', title: 'Ler todo dia', type: 'FIXED_DAILY' }),
  goalFixture({ id: 'daily', title: 'Entregar hoje', type: 'DAILY' }),
  goalFixture({ id: 'cycle', title: 'Entregar no ciclo', type: 'CYCLE' }),
  goalFixture({ id: 'hidden', title: 'Meta desativada', isActive: false }),
];

describe('PlanningDrawer', () => {
  it('renders counted tabs, goal filters, rich cards and the creation callback', () => {
    const onSelectTab = vi.fn();
    const onSelectFilter = vi.fn();
    const onNewGoal = vi.fn();
    const target = render({ goals, milestones: [milestoneFixture()], categories: categoryFixtures, onSelectTab, onSelectFilter, onNewGoal });
    expect(target.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toMatch(/METAS\s*3/);
    expect(target.querySelector('[role="tab"][aria-selected="false"]')?.textContent).toMatch(/MARCOS\s*1/);
    expect(target.querySelectorAll('[data-goal-id]')).toHaveLength(3);
    target.querySelector<HTMLButtonElement>('[data-tab="MARCOS"]')!.click();
    target.querySelector<HTMLButtonElement>('[data-goal-filter="FIXED"]')!.click();
    target.querySelector<HTMLButtonElement>('[data-create]')!.click();
    expect(onSelectTab).toHaveBeenCalledWith('MARCOS');
    expect(onSelectFilter).toHaveBeenCalledWith('FIXED');
    expect(onNewGoal).toHaveBeenCalledOnce();
    expect(target.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain('METAS');
  });

  it.each([['FIXED', 'fixed'], ['DAILY', 'daily'], ['CYCLE', 'cycle']] as const)('filters the full goal list for %s', (goalFilter, id) => {
    const target = render({ goals, goalFilter });
    expect(target.querySelectorAll('[data-goal-id]')).toHaveLength(1);
    expect(target.querySelector('[data-goal-id]')?.getAttribute('data-goal-id')).toBe(id);
    expect(target.querySelector(`[data-goal-filter="${goalFilter}"]`)?.getAttribute('aria-pressed')).toBe('true');
  });

  it('forwards card selection and context menus with category and milestone data', () => {
    const item = goalFixture({ milestoneId: 'milestone-launch' });
    const onSelectGoal = vi.fn();
    const onContextMenuGoal = vi.fn();
    const target = render({ goals: [item], milestones: [milestoneFixture()], categories: categoryFixtures, selectedGoalId: item.goal.id, onSelectGoal, onContextMenuGoal });
    expect(target.textContent).toContain('Lançar a nova versão');
    expect(target.textContent).toContain('CÓDIGO & DEV');
    target.querySelector<HTMLElement>('[data-goal-id] [aria-pressed]')!.click();
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu da meta"]')!.click();
    expect(onSelectGoal).toHaveBeenCalledWith(item.goal.id);
    expect(onContextMenuGoal).toHaveBeenCalledWith(expect.any(MouseEvent), item.goal);
  });

  it('uses milestone filters and the new milestone action on the MARCOS tab', () => {
    const onSelectMilestoneFilter = vi.fn();
    const onNewMilestone = vi.fn();
    const milestones = [milestoneFixture(), milestoneFixture({ id: 'archived', title: 'Projeto arquivado', status: 'ARCHIVED' }), milestoneFixture({ id: 'abandoned', status: 'ABANDONED' })];
    const target = render({ activeTab: 'MARCOS', milestoneFilter: 'ARCHIVED', milestones, onSelectMilestoneFilter, onNewMilestone });
    expect(target.querySelectorAll('[data-milestone-id]')).toHaveLength(2);
    expect(target.textContent).toContain('NOVO MARCO');
    expect(target.querySelector('[data-goal-filter]')).toBeNull();
    target.querySelector<HTMLButtonElement>('[data-milestone-filter="COMPLETED"]')!.click();
    target.querySelector<HTMLButtonElement>('[data-create]')!.click();
    expect(onSelectMilestoneFilter).toHaveBeenCalledWith('COMPLETED');
    expect(onNewMilestone).toHaveBeenCalledOnce();
  });

  it('forwards expanded milestone actions and linked goal actions through real cards', () => {
    const child = goalFixture();
    const item = milestoneFixture({}, [child]);
    const onToggleExpandMilestone = vi.fn();
    const onNewGoalForMilestone = vi.fn();
    const onContextMenuMilestone = vi.fn();
    const target = render({ activeTab: 'MARCOS', milestones: [item], expandedMilestoneIds: new Set([item.milestone.id]), onToggleExpandMilestone, onNewGoalForMilestone, onContextMenuMilestone });
    target.querySelector<HTMLButtonElement>('button[data-link-goal]')!.click();
    target.querySelector<HTMLButtonElement>('button[aria-label^="Abrir menu do marco"]')!.click();
    expect(onNewGoalForMilestone).toHaveBeenCalledWith(item.milestone.id);
    expect(onContextMenuMilestone).toHaveBeenCalledWith(expect.any(MouseEvent), item.milestone);
    expect(onToggleExpandMilestone).not.toHaveBeenCalled();
    target.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    expect(onToggleExpandMilestone).toHaveBeenCalledWith(item.milestone.id);
  });

  it('distinguishes cycle allocation from today’s daily budget without inventing a cycle capacity', () => {
    const target = render({ cycleAllocatedSec: 36000, availableEnergySec: 5400 });
    expect(target.textContent).toContain('ALOCADO NO CICLO');
    expect(target.textContent).toContain('10h');
    expect(target.textContent).toContain('DISPONÍVEL HOJE');
    expect(target.textContent).toContain('1h 30m');
    expect(target.textContent).toContain('orçamento diário');
    const bar = target.querySelector('[role="progressbar"][aria-label="Alocação do ciclo em relação ao saldo de hoje"]');
    expect(bar?.getAttribute('aria-valuenow')).toBe('100');
    expect(bar?.getAttribute('aria-valuetext')).toContain('10h alocadas no ciclo');
    expect(bar?.getAttribute('aria-valuetext')).toContain('1h 30m disponíveis hoje');
  });

  it.each([[900, 3600, 25], [0, 0, 0], [3600, 0, 100], [-60, -60, 0]])('clamps the comparison bar for %s allocated seconds and %s available seconds', (cycleAllocatedSec, availableEnergySec, expected) => {
    const target = render({ cycleAllocatedSec, availableEnergySec });
    const bar = target.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe(String(expected));
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.querySelector<HTMLElement>('[data-energy-fill]')?.style.width).toBe(`${expected}%`);
  });

  it('uses unique tab and panel relationships when previews mount more than one drawer', () => {
    const first = render();
    const second = render();
    const firstPanel = first.querySelector('[role="tabpanel"]')!;
    const secondPanel = second.querySelector('[role="tabpanel"]')!;
    expect(firstPanel.id).toBeTruthy();
    expect(firstPanel.id).not.toBe(secondPanel.id);
    for (const target of [first, second]) {
      const panel = target.querySelector('[role="tabpanel"]')!;
      expect(target.querySelector('[aria-selected="true"]')?.getAttribute('aria-controls')).toBe(panel.id);
      expect(panel.getAttribute('aria-labelledby')).toBe(target.querySelector('[aria-selected="true"]')?.id);
    }
  });

  it('provides useful empty states and safe defaults for both tabs', () => {
    expect(render().textContent).toContain('Nenhuma meta neste filtro');
    expect(render({ activeTab: 'MARCOS' }).textContent).toContain('Nenhum marco neste filtro');
  });
});

import { planningSnap } from '../../../src/components/hub/planning-scroll-action';
it('opts into local snapping and cancels native input and teardown',()=>{
 vi.useFakeTimers();
 const panel=document.createElement('div'); const card=document.createElement('article');card.dataset.goalId='a';panel.append(card);
 Object.defineProperties(panel,{clientHeight:{value:100},scrollHeight:{value:400}});
 Object.defineProperties(card,{offsetTop:{value:100},offsetHeight:{value:100}});
 const listeners=new Set<()=>void>();
 vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener:(_:string,fn:()=>void)=>listeners.add(fn),removeEventListener:(_:string,fn:()=>void)=>listeners.delete(fn)}));
 const observers:{fn:()=>void}[]=[];
 vi.stubGlobal('ResizeObserver',class{constructor(fn:()=>void){observers.push({fn});}observe(){}disconnect(){}});
 const action=planningSnap(panel,false);
 const other=panel.cloneNode(true) as HTMLElement;const isolated=planningSnap(other,true);
 other.dispatchEvent(new WheelEvent('wheel',{deltaY:40,cancelable:true}));isolated.destroy();
 const wheel=(init:WheelEventInit={})=>{const e=new WheelEvent('wheel',{deltaY:40,cancelable:true,bubbles:true,...init});panel.dispatchEvent(e);return e;};
 expect(wheel().defaultPrevented).toBe(false);action.update(true);
 expect(wheel().defaultPrevented).toBe(true);vi.advanceTimersByTime(120);expect(panel.scrollTop).toBe(100);
 for(const init of [{deltaX:80},{ctrlKey:true},{cancelable:false}])expect(wheel(init).defaultPrevented).toBe(false);
 const nested=document.createElement('div');nested.dataset.linkedGoalScroll='';panel.append(nested);
 const e=new WheelEvent('wheel',{deltaY:50,bubbles:true,cancelable:true});nested.dispatchEvent(e);expect(e.defaultPrevented).toBe(false);
 for(const event of ['keydown','pointerdown','touchstart','focusin']){wheel();panel.dispatchEvent(new Event(event));vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(100);}
 wheel();observers[0].fn();vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(100);
 wheel();action.update(false);vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(100);
 action.update(true);wheel();action.destroy();vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(100);expect(listeners.size).toBe(0);
 vi.useRealTimers();vi.unstubAllGlobals();
});



import { flushSync } from 'svelte';
import { reactiveProps } from '../../../src/components/hub/planning-test-state.svelte';
function snapEnvironment() {
 vi.useFakeTimers();
 vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener(){},removeEventListener(){}}));
 const callbacks:(()=>void)[]=[];
 vi.stubGlobal('ResizeObserver',class {constructor(fn:()=>void){callbacks.push(fn);}observe(){}disconnect(){}});
 return callbacks;
}
function mockPanel(panel:HTMLElement) {
 Object.defineProperties(panel,{clientHeight:{configurable:true,value:100},scrollHeight:{configurable:true,value:600}});
 Array.from(panel.children).forEach((card,index)=>Object.defineProperties(card,{offsetTop:{configurable:true,value:index*150},offsetHeight:{configurable:true,value:80},offsetParent:{configurable:true,value:panel}}));
}
function sendWheel(panel:HTMLElement) { const event=new WheelEvent('wheel',{deltaY:40,cancelable:true,bubbles:true});panel.dispatchEvent(event);return event; }
it('mounted drawer defaults off and cancels pending gestures for every parent presentation change',async()=>{
 snapEnvironment();
 const props=reactiveProps<ComponentProps<typeof PlanningDrawer>>({goals:goals.slice(0,3),milestones:[milestoneFixture()]});
 const target=document.createElement('div');
 const component=mount(PlanningDrawer,{target,props});flushSync();
 const panel=target.querySelector<HTMLElement>('[role=tabpanel]')!;mockPanel(panel);
 expect(sendWheel(panel).defaultPrevented).toBe(false);
 // Svelte component props are updated through a reactive proxy, as in the parent.
 for(const change of [()=>{props.snapEnabled=false;},()=>{props.activeTab='MARCOS';},()=>{props.goalFilter='FIXED';},()=>{props.goals=[goalFixture({id:'replacement'})];},()=>{props.milestoneFilter='ALL';},()=>{props.expandedMilestoneIds=new Set(['milestone-launch']);}]){
  props.snapEnabled=true;props.activeTab='METAS';props.goalFilter='ALL';flushSync();mockPanel(panel);panel.scrollTop=0;
  expect(sendWheel(panel).defaultPrevented).toBe(true);
  change();flushSync();await Promise.resolve();vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(0);
 }
 await unmount(component);vi.useRealTimers();vi.unstubAllGlobals();
});
it('resize cancels pending work and next input measures expanded direct roots while excluding nested goals',()=>{
 const callbacks=snapEnvironment();
 const panel=document.createElement('div');panel.innerHTML='<article data-milestone-id="a"><article data-goal-id="nested"></article></article><article data-milestone-id="b"></article>';
 mockPanel(panel);
 const nested=panel.querySelector<HTMLElement>('[data-goal-id]')!;
 Object.defineProperties(nested,{offsetTop:{value:50},offsetHeight:{value:20},offsetParent:{value:panel}});
 const action=planningSnap(panel,true);
 sendWheel(panel);callbacks[0]();vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(0);
 sendWheel(panel);vi.advanceTimersByTime(120);expect(panel.scrollTop).toBe(150);
 panel.scrollTop=0;
 Object.defineProperty(panel.children[1],'offsetTop',{configurable:true,value:250});
 Object.defineProperty(panel.children[0],'offsetHeight',{configurable:true,value:180});callbacks[0]();
 sendWheel(panel);expect(panel.scrollTop).toBe(40);callbacks[0]();vi.advanceTimersByTime(500);expect(panel.scrollTop).toBe(40);
 panel.scrollTop=80;sendWheel(panel);vi.advanceTimersByTime(120);expect(panel.scrollTop).toBe(250);
 action.destroy();vi.useRealTimers();vi.unstubAllGlobals();
});

it('resize during an active easing frame preserves the visible position',()=>{
 const callbacks=snapEnvironment();
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));
 const panel=document.createElement('div');panel.innerHTML='<article data-goal-id="a"></article><article data-goal-id="b"></article>';mockPanel(panel);
 const frames=new Map<number,FrameRequestCallback>();let id=0;
 vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{frames.set(++id,fn);return id;});vi.stubGlobal('cancelAnimationFrame',(key:number)=>frames.delete(key));
 const action=planningSnap(panel,true);sendWheel(panel);vi.advanceTimersByTime(120);vi.advanceTimersByTime(50);
 const frame=[...frames.values()][0];frames.clear();frame(performance.now());const visible=panel.scrollTop;expect(visible).toBeGreaterThan(40);
 callbacks[0]();expect(frames.size).toBe(0);vi.advanceTimersByTime(1000);expect(panel.scrollTop).toBe(visible);
 action.destroy();vi.useRealTimers();vi.unstubAllGlobals();
});
