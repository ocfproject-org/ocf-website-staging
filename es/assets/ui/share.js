/* Sharing uses only the generated canonical URL, never browser or private state. */
(function () {
  'use strict';
  function publicURL(value) {
    try {
      const url = new URL(value);
      if (url.origin !== 'https://ocfproject.org' || url.username || url.password) return null;
      url.search = ''; url.hash = '';
      return url.href;
    } catch (_) { return null; }
  }
  if (typeof module !== 'undefined') module.exports = {publicURL};
  if (typeof document === 'undefined') return;
  const panel = document.querySelector('[data-page-share]');
  const canonical = document.querySelector('link[rel="canonical"]');
  const url = canonical && publicURL(canonical.getAttribute('href'));
  if (!panel || !url) return;
  const copy = panel.querySelector('[data-share-copy]');
  const status = panel.querySelector('[data-share-status]');
  const manual = panel.querySelector('[data-share-manual]');
  const input = panel.querySelector('[data-share-url]');
  let busy = false;
  panel.hidden = false;
  function fallback() {
    manual.hidden = false; input.value = url; input.focus(); input.select();
    status.textContent = 'No se puede copiar automáticamente. Copia el enlace de la página que aparece a continuación.';
  }
  copy.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    copy.setAttribute('aria-disabled', 'true');
    status.textContent = '';
    manual.hidden = true;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        fallback();
        return;
      }
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copied.';
    } catch (_) {
      fallback();
    } finally {
      busy = false;
      copy.removeAttribute('aria-disabled');
    }
  });
})();
