/* Staging only: use verified route pairs, never guess a translated URL. */
(() => {
  'use strict';
  const script = document.currentScript;
  const {current, fallback, targets, locales, sections} = JSON.parse(script.dataset.localeConfig);
  const storageKey = 'ocf-site-language';
  const known = id => Object.hasOwn(locales, id);
  const readChoice = () => {
    try { const value = localStorage.getItem(storageKey); return known(value) ? value : null; }
    catch (_) { return null; }
  };
  const browserChoice = () => {
    for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
      if (!tag) continue;
      const full = Object.keys(locales).find(id => id.toLowerCase() === tag.toLowerCase());
      if (full) return full;
      const base = tag.toLowerCase().split('-')[0];
      const match = Object.keys(locales).find(id => locales[id].browserBases.includes(base));
      if (match) return match;
    }
    return fallback;
  };
  const currentURL = new URL(location.href);
  const explicit = currentURL.searchParams.get('ocf-lang');
  const choice = known(explicit) ? explicit : readChoice();
  const targetHash = (hash, id) => {
    if (!sections || !hash) return hash;
    let anchor;
    try { anchor = decodeURIComponent(hash.slice(1)); }
    catch (_) { return hash; }
    for (const section of Object.values(sections)) {
      if (section.anchors[current] !== anchor) continue;
      const equivalent = section.anchors[id] || section.fallbacks[id];
      return equivalent ? '#' + encodeURIComponent(equivalent) : '';
    }
    return hash;
  };
  const go = (id, auto, useFlag = false) => {
    if (id === current) return;
    const same = targets[id];
    if (auto && !same) return;
    const dest = new URL(same || locales[id].home, location.origin);
    if (dest.origin !== location.origin) return;
    if (same) {
      const source = new URL(location.href);
      dest.search = source.search;
      dest.hash = targetHash(source.hash, id);
    }
    dest.searchParams.delete('ocf-lang');
    if (useFlag) dest.searchParams.set('ocf-lang', id);
    if (dest.href !== location.href) (auto ? location.replace : location.assign).call(location, dest.href);
  };
  // Explicit localized deep links stay in that language. On default-language
  // entries, switch only to an equivalent route that was built and verified.
  if (current === fallback && !known(explicit)) go(choice || browserChoice(), true);
  document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('[data-ocf-language-picker]');
    const select = form?.querySelector('select');
    if (!select) return;
    select.value = choice || 'auto';
    form.hidden = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      const next = select.value;
      if (next !== 'auto' && !known(next)) return;
      let saved = true;
      try {
        if (next === 'auto') localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, next);
      } catch (_) { saved = false; }
      go(next === 'auto' ? browserChoice() : next, false, !saved && next !== 'auto');
    });
  }, {once:true});
})();
