/* AI4EU-Traffic. No media request before play. Both original cuts stay intact. */
(() => {
  'use strict';
  const film = document.querySelector('.launchfilm');
  if (!film) return;
  const cover = film.querySelector('.lf-cover');
  const sources = { de: cover.href, en: cover.dataset.en };
  const title = film.querySelector('figcaption');
  const tr = text => window.AiforeuLanguage?.ready ? window.AiforeuLanguage.t(text, 'de') : text;
  const stage = document.createElement('dialog');
  stage.className = 'lf-stage';
  stage.dataset.i18nIgnore = '';
  stage.setAttribute('aria-labelledby', title.id);
  stage.innerHTML = `
    <div class="lf-screen">
      <canvas class="lf-ambient" width="48" height="20" aria-hidden="true"></canvas>
      <div class="lf-frame">
        <video data-launchfilm playsinline preload="none" disablepictureinpicture disableremoteplayback></video>
        <span class="lf-disclosure"></span>
        <div class="lf-words" aria-live="off"></div>
        <button type="button" class="lf-toggle" autofocus>
          <span class="lf-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.7c0-1.1 1.2-1.8 2.2-1.2l12 7.3a1.4 1.4 0 0 1 0 2.4l-12 7.3c-1 .6-2.2-.1-2.2-1.2z"/></svg></span>
        </button>
        <div class="lf-tools">
          <button type="button" class="lf-sound" aria-keyshortcuts="M">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>
              <path class="lf-on" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>
              <path class="lf-off" d="m16 9 5 6m0-6-5 6"/></svg>
          </button>
          <button type="button" class="lf-expand" aria-keyshortcuts="F">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path class="lf-grow" d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>
              <path class="lf-shrink" d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/></svg>
          </button>
        </div>
      </div>
    </div>`;
  film.append(stage);
  const el = selector => stage.querySelector(selector);
  const screen = el('.lf-screen'), media = el('video'), words = el('.lf-words');
  const toggle = el('.lf-toggle'), sound = el('.lf-sound'), expand = el('.lf-expand');
  const cut = () => document.documentElement.lang.toLowerCase().startsWith('de') ? 'de' : 'en';
  const enlarged = () => document.fullscreenElement === screen || stage.hasAttribute('data-theatre');
  const ambient = el('.lf-ambient').getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let captions, endCard, idle;

  // If the display has a different shape than the movie, extend its light into the margins.
  function backdrop() {
    if (!ambient || !enlarged() || media.readyState < 2) return;
    ambient.drawImage(media, 0, 0, media.videoWidth, media.videoHeight, 0, 0, 48, 20);
  }

  function labels() {
    toggle.setAttribute('aria-label', tr(media.paused ? 'Abspielen' : 'Pausieren'));
    sound.setAttribute('aria-label', tr(media.muted ? 'Ton an' : 'Ton aus'));
    stage.toggleAttribute('data-muted', media.muted);
    stage.toggleAttribute('data-paused', media.paused);
    stage.toggleAttribute('data-large', enlarged());
    const full = cut() === 'de' ? ['Vollbild', 'Vollbild verlassen'] : ['Full screen', 'Exit full screen'];
    expand.setAttribute('aria-label', full[Number(enlarged())]);
    backdrop();
  }

  function selectCut() {
    const lang = cut();
    if (lang !== media.dataset.cut) {
      if (stage.open) stop();
      if (film.querySelector('.lf-failed')) {
        film.querySelector('.lf-failed').remove();
        cover.setAttribute('aria-label', 'Abspielen');
      }
      media.dataset.cut = lang;
      media.removeAttribute('src');
      if (captions) {
        captions.remove();
        captions = null;
        media.load();
      }
      cover.href = sources[lang];
      film.querySelectorAll('.lf-cover [lang]').forEach(node => { node.hidden = node.lang !== lang; });
      film.querySelector('.lf-time').textContent = lang === 'de' ? '1:59' : '2:02';
      words.lang = lang;
      el('.lf-disclosure').lang = lang;
      el('.lf-disclosure').textContent = lang === 'de' ? 'KI-generiert' : 'AI-generated';
    }
    media.setAttribute('aria-label', title.textContent);
    labels();
  }

  function subtitle() {
    const cue = captions?.track.activeCues?.[0];
    if (cue) words.replaceChildren(cue.getCueAsHTML());
    else words.replaceChildren();
  }

  function loadCut() {
    const lang = media.dataset.cut;
    if(lang==='de') media.poster='/assets/ai4eu-traffic/film-cover.webp?v=db13229a882b';
    else media.removeAttribute('poster');
    media.src = cover.href;
    const track = document.createElement('track');
    track.kind = 'captions';
    track.srclang = lang;
    track.label = lang === 'de' ? 'Deutsch' : 'English';
    track.src = '/assets/ai4eu-traffic/launchfilm-' + lang + '.vtt';
    captions = track;
    track.addEventListener('cuechange', subtitle);
    track.addEventListener('load', subtitle);
    track.addEventListener('error', () => { if (captions === track) failed(); });
    media.append(track);
    track.track.mode = 'hidden'; // Use the responsive text layer instead of the browser's opaque boxes.

    // The original picture ends here. The typographic credits have their own contrast.
    endCard ||= media.addTextTrack('metadata');
    endCard.mode = 'hidden';
    for (const cue of Array.from(endCard.cues || [])) endCard.removeCue(cue);
    endCard.addCue(new VTTCue(lang === 'de' ? 109.749 : 112.916, 123, 'credits'));
    endCard.oncuechange = () => stage.toggleAttribute('data-credits', Boolean(endCard.activeCues?.length));
  }

  function revealTools() {
    clearTimeout(idle);
    stage.setAttribute('data-awake', '');
    idle = setTimeout(() => stage.removeAttribute('data-awake'), 1400);
  }

  function stop() {
    media.pause();
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
    stage.close();
    clearTimeout(idle);
    words.replaceChildren();
    for (const key of ['data-theatre', 'data-awake', 'data-credits', 'data-started', 'data-waiting']) stage.removeAttribute(key);
    cover.hidden = false;
    if (document.activeElement === document.body || stage.contains(document.activeElement)) cover.focus({preventScroll:true});
  }
  function failed() {
    if (!stage.open) return;
    stop();
    // The uncropped original also carries the captions if the streaming or VTT request failed.
    const direct = document.createElement('a');
    direct.className = 'lf-failed';
    direct.href = '/assets/ai4eu-traffic/launchfilm-' + media.dataset.cut + '.mp4';
    direct.dataset.i18nIgnore = '';
    direct.textContent = tr('In neuem Tab öffnen') + ' ↗';
    direct.rel = 'noopener';
    direct.target = '_blank';
    film.append(direct);
    cover.setAttribute('aria-label', 'Erneut versuchen');
    captions?.remove();
    captions = null;
  }
  function play() {
    media.play().catch(error => {
      if (error.name !== 'AbortError' && stage.open && media.paused) failed();
    });
  }
  function start(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    event.preventDefault();
    selectCut();
    film.querySelector('.lf-failed')?.remove();
    cover.setAttribute('aria-label', 'Abspielen');
    stage.toggleAttribute('data-keys', event.detail === 0);
    if (!captions) loadCut();
    if (media.currentTime) media.currentTime = 0;
    stage.show();
    cover.hidden = true;
    play();
    const box = film.getBoundingClientRect();
    const nav = document.querySelector('.global-header')?.getBoundingClientRect().bottom || 0;
    if (box.top < nav || box.bottom > innerHeight) {
      film.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'instant' : 'smooth' });
    }
  }
  function onSpace(event) {
    if (event.key === ' ') { event.preventDefault(); if (!event.repeat) cover.click(); }
  }

  // Keep subtitles inside the picture in fullscreen, including on iPhones without the element API.
  function theatre(large) {
    stage.close();
    stage.toggleAttribute('data-theatre', large);
    if (large) stage.showModal();
    else stage.show();
    labels();
  }
  async function resize() {
    if (document.fullscreenElement === screen) await document.exitFullscreen();
    else if (stage.hasAttribute('data-theatre')) theatre(false);
    else if (document.fullscreenEnabled && screen.requestFullscreen) {
      try { await screen.requestFullscreen(); }
      catch { if (stage.open) theatre(true); }
    } else theatre(true);
  }

  toggle.addEventListener('click', () => media.paused ? play() : media.pause());
  toggle.addEventListener('dblclick', resize);
  sound.addEventListener('click', () => { media.muted = !media.muted; });
  expand.addEventListener('click', resize);
  document.addEventListener('fullscreenchange', labels);
  stage.addEventListener('pointerdown', () => stage.removeAttribute('data-keys'));
  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    stage.removeAttribute('data-keys');
    revealTools();
  });
  stage.addEventListener('focusin', event => {
    if (event.target !== toggle && event.target.matches(':focus-visible')) stage.setAttribute('data-keys', '');
  });
  stage.addEventListener('keydown', event => {
    stage.setAttribute('data-keys', '');
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    switch (event.key.toLowerCase()) {
      case 'arrowright': media.currentTime = Math.min(media.duration || 0, media.currentTime + 5); break;
      case 'arrowleft': media.currentTime = Math.max(0, media.currentTime - 5); break;
      case 'm': media.muted = !media.muted; break;
      case 'f': if (!event.repeat) resize(); break;
      case 'escape':
        if (document.fullscreenElement) return;
        if (stage.hasAttribute('data-theatre')) theatre(false);
        else stop();
        break;
      default: return;
    }
    event.preventDefault();
    revealTools();
  });
  stage.addEventListener('cancel', event => { event.preventDefault(); theatre(false); });
  stage.addEventListener('click', event => {
    if (event.target === stage && stage.hasAttribute('data-theatre')) theatre(false);
  });
  media.addEventListener('playing', () => {
    stage.setAttribute('data-started', '');
    stage.removeAttribute('data-waiting');
    labels();
  });
  media.addEventListener('waiting', () => stage.setAttribute('data-waiting', ''));
  media.addEventListener('pause', labels);
  media.addEventListener('volumechange', labels);
  media.addEventListener('timeupdate', () => { if (!reduce.matches) backdrop(); });
  media.addEventListener('seeked', subtitle);
  media.addEventListener('ended', stop);
  media.addEventListener('error', failed);
  window.addEventListener('pagehide', () => media.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) media.pause(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !enlarged()) media.pause();
    }).observe(film);
  }
  window.addEventListener('aiforeu:language-ready', selectCut);
  new MutationObserver(selectCut).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  selectCut();
  if (stage.show && 'VTTCue' in window) {
    cover.setAttribute('role', 'button');
    cover.addEventListener('click', start);
    cover.addEventListener('keydown', onSpace);
  }
})();
