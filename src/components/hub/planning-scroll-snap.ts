/** Layout coordinates, independent of hover transforms and DOM state. */
export interface CardMeasure { top: number; height: number }
export function snapStops(cards: CardMeasure[], viewport: number, content: number, padding: number): number[] {
 const max = Math.max(0, content - viewport);
 const clamp = (n: number) => Math.max(0, Math.min(max, n));
 const stops = [0, max];
 for (const card of cards) {
  stops.push(clamp(card.top - padding));
  if (card.height > viewport - 2 * padding) stops.push(clamp(card.top + card.height - viewport + padding));
 }
 return stops.sort((a,b) => a-b).filter((n,i,a) => i === 0 || n-a[i-1] > 1);
}
export function nextStop(stops: number[], position: number, direction: number): number {
 return direction > 0 ? stops.find(n => n > position + 1) ?? stops[stops.length-1] ?? position
  : [...stops].reverse().find(n => n < position - 1) ?? stops[0] ?? position;
}

export interface SnapGeometry { max: number; stops: number[]; ranges: {start:number; end:number}[] }
export function measureSnapGeometry(cards: CardMeasure[], viewport:number, content:number, topPadding:number, bottomPadding=topPadding): SnapGeometry {
 const max=Math.max(0,content-viewport), clamp=(n:number)=>Math.max(0,Math.min(max,n));
 const ranges=cards.filter(c=>c.height>viewport-topPadding-bottomPadding).map(c=>({start:clamp(c.top-topPadding),end:clamp(c.top+c.height-viewport+bottomPadding)}));
 const stops=[0,max,...cards.map(c=>clamp(c.top-topPadding)),...ranges.map(r=>r.end)].sort((a,b)=>a-b).filter((n,i,a)=>i===0||n-a[i-1]>1);
 return {max,stops,ranges};
}
export interface SnapClock {
 now():number;
 setTimeout(fn:()=>void,delay:number):number;
 clearTimeout(id:number):void;
 requestFrame(fn:(time:number)=>void):number;
 cancelFrame(id:number):void;
}
/** Call only for eligible local wheel input; cancel before native input or layout changes. */
export function createSnapController(options:{measure:()=>SnapGeometry;read:()=>number;write:(n:number)=>void;clock:SnapClock;reducedMotion?:boolean;pageSize:()=>number}) {
 const {clock}=options;
 let reduced=options.reducedMotion??false, timer:number|undefined, frame:number|undefined, target:number|undefined;
 let gesture:{origin:number;position:number;sum:number;geometry:SnapGeometry;range?:{start:number;end:number}}|undefined;
 function cancel(){if(timer!==undefined)clock.clearTimeout(timer);if(frame!==undefined)clock.cancelFrame(frame);timer=frame=target=undefined;gesture=undefined;}
 function settle(destination:number){
  target=destination;
  if(reduced){options.write(destination);target=undefined;return;}
  const start=options.read(), began=clock.now();
  const tick=()=>{const t=Math.min(1,(clock.now()-began)/220);options.write(start+(destination-start)*(1-(1-t)**3));if(t<1)frame=clock.requestFrame(tick);else {options.write(destination);frame=target=undefined;}};
  frame=clock.requestFrame(tick);
 }
 return {
  wheel(delta:number,mode=0):boolean {
   const geometry=gesture?.geometry??options.measure();if(geometry.max<=0||delta===0)return false;
   delta*=mode===1?16:mode===2?options.pageSize():1;
   if(!gesture){cancel();const origin=options.read();const range=geometry.ranges.find(r=>origin>=r.start-1&&origin<=r.end+1&&(delta>0?origin<r.end-1:origin>r.start+1));gesture={origin,position:origin,sum:0,geometry,range};}
   const g=gesture;g.sum+=delta;
   if(g.range){g.position=Math.max(g.range.start,Math.min(g.range.end,g.position+delta));options.write(g.position);}
   else if(!reduced){const neighbor=nextStop(g.geometry.stops,g.origin,Math.sign(g.sum));const distance=Math.abs(neighbor-g.origin);options.write(Math.max(0,Math.min(geometry.max,g.origin+Math.sign(g.sum)*Math.min(Math.abs(g.sum),48,distance*.45))));}
   if(timer!==undefined)clock.clearTimeout(timer);
   timer=clock.setTimeout(()=>{timer=undefined;gesture=undefined;if(!g.range)settle(Math.abs(g.sum)>=16?nextStop(g.geometry.stops,g.origin,Math.sign(g.sum)):g.origin);},120);
   return true;
  },
  cancel,
  setReducedMotion(value:boolean){reduced=value;if(value&&target!==undefined){const destination=target;if(frame!==undefined)clock.cancelFrame(frame);frame=target=undefined;options.write(destination);}},
 };
}
