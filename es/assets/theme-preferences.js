/* One-action preferences. Native modal focus/inertness; preserve document navigation history. */
(() => {
  'use strict';
  const dialog = document.getElementById('preferences');
  if (!dialog?.showModal) return;
  const triggers = [...document.querySelectorAll('[data-preferences-open]')];
  let opener = triggers[0];
  const show = () => { if (!dialog.open) dialog.showModal(); };
  const dismiss = () => {
    if (!dialog.open) return;
    dialog.close();
    if (opener?.isConnected && !opener.hidden) opener.focus();
  };
  const close = dismiss;
  window.ocfPreferences = {open: trigger => { opener = trigger || triggers[0]; document.querySelector('.mobile-nav')?.removeAttribute('open'); show(); }};
  triggers.forEach(button => {
    button.hidden = false;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'preferences');
    button.addEventListener('click', () => {
      opener = button;
      document.querySelector('.mobile-nav')?.removeAttribute('open');
      if (dialog.open) return;
      show();
    });
  });
  dialog.querySelector('[data-preferences-close]').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  window.addEventListener('popstate', dismiss);
  window.addEventListener('pageshow', dismiss);
  window.addEventListener('pagehide', () => { if (dialog.open) dialog.close(); });
})();

(() => {
  'use strict';
  const themeButton = document.querySelector('[data-theme-toggle]');
  if (themeButton) {
    const themes = ['system', 'light', 'dark', 'black'];
    const setThemePreference = preference => {
      if (preference === 'system') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.dataset.theme = preference;
      const label = ({"system": "Del sistema", "light": "Claro", "dark": "Oscuro", "black": "Negro"})[preference];
      themeButton.textContent = "Tema: " + label + "";
      themeButton.setAttribute('aria-label', "Tema de color: " + label + ". Activa este control para cambiarlo.");
      themeButton.dataset.themePreference = preference;
      const themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
    };
    let preference = 'system';
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setThemePreference(preference));
    try {
      const saved = localStorage.getItem('ocf-theme');
      if (themes.includes(saved)) preference = saved;
      setThemePreference(preference);
      themeButton.addEventListener('click', () => {
        preference = themes[(themes.indexOf(preference) + 1) % themes.length];
        setThemePreference(preference);
        try { localStorage.setItem('ocf-theme', preference); } catch (_) { /* Keep the theme control usable without storage. */ }
      });
    } catch (_) {
      setThemePreference(preference);
      themeButton.addEventListener('click', () => {
        preference = themes[(themes.indexOf(preference) + 1) % themes.length];
        setThemePreference(preference);
      });
    }
  }

})();
