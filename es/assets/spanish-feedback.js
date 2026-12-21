(() => {
  'use strict';
  document.querySelectorAll('[data-no-script-note]').forEach(note => { note.hidden = true; });
  // Construct the address only on request; the readable fallback remains usable without JS.
  const feedbackButton = document.querySelector('[data-feedback-reveal]');
  if (feedbackButton) feedbackButton.addEventListener('click', () => {
    const address = ['feedback', ['ocfproject', 'org'].join('.')].join('@');
    const link = document.createElement('a');
    link.href = 'mailto:' + address;
    link.textContent = address;
    document.querySelector('[data-feedback-result]').replaceChildren(link);
    feedbackButton.hidden = true;
    link.focus();
  });

})();
