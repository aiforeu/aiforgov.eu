/* One silent pass when the chapter link comes into view. It can be
   repeated by pointing to the character or focusing the link. */
(()=>{
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 const clips=new Map(),sheet=new Image();
 let ready;
 const play=actor=>{
  const state=clips.get(actor);
  if(!state||!state.visible||document.hidden||state.playing||quiet.matches||navigator.connection?.saveData)return;
  state.playing=true;
  if(!ready){sheet.src='/assets/wizard/next-steps.webp?v=ac241e9f4165';ready=sheet.decode()}
  ready.then(()=>{
   if(!state.playing||!actor.isConnected)return;
   let start, prior=-1;
   actor.style.setProperty('--next-atlas','url("'+sheet.src+'")');
   function render(now){
    if(!state.playing)return;
    if(!actor.isConnected || document.hidden || !state.visible || quiet.matches)return state.stop();
    start??=now;
    const frame=Math.floor((now-start)*.030);
    if(frame>=72)return state.stop();
    if(frame!==prior){
     actor.style.setProperty('--x',(frame%8)*100/7+'%');
     actor.style.setProperty('--y',Math.floor(frame/8)*100/8+'%');
     if(prior<0)actor.toggleAttribute('data-pointing',true);
     prior=frame;
    }
    state.raf=requestAnimationFrame(render);
   }
   state.raf=requestAnimationFrame(render);
  },()=>state.stop());
 };
 const watch=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const state=clips.get(entry.target);if(!state)continue;
   if(!entry.isIntersecting){state.visible=false;state.stop()}
   else if(entry.intersectionRatio>=.48 && !state.visible){state.visible=true;play(entry.target)}
  }
 },{threshold:[0,.48]});
 function update(){
  for(const [actor,state] of clips){
   if(actor.isConnected)continue;
   state.stop();watch.unobserve(actor);clips.delete(actor);
  }
  document.querySelectorAll('.wf-onward .wf-pass').forEach(actor=>{
   if(clips.has(actor))return;
   const state={playing:false,visible:false,raf:0,stop(){
    this.playing=false;cancelAnimationFrame(this.raf);delete actor.dataset.pointing;
   }};
   clips.set(actor,state);watch.observe(actor);
   actor.closest('.wf-onward').addEventListener('focus',()=>play(actor));
   actor.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')play(actor)});
  });
 }
 update();
 const outlet=document.getElementById('root');
 if(outlet)new MutationObserver(events=>{
  if(events.some(e=>[...e.addedNodes,...e.removedNodes].some(n=>
   n.nodeType===1&&(n.matches('.wf-pass')||n.querySelector('.wf-pass')))))update();
 }).observe(outlet,{subtree:true,childList:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const state of clips.values())state.stop()});
})();
