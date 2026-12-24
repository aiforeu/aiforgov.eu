// Preserve shared links to the team without repeating the directory on the homepage.
function companyBookmark() {
  const name=location.hash.slice(1);
  if(!['team','haltung','people-title','michael-ramich','maximilian-schwarz','jason-rickert'].includes(name))return;
  const page=new URL('/unternehmen.html',location.origin);
  const language=new URLSearchParams(location.search).get('lang');
  if(language)page.searchParams.set('lang',language);
  page.hash=name==='haltung'?'geschichte':name==='people-title'?'team':name;
  location.replace(page.href);
}
companyBookmark();
window.addEventListener('hashchange',companyBookmark);
// The audio cue, words and highlighted stage all follow the same local track.
(() => {
  const block=document.querySelector('[data-sample]'), flow=document.querySelector('[data-conversation]');
  const audio=block.querySelector('audio'), action=block.querySelector('[data-call-play]');
  const lines=[...block.querySelectorAll('[data-at]')];
  const labels=[...action.querySelectorAll('[data-call-action]')];
  const prompts=[...action.querySelectorAll('[data-call-prompt]')];
  const trace=action.querySelector('.listen-progress');
  const clock=action.querySelector('.listen-time');
  const start=0;
  // The cut ends before the spoken answer. Switching the warehouse state
  // therefore never contradicts what the visitor is hearing.
  const options=block.querySelector('fieldset');
  function chooseStatus() {
    const confirmed=options.querySelector(':checked')?.value==='confirmed';
    block.toggleAttribute('data-confirmed',confirmed);
    block.querySelector('.delivery-open').setAttribute('aria-hidden',String(confirmed));
    block.querySelector('.delivery-confirmed').setAttribute('aria-hidden',String(!confirmed));
  }
  options.addEventListener('change',chooseStatus);
  window.addEventListener('pageshow',chooseStatus);
  chooseStatus();
  let failed=false;
  function paint() {
    const speaking=!audio.paused&&!audio.ended&&!failed;
    const time=audio.currentTime;
    const state=failed?'read':speaking?'pause':'play';
    const prompt=audio.ended?'again':time>start?'resume':'start';
    block.toggleAttribute('data-playing',speaking);
    labels.forEach(label=>{label.hidden=label.dataset.callAction!==state});
    prompts.forEach(label=>{label.hidden=label.dataset.callPrompt!==prompt});
    const duration=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:11;
    const progress=Math.min(1,Math.max(0,time/duration));
    const remaining=Math.ceil(audio.ended?duration:Math.max(0,duration-time));
    clock.textContent='0:'+String(remaining).padStart(2,'0');
    trace.style.setProperty('--remaining',((1-progress)*100).toFixed(2)+'%');
    const active=!audio.ended&&!failed?lines.reduce((index,line,i)=>Number(line.dataset.at)<=time?i:index,-1):-1;
    lines.forEach((line,i)=>{if(line.hidden===(active===i)) line.hidden=i!==active});
    flow.dataset.step=!speaking?'':active<3?'0':'1';
  }
  function unavailable(){
    if(failed)return;
    failed=true;
    audio.pause();
    paint();
    action.removeAttribute('role');
    action.querySelector('.listen-track').setAttribute('hidden','');
    clock.hidden=true;
    const target=new URL(action.href);
    target.searchParams.set('text','1');
    action.href=target.pathname+target.search+target.hash;
  }
  audio.addEventListener('aiforeu:audio-stopped',unavailable);
  audio.addEventListener('error',unavailable);
  action.addEventListener('keydown',e=>{if(!failed&&e.key===' '){e.preventDefault();if(!e.repeat)action.click()}});
  action.addEventListener('click',event=>{
    if(failed||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const replay=audio.ended;
    if(!audio.paused&&!replay){audio.pause();return}
    // WebKit can expose the end before it dispatches the last pause.
    // Cancel those pending events before a very quick restart.
    if(replay&&!audio.paused)audio.load();
    if(replay||audio.currentTime===0)audio.currentTime=start;
    audio.play().catch(err=>{if(err.name!=='AbortError')unavailable()});
  });
  for(const name of ['play','playing','timeupdate','pause','ended','error','seeked','loadedmetadata'])audio.addEventListener(name,paint);
})();
/* Share the original intersection film across both sections. Measure only
   during the handoff. The normal document scroll drives every frame. */
(() => {
  const box=document.querySelector('.project-reel');
  if(!box)return;
  // A translated page can have a different height above a direct link.
  // Align it once, unless the visitor has already taken over or returned via history.
  const link=document.getElementById(location.hash.slice(1));
  if(box.contains(link)&&performance.getEntriesByType('navigation')[0]?.type==='navigate'){
    const controller=new AbortController();
    const {signal}=controller;
    for(const type of ['wheel','touchstart','keydown','pointerdown','hashchange','pagehide']){
      addEventListener(type,()=>controller.abort(),{signal,passive:true});
    }
    const align=async()=>{
      if(document.readyState!=='complete'){
        await new Promise(resolve=>addEventListener('load',resolve,{once:true}));
      }
      await new Promise(requestAnimationFrame);
      await document.fonts.ready;
      if(signal.aborted||location.hash!=='#'+link.id)return;
      link.scrollIntoView({block:'start',behavior:'instant'});
      controller.abort();
    };
    if(window.AiforeuLanguage?.ready)align();
    else addEventListener('aiforeu:language-ready',align,{once:true,signal});
  }
  const shot=box.querySelector('.film-hero-media');
  const lead=box.querySelector('.home-references');
  const section=box.querySelector('.home-traffic');
  const still=matchMedia('(prefers-reduced-motion:reduce), (max-height:490px)');
  if(!shot||!lead||!section||!('IntersectionObserver' in window))return;
  let collecting=false,frame=0;
  function paint(){
    frame=0;
    const rect=shot.getBoundingClientRect();
    const progress=Math.min(1,Math.max(0,(rect.bottom-section.getBoundingClientRect().top)/Math.max(1,rect.height)));
    const eased=progress*progress*(3-2*progress);
    shot.style.setProperty('--flight-scale',(1+.115*(1-eased)).toFixed(4));
    const fade=Math.max(0,(progress-.34)/.66);
    lead.style.setProperty('--veil',(1-fade*fade*(3-2*fade)).toFixed(4));
  }
  function queue(){if(!frame)frame=requestAnimationFrame(paint)}
  function activity(next){
    if(collecting===next)return;
    collecting=next;
    if(next){
      addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);queue();
    }else{
      removeEventListener('scroll',queue);removeEventListener('resize',queue);
      if(frame)cancelAnimationFrame(frame);frame=0;
    }
  }
  const watch=new IntersectionObserver(entries=>activity(entries.at(-1).isIntersecting&&!still.matches));
  function setup(){
    watch.disconnect();activity(false);
    shot.style.removeProperty('--flight-scale');lead.style.removeProperty('--veil');
    if(!still.matches)watch.observe(box);
  }
  still.addEventListener('change',setup);setup();
})();
