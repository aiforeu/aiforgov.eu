/* Presentation only. The shared consent module owns all decisions and statistics. */
(() => {
  const box = document.getElementById('cookie-auswahl');
  const film = document.querySelector('[data-wizard="hello"] video, .vc-light video');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  if (!box || !film || !('IntersectionObserver' in window) ||
      location.hash || quiet.matches || navigator.connection?.saveData) return;

  const pending = new AbortController();
  const {signal} = pending;
  let previous = 0, done = false;
  // A looping film has no 'ended' event. Follow its real clock through the join.
  // Never rely on a timeout to interrupt an active performance or an open dialog.
  function release(manual=false) {
    if (signal.aborted) return;
    if (!manual) {
      if (!done || document.hidden || document.querySelector('dialog[open]')) return;
      // The short call can outlast the first gesture. Keep its captions clear.
      for (const call of document.querySelectorAll('audio')) {
        if (!call.paused && !call.ended && !call.error) return;
      }
    }
    pending.abort();
    box.removeAttribute('data-await-intro');
    if (!manual && !box.hidden) box.dataset.softEntry='';
  }
  function showAfterIntro() {
    done = true;
    release();
  }
  function position() {
    const t=film.currentTime;
    if (film.duration && previous > film.duration*.72 && t < previous-.3) showAfterIntro();
    previous=t;
  }
  function bypass() { release(true); }
  document.querySelector('[data-cookie-einstellungen]')?.addEventListener('click',bypass,{capture:true,signal});
  window.addEventListener('hashchange',()=>{ if (location.hash==='#cookie-auswahl') bypass(); },{signal});
  document.addEventListener('visibilitychange',()=>release(),{signal});
  for (const name of ['close','pause','ended','error','emptied']) {
    document.addEventListener(name,()=>release(),{capture:true,signal});
  }
  for (const name of ['timeupdate','seeked']) film.addEventListener(name,position,{signal});
  for (const name of ['error','ended']) film.addEventListener(name,showAfterIntro,{signal});
  quiet.addEventListener('change',()=>{if(quiet.matches) showAfterIntro();},{signal});
  const stage=film.parentElement;
  const state=new MutationObserver(()=>{
    if (stage.dataset.state==='still') showAfterIntro();
  });
  state.observe(stage,{attributes:true,attributeFilter:['data-state']});
  // People may skip the opening, or their browser may block media before loading.
  // A skipped scene must never prevent access to the choice.
  const backup=window.setTimeout(()=>{
    if (film.paused || film.readyState<2) showAfterIntro();
    else film.addEventListener('pause',showAfterIntro,{signal,once:true});
  },film.closest('.vc-light') ? 8900 : 13600);
  signal.addEventListener('abort',()=>{clearTimeout(backup);state.disconnect();},{once:true});
  box.dataset.awaitIntro='';
  if(stage.dataset.state==='still')showAfterIntro();
  box.addEventListener('animationend',()=>{delete box.dataset.softEntry;},{once:true});
})();
