/* Deep links serve complete HTML. Only fetch another example when the embedded
   product tour changes paths in place. The original React tree stays untouched. */
(() => {
  const canonical = document.querySelector('link[rel="canonical"]');
  const main = document.querySelector('main#inhalt');
  if (!canonical || !main) return;
  function setLanguage() {
    const example = main.querySelector('.praxis');
    if (example) example.lang = document.documentElement.lang === 'en' ? 'en' : 'de';
  }
  window.addEventListener('aiforeu:language-ready', setLanguage);
  setLanguage();
  let active = canonical.href, pending;
  const read = doc => [doc.querySelector('main > .praxis'), doc.querySelector('#praxis-daten')];
  const cache = new Map([[active, read(document).map(el => el.cloneNode(true))]]);
  async function follow() {
    const next = new URL(canonical.href);
    if (active === next.href) return;
    active = next.href;
    pending?.abort();
    read(document).forEach(el => el?.remove());
    if (next.origin !== 'https://aiforgov.eu' || !next.pathname.startsWith('/workforce/')) return;
    const controller = pending = new AbortController();
    try {
      if (!cache.has(next.href)) {
        const response = await fetch(next.pathname, { signal: controller.signal, mode: 'same-origin' });
        if (!response.ok) return;
        const html = await response.text();
        const template = document.createElement('template');
        template.innerHTML = html;
        const parts = read(template.content);
        if (!parts.every(Boolean)) return;
        cache.set(next.href, parts);
      }
      if (controller.signal.aborted || active !== next.href) return;
      const [copy, data] = cache.get(next.href);
      main.append(copy.cloneNode(true));
      setLanguage();
      document.head.append(data.cloneNode(true));
    } catch (e) {
      if (e.name !== 'AbortError') console.warn('Zusatzbeispiel konnte nicht geladen werden.');
    }
  }
  new MutationObserver(follow).observe(canonical,{attributes:true,attributeFilter:['href']});
})();
