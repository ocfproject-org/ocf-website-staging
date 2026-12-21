/* Match the shared OCF appearance setting before the first stylesheet paints. */
(() => {
  'use strict';
  try {
    const theme = localStorage.getItem('ocf-theme');
    if (['light', 'dark', 'black'].includes(theme)) {
      document.documentElement.dataset.theme = theme;
    }
  } catch (_) { /* CSS follows the device preference when storage is unavailable. */ }
})();
