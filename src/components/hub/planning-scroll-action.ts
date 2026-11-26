import { createSnapController, measureSnapGeometry } from './planning-scroll-snap';
export function planningSnap(node:HTMLElement, enabled=false) {
 const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const cards=()=>Array.from(node.children).filter((n):n is HTMLElement=>n instanceof HTMLElement&&(n.hasAttribute('data-goal-id')||n.hasAttribute('data-milestone-id')));
 const controller=createSnapController({
  read:()=>node.scrollTop,write:n=>{node.scrollTop=n;},pageSize:()=>node.clientHeight,
  measure:()=>{const style=getComputedStyle(node);const padding=parseFloat(style.paddingTop)||0;return measureSnapGeometry(cards().map(card=>{let top=card.offsetTop;let parent=card.offsetParent as HTMLElement|null;while(parent&&parent!==node){top+=parent.offsetTop;parent=parent.offsetParent as HTMLElement|null;}if(parent!==node){let base=node.offsetTop;let p=node.offsetParent as HTMLElement|null;while(p){base+=p.offsetTop;p=p.offsetParent as HTMLElement|null;}top-=base;}return {top,height:card.offsetHeight};}),node.clientHeight,node.scrollHeight,padding,parseFloat(style.paddingBottom)||0);},
  reducedMotion:media?.matches ?? false,
  clock:{now:()=>performance.now(),setTimeout:(fn,ms)=>window.setTimeout(fn,ms),clearTimeout:id=>window.clearTimeout(id),requestFrame:fn=>requestAnimationFrame(fn),cancelFrame:id=>cancelAnimationFrame(id)},
 });
 const cancel=()=>controller.cancel();
 const preference=()=>controller.setReducedMotion(media?.matches ?? false);
 const wheel=(event:WheelEvent)=>{
  if(!enabled)return;
  if((event.target as Element)?.closest?.('[data-linked-goal-scroll]')||!event.cancelable||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||Math.abs(event.deltaY)<=Math.abs(event.deltaX)){cancel();return;}
  if(controller.wheel(event.deltaY,event.deltaMode))event.preventDefault();
 };
 const resize=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(cancel);
 function observe(){resize?.disconnect();resize?.observe(node);cards().forEach(card=>resize?.observe(card));}
 const mutation=new MutationObserver(()=>{cancel();observe();});
 mutation.observe(node,{childList:true,subtree:true});observe();
 node.addEventListener('wheel',wheel,{passive:false});
 for(const type of ['keydown','pointerdown','touchstart','focusin'])node.addEventListener(type,cancel,{passive:true});
 media?.addEventListener('change',preference);
 return {update(value:boolean){cancel();enabled=value;observe();},destroy(){cancel();resize?.disconnect();mutation.disconnect();media?.removeEventListener('change',preference);node.removeEventListener('wheel',wheel);for(const type of ['keydown','pointerdown','touchstart','focusin'])node.removeEventListener(type,cancel);}};
}
