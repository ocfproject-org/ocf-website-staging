(() => {
  'use strict';
  document.querySelectorAll('[data-no-script-note]').forEach(note => { note.hidden = true; });
  // Local, short stereo signal only: no recording, remote request or device detection.
  const stereoTest = document.querySelector('.stereo-test');
  if (stereoTest) {
    const channelButtons = [...stereoTest.querySelectorAll('[data-test-channel]')];
    const stopButton = stereoTest.querySelector('[data-test-stop]');
    const status = stereoTest.querySelector('[data-test-status]');
    const disclosure = stereoTest.querySelector('[data-stereo-controls]');
    const firstVisit = stereoTest.querySelector('[data-stereo-first-visit]');
    const completedChannels = new Set();
    const stereoKey = 'ocf:stereo-test-completed:v1';
    let stereoTested = false;
    try { stereoTested = localStorage.getItem(stereoKey) === 'true'; } catch (_) { /* Storage is optional. */ }
    if (stereoTested && firstVisit) firstVisit.hidden = true;
    if (stereoTested && disclosure && location.hash !== '#stereo-test') disclosure.open = false;
    const openFromLink = () => { if (disclosure && location.hash === '#stereo-test') disclosure.open = true; };
    window.addEventListener('hashchange', openFromLink);
    stereoTest.querySelector('h2 a')?.addEventListener('click', () => { if (disclosure) disclosure.open = true; });
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    let context = null;
    let source = null;
    let generation = 0;
    const stop = (message = "Prueba detenida.") => {
      generation += 1;
      if (source) {
        source.onended = null;
        try { source.stop(); } catch (_) { /* Already ended. */ }
        source.disconnect();
        source = null;
      }
      stopButton.disabled = true;
      channelButtons.forEach(button => button.setAttribute('aria-pressed', 'false'));
      status.textContent = message;
    };
    if (!AudioContextClass) {
      channelButtons.forEach(button => { button.disabled = true; });
      status.textContent = "Este navegador no admite la prueba de audio interactiva. Consulta las guías de configuración de dispositivos que aparecen más abajo.";
    } else channelButtons.forEach(button => {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', async () => {
        stop("Preparando la prueba…");
        const ticket = generation;
        stopButton.disabled = false; // Stop also cancels a pending resume request.
        const channel = Number(button.dataset.testChannel);
        try {
          if (!context) context = new AudioContextClass();
          await context.resume();
          if (ticket !== generation || document.hidden) return;
          document.querySelectorAll('audio').forEach(audio => audio.pause());
          const length = Math.floor(context.sampleRate * 0.8);
          const buffer = context.createBuffer(2, length, context.sampleRate);
          const samples = buffer.getChannelData(channel);
          const fade = Math.floor(context.sampleRate * 0.04);
          for (let i = 0; i < length; i += 1) {
            const envelope = Math.min(1, i / fade, (length - 1 - i) / fade);
            samples[i] = 0.04 * envelope * Math.sin(2 * Math.PI * 440 * i / context.sampleRate);
          }
          source = context.createBufferSource();
          source.buffer = buffer; // The opposite channel remains exactly zero.
          source.connect(context.destination);
          source.onended = () => {
            if (ticket !== generation) return;
            completedChannels.add(channel);
            if (!stereoTested && completedChannels.size === 2) {
              stereoTested = true;
              try { localStorage.setItem(stereoKey, 'true'); } catch (_) { /* Storage is optional. */ }
              if (firstVisit) firstVisit.hidden = true;
              stop("Se reprodujeron los dos tonos. Puedes repetir la prueba cuando quieras.");
            } else {
              stop("Terminó la prueba. Elige un canal para volver a reproducir el tono.");
            }
          };
          source.start();
          button.setAttribute('aria-pressed', 'true');
          status.textContent = (channel === 0 ? "Se reproduce solo el canal izquierdo." : "Se reproduce solo el canal derecho.");
        } catch (_) {
          if (ticket === generation) stop("No se pudo iniciar la prueba de audio. Revisa los permisos de audio del navegador y vuelve a intentarlo.");
        }
      });
    });
    stopButton.addEventListener('click', () => stop());
    if (disclosure) disclosure.addEventListener('toggle', () => {
      if (!disclosure.open && !stopButton.disabled) stop();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    window.addEventListener('pagehide', () => {
      stop();
      if (context) { context.close().catch(() => {}); context = null; }
    });
    // Starting another audio player always stops this test first.
    document.addEventListener('play', event => { if (event.target.tagName === 'AUDIO') stop(); }, true);
  }

})();
