/* The film clock runs continuously during interaction. Only visible scenes load.
   Each film loops in the browser, including its animated return to frame zero. */
(() => {
  'use strict';
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const anchor = document.getElementById(location.hash.slice(1));
  let landing;
  // Localization and the contact block can change the document height after
  // Safari has already computed the initial fragment position. Correct it once.
  if (anchor?.matches('#platz-ive, #bis-bald') &&
      performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
    const abort = new AbortController();
    const {signal} = abort;
    landing = signal;
    const finish = () => {
      abort.abort();
      delete document.documentElement.dataset.wizardLanding;
    };
    document.documentElement.dataset.wizardLanding = '';
    for (const event of ['wheel','touchmove','keydown','hashchange','pagehide']) {
      window.addEventListener(event,finish,{signal,passive:true});
    }
    window.addEventListener('pointerdown', e => {
      if (!e.target.closest?.('#cookie-auswahl')) finish();
    }, {signal,passive:true});
    const once = type => new Promise(resolve => window.addEventListener(type,resolve,{once:true,signal}));
    Promise.all([
      document.readyState === 'complete' || once('load'),
      window.AiforeuLanguage?.ready || once('aiforeu:language-ready')
    ]).then(() => document.fonts.ready).then(() => requestAnimationFrame(() => {
      if (signal.aborted) return;
      if (location.hash === '#'+anchor.id) {
        anchor.scrollIntoView({block:anchor.id === 'bis-bald' ? 'end' : 'start',behavior:'instant'});
      }
      finish();
    }));
    const limit = window.setTimeout(finish,4200);
    signal.addEventListener('abort', () => clearTimeout(limit), {once:true});
  }
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('[data-pose-start]').forEach(s => s.remove());
    return;
  }
  const small = window.matchMedia('(max-width: 720px)');
  for (const stage of document.querySelectorAll('[data-wizard]')) {
    const video = stage.querySelector('video');
    if (!video?.dataset.src) continue;
    const first = stage.querySelector('[data-pose-start]');
    const conductor = stage.dataset.wizard === 'conductor';
    let visible = false, busy = false, failed = false;
    let frame = 0, attempt = 0;
    let jumping = !!anchor && !anchor.contains(stage) && !stage.contains(anchor);
    const still = () => quiet.matches || connection?.saveData;
    const awaitingText = () => document.documentElement.hasAttribute('data-language-pending')
      && getComputedStyle(stage).visibility === 'hidden';
    const active = () => !still() && visible && !document.hidden && !jumping
      && (!landing || landing.aborted) && !awaitingText();
    function cancel() {
      if (!frame) return;
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
      frame = 0;
    }
    function beat(_, meta) {
      frame = 0;
      if (!conductor || video.paused || !visible || document.hidden) return;
      stage.dispatchEvent(new CustomEvent('wizard:time', {detail:meta?.mediaTime ?? video.currentTime}));
      frame = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(beat) : requestAnimationFrame(beat);
    }
    function suspend() {
      ++attempt;
      busy = false;
      cancel();
      if (!video.paused) video.pause();
    }
    function poster() {
      suspend();
      first?.remove();
      stage.removeAttribute('data-screen');
      stage.dataset.state = 'still';
      if (conductor) stage.dispatchEvent(new Event('wizard:rest'));
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
    }
    function fallback(id) {
      if (id !== attempt) return;
      failed = true;
      poster();
    }
    function play() {
      if (!video.hasAttribute('src')) {
        video.src = (small.matches && video.dataset.small) || video.dataset.src;
      }
      video.muted = true;
      busy = true;
      const id = ++attempt;
      video.play()?.then(() => { if (id === attempt) busy = false; }, () => fallback(id));
    }
    function refresh() {
      if (still()) {
        poster();
      } else if (!active()) {
        if (busy || !video.paused) suspend();
        failed = false;
      } else if (!failed && !busy && video.paused) {
        play();
      }
    }
    video.addEventListener('playing', () => {
      if (!active()) { refresh(); return; }
      if (video.paused) return;
      busy = false;
      stage.dataset.screen = '';
      stage.dataset.state = 'running';
      // Leave the start poster selected behind the video. Removing the
      // source would download the fallback picture after every successful start.
      if (conductor) {cancel();beat();}
    });
    video.addEventListener('error', () => {if (video.hasAttribute('src')) fallback(attempt);});
    // A selected agent may lead the next gesture. The clock keeps advancing.
    if (conductor) stage.addEventListener('wizard:cue', e => {
      if (active() && video.readyState >= 1 && !failed) {
        video.currentTime = Math.max(0, e.detail - .21);
      }
    });
    // If the browser required a user gesture, let the next interaction unlock
    // inline playback. Never display a player or retry a missing file in a loop.
    function unlock() {
      if (!failed || !active()) return;
      failed = false;
      refresh();
    }
    stage.addEventListener('click',unlock);
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length-1];
      visible = entry.isIntersecting && (visible || entry.intersectionRatio >= .26);
      refresh();
    }, {threshold:[0,.26]});
    if (jumping) {
      function release() {
        clearTimeout(fallback);
        destination.disconnect();
        jumping = false;
        requestAnimationFrame(refresh);
      }
      const destination = new IntersectionObserver(entries => {
        if (entries.some(item => item.isIntersecting)) release();
      });
      const fallback = setTimeout(release, 1800);
      destination.observe(anchor);
    }
    observer.observe(stage);
    quiet.addEventListener('change', refresh);
    connection?.addEventListener?.('change', refresh);
    landing?.addEventListener('abort', () => requestAnimationFrame(refresh), {once:true});
    window.addEventListener('aiforeu:language-ready', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    refresh();
  }
})();
