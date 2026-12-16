/* AI4EU-Traffic launch film: German cut for German, English cut for every other language. */
(() => {
  const video = document.querySelector('[data-launchfilm]');
  if (!video) return;
  const apply = () => {
    const cut = (document.documentElement.lang || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
    if (video.dataset.cut === cut) return;
    video.dataset.cut = cut;
    const src = video.getAttribute('data-src-' + cut), poster = video.getAttribute('data-poster-' + cut);
    if (video.getAttribute('src') === src) return;
    video.pause();
    video.setAttribute('poster', poster);
    video.setAttribute('src', src);
    video.load();
  };
  apply();
  window.addEventListener('aiforeu:language-ready', apply);
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
