import { describe, expect, it } from 'vitest';
import { snapStops, nextStop } from '../../../src/components/hub/planning-scroll-snap';
describe('planning snap geometry', () => {
 it('clamps, deduplicates and includes tall card ends', () => {
  expect(snapStops([{top: 12,height: 80},{top:104,height:400}], 200, 520,12)).toEqual([0,92,316,320]);
 });
 it('selects the first destination in either direction from intermediate positions', () => {
  expect(nextStop([0,92,316,320],100,1)).toBe(316);
  expect(nextStop([0,92,316,320],100,-1)).toBe(92);
  expect(nextStop([0],0,1)).toBe(0);
  expect(snapStops([],200,100,12)).toEqual([0]);
 });
});

import { createSnapController, measureSnapGeometry } from '../../../src/components/hub/planning-scroll-snap';
function harness(reduced = false, tall = false) {
 let time = 0, position = 0, id = 0;
 const jobs = new Map<number, {at:number; fn:()=>void}>();
 const schedule = (fn:()=>void, delay:number) => { jobs.set(++id,{at:time+delay,fn}); return id; };
 const geometry = measureSnapGeometry(tall ? [{top:0,height:100},{top:100,height:400},{top:500,height:100}] : [{top:0,height:100},{top:100,height:100},{top:200,height:100},{top:300,height:100}],100,tall?600:400,0,0);
 const controller = createSnapController({measure:()=>geometry,read:()=>position,write:n=>position=n,clock:{now:()=>time,setTimeout:schedule,clearTimeout:n=>jobs.delete(n),requestFrame:fn=>schedule(()=>fn(time),10),cancelFrame:n=>jobs.delete(n)},pageSize:()=>100,reducedMotion:reduced});
 return {controller, get position(){return position;}, advance(ms:number){const end=time+ms; while(true){const job=[...jobs].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0]; if(!job)break; time=job[1].at;jobs.delete(job[0]);job[1].fn();}time=end;}};
}
it('supports asymmetric padding and tall continuous intervals',()=>{
 expect(measureSnapGeometry([{top:10,height:300}],100,330,10,20)).toEqual({max:230,stops:[0,230],ranges:[{start:0,end:230}]});
 const h=harness(false,true); h.controller.wheel(1200);h.advance(340);expect(h.position).toBe(100);
 h.controller.wheel(1000);expect(h.position).toBe(400);h.controller.wheel(1000);h.advance(340);expect(h.position).toBe(400);
 h.controller.wheel(1000);h.advance(340);expect(h.position).toBe(500);
 h.controller.wheel(-1000);h.advance(340);expect(h.position).toBe(400);
 h.controller.wheel(-50);expect(h.position).toBe(350);h.advance(340);expect(h.position).toBe(350);
});
it('groups inertia, follows within bounds and settles one neighbor with cubic deceleration',()=>{
 const h=harness();h.controller.wheel(10000);expect(h.position).toBe(45);
 h.advance(100);h.controller.wheel(2);h.advance(100);h.controller.wheel(1);h.advance(119);expect(h.position).toBe(45);
 h.advance(1);h.advance(50);const a=h.position;h.advance(50);const b=h.position;h.advance(50);const c=h.position;
 expect(a).toBeGreaterThan(45);expect(b-a).toBeGreaterThan(c-b);h.advance(70);expect(h.position).toBe(100);
});
it('normalizes lines and pages, accumulates small deltas and reverses signed balance',()=>{
 const h=harness(true);h.controller.wheel(1,1);h.advance(120);expect(h.position).toBe(100);
 h.controller.wheel(1,2);h.advance(120);expect(h.position).toBe(200);
 for(let i=0;i<8;i++){h.controller.wheel(-2);h.advance(10);}h.advance(120);expect(h.position).toBe(100);
 h.controller.wheel(30);h.controller.wheel(-50);h.advance(120);expect(h.position).toBe(0);
 h.controller.wheel(-100);h.advance(120);expect(h.position).toBe(0);
});
it('returns subthreshold gestures and restarts adjustment from visible position',()=>{
 const h=harness();h.controller.wheel(10);expect(h.position).toBe(10);h.advance(340);expect(h.position).toBe(0);
 h.controller.wheel(100);h.advance(170);expect(h.position).toBeGreaterThan(45);h.controller.wheel(-20);h.advance(340);expect(h.position).toBe(0);
});
it('reduces motion immediately and cancels all delayed writes',()=>{
 const h=harness();h.controller.wheel(50);h.advance(150);h.controller.setReducedMotion(true);expect(h.position).toBe(100);
 h.controller.wheel(50);expect(h.position).toBe(100);h.controller.cancel();h.advance(1000);expect(h.position).toBe(100);
});

it('retains fractional tall-card deltas despite rounded DOM writes and clamps reversal per event',()=>{
 let position=50;
 const controller=createSnapController({measure:()=>({max:400,stops:[0,300,400],ranges:[{start:0,end:300}]}),read:()=>position,write:n=>{position=Math.round(n);},pageSize:()=>100,clock:{now:()=>0,setTimeout:()=>1,clearTimeout(){},requestFrame:()=>1,cancelFrame(){}}});
 for(let i=0;i<80;i++)controller.wheel(.25);
 expect(position).toBe(70);
 controller.wheel(1000);expect(position).toBe(300);
 controller.wheel(-.75);expect(position).toBe(299);
 controller.cancel();controller.wheel(-1000);expect(position).toBe(0);
});
