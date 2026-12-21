const slots = [...document.querySelectorAll('[data-product-scene]')];
if (slots.length && 'IntersectionObserver' in window && !navigator.connection?.saveData) {
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    if (motion.matches) return;
    near.disconnect();
    motion.removeEventListener('change', observe);
    import('./mount.js?v=da5f69e0300c').then(({ mount }) => mount(slots)).catch(() => {
      // The HTML already shows the same models rendered onto transparent backgrounds.
    });
  });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function observe() {
    if (motion.matches) near.disconnect();
    else for (const slot of slots) near.observe(slot);
  }
  motion.addEventListener('change', observe);
  observe();
}
