(() => {
  'use strict';
  const card = document.getElementById('cookie-auswahl');
  const settings = document.querySelector('[data-cookie-einstellungen]');
  if (!card || !settings) return;

  const key = '__Host-aiforeu_stats_v1';
  const ttl = 180 * 24 * 60 * 60;
  const firstHeading = card.querySelector('#cookie-frage');
  const settingsHeading = card.querySelector('#cookie-verwaltung');
  const choices = card.querySelector('.cookie-aktionen');
  const withdrawal = card.querySelector('[data-widerruf]');
  const demoSources = new WeakMap();
  let countedPath = '';
  let openedFromFooter = false;
  const localPreview = location.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const localNotice = 'aiforeu-preview-notice-dismissed';
  function dismissedLocally() {
    try { return localPreview && sessionStorage.getItem(localNotice) === '1'; }
    catch { return false; }
  }

  function decision() {
    try {
      const cookie = document.cookie.split('; ').find(item => item.startsWith(key + '='));
      return cookie?.slice(key.length + 1);
    } catch { return undefined; }
  }

  function show(fromFooter) {
    openedFromFooter = fromFooter;
    const active = decision() === 'ja';
    firstHeading.hidden = active;
    settingsHeading.hidden = !active;
    choices.hidden = active;
    withdrawal.hidden = !active;
    const heading = active ? settingsHeading : firstHeading;
    card.setAttribute('aria-labelledby', heading.id);
    card.hidden = false;
    if (fromFooter) card.querySelector('summary').focus({preventScroll: true});
  }

  function hide() {
    card.hidden = true;
    if (openedFromFooter) settings.focus({preventScroll: true});
    openedFromFooter = false;
  }

  // Each address names one fixed counter. Neither the originating URL nor any
  // form content is included. Check the cookie again for other tabs' changes.
  function record(eventName) {
    if (decision() !== 'ja') return;
    fetch('/statistik/v1/' + eventName + '.txt', {
      mode: 'same-origin', credentials: 'omit', referrerPolicy: 'no-referrer',
      cache: 'no-store', keepalive: true
    }).catch(() => {});
  }

  function productView() {
    const path = location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
    if (countedPath === path) return;
    if (decision() !== 'ja') { countedPath = ''; return; }
    countedPath = path;
    let product;
    if (/^\/(workforce|agentario)(\/|$)/.test(path)) product = 'workforce';
    if (/^\/voice(\/|$)/.test(path) && !/\/(datenschutz|impressum|danke)\.html$/.test(path)) product = 'voice';
    if (path === '/verkehrsai.html' || path === '/projekte/traffic') product = 'verkehrsai';
    if (path === '/ive.html' || path === '/projekte/ive') product = 'ive';
    if (path === '/anyuse.html') product = 'anyuse';
    if (product) record('produkt-' + product);
  }

  settings.hidden = false;
  settings.addEventListener('click', event => { event.preventDefault(); show(true); });
  card.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.wahl) {
      try { document.cookie = `${key}=${button.dataset.wahl}; Path=/; Max-Age=${ttl}; Secure; SameSite=Lax`; } catch { /* Optional measurement stays off when storage is blocked. */ }
      if (localPreview && !decision()) {
        try { sessionStorage.setItem(localNotice,'1'); } catch { /* No storage available. */ }
      }
      productView();
    }
    hide();
  });
  card.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  function bookingClick(event) {
    if (event.target.closest('a[data-terminwahl], a[data-buchungslink]')) record('terminwahl');
  }
  document.addEventListener('click', bookingClick, true);
  document.addEventListener('auxclick', event => { if (event.button === 1) bookingClick(event); }, true);
  document.addEventListener('playing', event => {
    const media = event.target;
    if (!media.matches?.('audio[data-call-audio], audio.demo-audio, audio[src*="/demo-"]')) return;
    if (decision() !== 'ja' || !media.currentSrc || demoSources.get(media) === media.currentSrc) return;
    demoSources.set(media, media.currentSrc);
    record('demo-start');
  }, true);

  // The Workforce product can navigate between routes within the same document.
  const app = document.getElementById('root');
  if (app) new MutationObserver(productView).observe(app, {childList:true, subtree:true});
  window.addEventListener('popstate', productView);
  window.addEventListener('pageshow', event => {
    if (event.persisted) { countedPath = ''; productView(); }
  });
  const stored = decision();
  if (location.hash === '#cookie-auswahl') show(true);
  else if (!['ja','nein'].includes(stored) && !dismissedLocally() && !/\/(datenschutz|impressum)\.html$/.test(location.pathname)) show(false);
  productView();
})();
