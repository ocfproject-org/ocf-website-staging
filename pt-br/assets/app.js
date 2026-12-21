/* Public catalog presentation: no private paths, tracking, or HTML interpolation. */
(() => {
  'use strict';
  const learningKey = session => JSON.stringify([
    session.id === 'preparation-learning' ? 'preparation:ocf' : session.id,
    session.releaseTag, session.edition, session.locale, session.voiceId,
  ]);
  const safeURL = value => {
    try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; }
    catch (_) { return null; }
  };
  const entries = (catalog, documentation = {}) => {
    const items = (catalog.releases || []).flatMap(release =>
    [...(release.preparations || []), ...(release.functions || [])].flatMap(fn =>
      (fn.sessions || []).map(session => ({
        id: fn.function_id || 'preparation-learning', title: session.title || fn.title, guideTitle: documentation.byId?.[fn.function_id]?.title,
        description: documentation.byId?.[fn.function_id]?.description || fn.description || '',
        searchText: documentation.byId?.[fn.function_id]?.searchText || '',
        cues: documentation.byId?.[fn.function_id]?.cues || [],
        category: documentation.byId?.[fn.function_id]?.category || 'preparation-learning',
        categoryLabel: documentation.byId?.[fn.function_id]?.categoryLabel || 'Aprendizado da Preparação',
        categories: documentation.byId?.[fn.function_id]?.categories || ['preparation-learning'],
        href: fn.function_id ? `${encodeURIComponent(fn.function_id)}/` : '../../preparation-learning/',
        locale: session.locale || session.language || '',
        voice: session.voice_name || session.voice_id || '', voiceId: session.voice_id || '',
        edition: session.edition || release.version, date: release.date, releaseTag: release.tag,
        artwork: safeURL(session.artwork?.download_url),
        releaseURL: safeURL(release.release_url), reportIssueURL: safeURL(session.report_issue_url), assets: (session.assets || []).filter(a => safeURL(a.download_url))
      }))));
    const documented = Object.entries(documentation.byId || {});
    const available = new Set(items.map(item => item.id));
    for (const [id, functionDoc] of documented) {
      if (available.has(id)) continue;
      items.push({
        id, title: functionDoc.title, description: functionDoc.description,
        searchText: functionDoc.searchText, cues: functionDoc.cues || [], category: functionDoc.category,
        categoryLabel: functionDoc.categoryLabel,
        categories: functionDoc.categories, href: `${encodeURIComponent(id)}/`,
        locale: '', voice: '', voiceId: '', edition: '', releaseURL: null, assets: [],
      });
    }
    return items;
  };
  const normalizeSearch = value => String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const rankEntries = (items, query) => {
    const rank = typeof module !== 'undefined' ? require('./docs.js').rankDownloads : window.ocfSearch?.rankDownloads;
    if (!rank) return {matches: items.filter(item => normalizeSearch(`${item.id} ${item.title} ${item.description} ${item.searchText}`).includes(normalizeSearch(query))), fuzzy: false, scores: new Map()};
    const cards = items.map(item => ({item, dataset: {downloadTitle:item.guideTitle || item.title, downloadCues:JSON.stringify(item.cues || []), downloadSearch:`${item.id} ${item.title} ${item.description} ${item.searchText}`}}));
    const scores = new Map(); const result = rank(cards, query, (card, score) => scores.set(card.item, score));
    return {matches:result.matches.map(card=>card.item), fuzzy:result.fuzzy, scores};
  };
  const filterEntries = (items, query, category, audio, locale, voice, edition = '') => rankEntries(items.filter(item =>
      (!category || (item.categories || []).includes(category)) &&
      (!audio || (item.assets.length ? 'yes' : 'no') === audio) &&
      (!locale || item.locale === locale) && (!voice || item.voiceId === voice) &&
      (!edition || !item.assets.length || item.edition === edition)), query).matches;
  const downloadActionName = (action, format, item) =>
    `${action} ${String(format || 'file').toUpperCase()} de ${item.title}, ${item.locale}, ${item.voice}, edição ${item.edition}`;
  const downloadList = assets => assets.map(a => `${a.sha256}  ${a.filename}\n${a.download_url}`).join('\n\n') + '\n';
  const supportedCatalog = catalog => [1, 2, 3].includes(catalog.schema_version) && Array.isArray(catalog.releases);
  // History records selections, including skipped/interrupted sessions, by stable function ID.
  const surprisePool = (items, format = 'mp3') => {
    const pool = new Map();
    for (const item of items) {
      if (item.id === 'preparation-learning' || !item.assets.some(a => a.format === format && safeURL(a.download_url))) continue;
      if (!pool.has(item.id)) pool.set(item.id, []);
      pool.get(item.id).push(item);
    }
    return pool;
  };
  const chooseSurprise = (items, history = [], random = Math.random, format = 'mp3') => {
    const pool = surprisePool(items, format);
    if (!pool.size) return null;
    const seen = new Set(Array.isArray(history) ? history.filter(id => typeof id === 'string' && pool.has(id)) : []);
    let remaining = [...pool.keys()].filter(id => !seen.has(id));
    if (!remaining.length) { seen.clear(); remaining = [...pool.keys()]; }
    const id = remaining[Math.floor(random() * remaining.length)];
    const editions = pool.get(id);
    seen.add(id);
    return {item: editions[Math.floor(random() * editions.length)], history: [...seen]};
  };
  const createSurpriseHistory = (storage, key = 'ocf-surprise-history:v1') => {
    let memory = [];
    let writable = true;
    return (items, format = 'mp3') => {
      try {
        const saved = writable ? JSON.parse(storage().getItem(key) || '[]') : memory;
        if (Array.isArray(saved) && saved.every(id => typeof id === 'string')) memory = saved;
      } catch (_) { /* Retain this page's history when storage is blocked or corrupt. */ }
      const chosen = chooseSurprise(items, memory, Math.random, format);
      if (chosen) {
        memory = chosen.history;
        try { if (writable) storage().setItem(key, JSON.stringify(memory)); } catch (_) { writable = false; }
      }
      return chosen?.item || null;
    };
  };
  if (typeof module !== 'undefined') module.exports = {surprisePool, chooseSurprise, createSurpriseHistory, safeURL, entries, normalizeSearch, rankEntries, filterEntries, downloadActionName, downloadList, supportedCatalog};
  if (typeof document === 'undefined') return;
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const status = document.getElementById('empty-state');
  const count = document.getElementById('release-count');
  const results = document.getElementById('catalog-results');
  const search = document.getElementById('search');
  const category = document.getElementById('category-filter');
  const audioFilter = document.getElementById('audio-filter');
  const locale = document.getElementById('language-filter');
  const voice = document.getElementById('voice-filter');
  const currentFormat = () => window.ocfFormats?.current() || 'mp3';
  const currentEdition = () => window.ocfEditions?.current() || '';
  const resultsCount = document.getElementById('results-count');
  const noResults = document.getElementById('catalog-no-results');
  const clearFilters = document.getElementById('clear-library-filters');
  const filterStateKey = `ocf-library-filters:${location.pathname}`;
  const playbackStateKey = `ocf-library-playback:${location.pathname}`;
  const navigationEntry = performance.getEntriesByType?.('navigation')?.[0];
  const returningThroughHistory = navigationEntry?.type === 'back_forward';
  const filterControls = [['search', search], ['category', category], ['audio', audioFilter], ['locale', locale], ['voice', voice]].filter(([, control]) => control);
  const selection = new Map();
  const selectionCount = document.getElementById('selection-count');
  const selectedFilesReview = document.getElementById('selected-files-review');
  const selectedFilesSummary = document.getElementById('selected-files-summary');
  const selectedFilesList = document.getElementById('selected-files-list');
  const clearSelection = document.getElementById('clear-selection');
  let catalogItems = [];
  let catalogCards = [];
  const pinnedItems = new Set();
  let lastPlayedItem = null;
  function saveFilterState() {
    try {
      sessionStorage.setItem(filterStateKey, JSON.stringify(Object.fromEntries(filterControls.map(([key, control]) => [key, control.value]))));
    } catch (_) { /* Filtering remains usable when storage is unavailable. */ }
  }
  function restoreFilterState() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(filterStateKey) || '{}');
      for (const [key, control] of filterControls) if (typeof saved[key] === 'string') control.value = saved[key];
    } catch (_) { /* Ignore unavailable or invalid session state. */ }
  }
  function savePlaybackState(item, player, {liveSeek = false} = {}) {
    if (!item || !player) return;
    let previous = null;
    try {
      previous = JSON.parse(sessionStorage.getItem(playbackStateKey) || 'null');
    } catch (_) { /* Continue with live media state when storage is unavailable. */ }
    const previousMatches = previous && previous.functionId === item.id && previous.title === item.title && previous.locale === item.locale && previous.voiceId === item.voiceId && previous.edition === item.edition && (previous.format || 'mp3') === player.dataset.sessionFormat && Date.now() - previous.savedAt <= 30 * 60 * 1000;
    const previousExplicitPosition = previousMatches && previous.positionIsExplicit === true;
    const explicitPosition = liveSeek || player.dataset.ocfResumePositionExplicit === 'true' || previousExplicitPosition;
    const restoredBookmarkPending = !liveSeek && player.dataset.ocfRestoredBookmarkPending === 'true';
    const restoredPosition = Number(player.dataset.ocfRestoredBookmarkPosition);
    const ended = !liveSeek && (restoredBookmarkPending ? player.dataset.ocfRestoredBookmarkEnded === 'true' : player.ended || player.dataset.ocfResumeEnded === 'true' || (previousMatches && previous.ended === true && !player.dataset.ocfResumePosition && !player.dataset.ocfResumePositionExplicit));
    const currentPosition = Number.isFinite(player.currentTime) && player.currentTime >= 0 ? player.currentTime : 0;
    const pendingPosition = Number(player.dataset.ocfResumePosition);
    const previousPosition = previousMatches && Number.isFinite(previous.position) && previous.position > 0 ? previous.position : 0;
    const position = ended ? 0 : restoredBookmarkPending && Number.isFinite(restoredPosition) ? restoredPosition : explicitPosition ? currentPosition : currentPosition > 0 ? currentPosition : (Number.isFinite(pendingPosition) && pendingPosition > 0 ? pendingPosition : previousPosition);
    if (position === 0 && !lastPlayedItem) return;
    try {
      sessionStorage.setItem(playbackStateKey, JSON.stringify({
        functionId: item.id,
        title: item.title,
        locale: item.locale,
        voiceId: item.voiceId,
        edition: item.edition,
        format: player.dataset.sessionFormat,
        position,
        ended,
        positionIsExplicit: !ended && Boolean(explicitPosition),
        filteredOut: catalogCards[catalogItems.indexOf(item)]?.dataset.filteredOut === 'true',
        savedAt: Date.now(),
      }));
    } catch (_) { /* Playback remains available if session storage is unavailable. */ }
  }
  function restorePlaybackState(items) {
    try {
      if (!returningThroughHistory) {
        sessionStorage.removeItem(playbackStateKey);
        return;
      }
      const saved = JSON.parse(sessionStorage.getItem(playbackStateKey) || 'null');
      if (!saved || Date.now() - saved.savedAt > 30 * 60 * 1000) return;
      const item = items.find(candidate => candidate.id === saved.functionId && candidate.title === saved.title && candidate.locale === saved.locale && candidate.voiceId === saved.voiceId && candidate.edition === saved.edition);
      const index = item ? items.indexOf(item) : -1;
      const player = index >= 0 ? catalogCards[index]?.ocfEnsurePlayer?.(saved.format || 'mp3') : null;
      if (!item || !player) return;
      player.dataset.formatUsed = 'true';
      if (saved.ended) player.dataset.ocfResumeEnded = 'true';
      else if (saved.positionIsExplicit === true && saved.position === 0) player.dataset.ocfResumePositionExplicit = 'true';
      else if (!Number.isFinite(saved.position) || saved.position <= 0) return;
      else player.dataset.ocfResumePosition = String(saved.position);
      player.dataset.ocfRestoredBookmarkPending = 'true';
      player.dataset.ocfRestoredBookmarkPosition = String(saved.position);
      player.dataset.ocfRestoredBookmarkEnded = String(saved.ended === true);
      lastPlayedItem = item;
      if (saved.filteredOut) pinnedItems.add(item);
    } catch (_) { /* Ignore invalid or unavailable session playback state. */ }
  }
  function save(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], {type}));
    const link = el('a'); link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  document.getElementById('download-selection').addEventListener('click', () => {
    save('OCF-download-selection.txt', downloadList([...selection.values()]), 'text/plain;charset=utf-8');
  });
  document.getElementById('playlist-selection').addEventListener('click', () => {
    save('OCF-selection.m3u8', '#EXTM3U\n' + [...selection.values()].filter(a => a.format === 'mp3').map(a => a.download_url).join('\n') + '\n', 'audio/x-mpegurl');
  });
  function updateSelection() {
    const visible = new Set(rankedVisible().matches);
    const hiddenCount = [...selection.values()].filter(file => (!visible.has(file.sessionItem) || file.format !== currentFormat())).length;
    document.querySelector('.selection-tools')?.toggleAttribute('data-has-selection', selection.size > 0);
    selectionCount.textContent = `${selection.size} ${selection.size === 1 ? 'arquivo selecionado' : 'arquivos selecionados'}${hiddenCount ? ` (${hiddenCount} ocultos pelos filtros)` : ''}`;
    document.getElementById('download-selection').disabled = selection.size === 0;
    document.getElementById('playlist-selection').disabled = ![...selection.values()].some(a => a.format === 'mp3');
    if (!selectedFilesReview || !selectedFilesSummary || !selectedFilesList) return;
    selectedFilesReview.hidden = selection.size === 0;
    selectedFilesSummary.textContent = `Revisar arquivos selecionados (${selection.size}${hiddenCount ? `; ${hiddenCount} ocultos pelos filtros` : ''})`;
    selectedFilesList.replaceChildren();
    for (const [assetId, file] of selection) {
      const row = el('li');
      const hidden = (!visible.has(file.sessionItem) || file.format !== currentFormat());
      const label = `${file.sessionTitle}, ${file.locale}, ${file.voice}, edition ${file.edition} — ${file.format.toUpperCase()}${hidden ? ' (hidden by filters)' : ''}`;
      const link = el('a', `Abrir download ${file.format.toUpperCase()}`);
      link.href = file.download_url;
      link.setAttribute('aria-label', `Open ${file.format.toUpperCase()} download for ${file.sessionTitle}, ${file.locale}, edition ${file.edition}`);
      const remove = el('button', `Remover ${file.format.toUpperCase()}`);
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${file.format.toUpperCase()} for ${file.sessionTitle}, edition ${file.edition} from selected files`);
      remove.addEventListener('click', () => removeSelectedFile(assetId));
      row.append(document.createTextNode(`${label} · `), link, document.createTextNode(' · '), remove);
      selectedFilesList.append(row);
    }
  }

  function removeSelectedFile(assetId) {
    selection.delete(assetId);
    for (const checkbox of document.querySelectorAll('[data-selected-asset-id]')) {
      if (checkbox.dataset.selectedAssetId === assetId) checkbox.checked = false;
    }
    updateSelection();
    selectionCount.focus();
  }

  clearSelection?.addEventListener('click', () => {
    selection.clear();
    for (const checkbox of document.querySelectorAll('[data-selected-asset-id]')) checkbox.checked = false;
    updateSelection();
    selectionCount.focus();
  });
  function rankedVisible() {
    const eligible = filterEntries(catalogItems, '', category?.value || '', audioFilter?.value || '', locale?.value || '', voice?.value || '', currentEdition()).filter(item => window.ocfLearned?.matches(item.id) ?? true);
    return rankEntries(eligible, search.value);
  }
  function render() {
    const ranked = rankedVisible(); const visible = new Set(ranked.matches);
    const searching = Boolean(normalizeSearch(search.value));
    document.body.classList.toggle('browse-search-active', searching);
    const surprise = document.querySelector('.surprise-session');
    const anchor = document.querySelector(searching ? '#release-extras' : '.library-tools');
    if (surprise && anchor && surprise.nextElementSibling !== anchor) {
      const parent = anchor.parentElement;
      if (parent.moveBefore) parent.moveBefore(surprise, anchor);
      else if (!surprise.contains(document.activeElement) && ![...surprise.querySelectorAll('audio')].some(a=>!a.paused&&!a.ended)) parent.insertBefore(surprise, anchor);
    }
    count.textContent = `${catalogItems.filter(item => item.assets.length && item.edition === currentEdition()).length} gravações`;
    let pinned = 0;
    catalogItems.forEach((item, index) => {
      const card = catalogCards[index];
      const player = card.querySelector('audio');
      const playing = player && !player.paused && !player.ended;
      if (!visible.has(item) && (playing || card.contains(document.activeElement))) pinnedItems.add(item);
      const keepPinned = !visible.has(item) && pinnedItems.has(item);
      card.hidden = !visible.has(item) && !keepPinned;
      card.dataset.filteredOut = String(!visible.has(item));
      const note = card.querySelector('[data-playback-status]');
      if (note) {
        note.classList.toggle('filter-pinned-status', keepPinned);
        note.toggleAttribute('data-filter-pinned', keepPinned);
        if (player) window.ocfUpdateMediaPlayerStatus?.(player);
        if (keepPinned) pinned += 1;
      }
    });
    window.ocfLearned?.decorate();
    const priority = card => searching ? ranked.scores.get(catalogItems[catalogCards.indexOf(card)]) ?? 100 : 0;
    if (window.ocfLearned?.order) window.ocfLearned.order(catalogCards, card => card.dataset.functionId, priority);
    else if (results.moveBefore || !catalogCards.some(card => card.contains(document.activeElement) || [...card.querySelectorAll('audio')].some(a => !a.paused && !a.ended))) {
      // Search still ranks when the optional personal tracking script is unavailable.
      [...catalogCards].sort((a,b) => priority(a)-priority(b) || catalogCards.indexOf(a)-catalogCards.indexOf(b)).forEach(card => results.moveBefore ? results.moveBefore(card,null) : results.append(card));
    }
    resultsCount.textContent = (ranked.fuzzy ? 'Nenhum resultado exato; mostrando títulos ou comandos semelhantes. ' : '') + (visible.size
      ? `${visible.size} ${visible.size === 1 ? 'edição correspondente' : 'edições correspondentes'}${pinned ? `; ${pinned} ${pinned === 1 ? 'edição fora do filtro continua' : 'edições fora do filtro continuam'} disponível abaixo` : ''}`
      : `Nenhuma edição corresponde a esses filtros${pinned ? `; ${pinned} ${pinned === 1 ? 'edição fora do filtro continua disponível' : 'edições fora do filtro continuam disponíveis'} abaixo` : ''}.`);
    if (noResults) noResults.hidden = visible.size > 0;
    if (clearFilters) clearFilters.hidden = !filterControls.some(([, control]) => control.value);
  }

  function recordingIssueLink(session) {
    if (!session.reportIssueURL) return null;
    const url = new URL(session.reportIssueURL);
    if (url.origin !== 'https://github.com' ||
        url.pathname !== '/ocfproject-org/open-consciousness-functions-audio/issues/new') return null;
    const link = el('a', 'Comunicar um problema', 'recording-issue-link');
    link.href = url.href;
    link.rel = 'noreferrer';
    link.setAttribute('aria-label', `Comunicar um problema com ${session.title}, ${session.locale}, ${session.voice}, edição ${session.edition} (abre o GitHub)`);
    const row = el('p'); row.append(link);
    return row;
  }

  function setupSurprise(items) {
    const section = el('section', undefined, 'surprise-session');
    section.setAttribute('aria-labelledby', 'surprise-heading');
    const heading = el('h3', 'Deixe a gente escolher uma função'); heading.id = 'surprise-heading';
    const note = el('p', 'A escolha inclui todas as funções disponíveis na edição e no formato selecionados, sem considerar filtros de busca ou categoria. Uma mudança de edição ou formato vale para a próxima escolha, sem alterar a reprodução atual. Cada função tem a mesma chance. O navegador lembra o histórico até todas as funções elegíveis serem escolhidas. Sem armazenamento disponível, o histórico dura até esta página ser fechada.');
    const choose = el('button', 'Surpreenda-me'); choose.type = 'button';
    const label = el('label'); const hide = el('input'); hide.type = 'checkbox';
    label.append(hide, document.createTextNode(' Ocultar os detalhes da sessão até eu revelá-los'));
    const hint = el('p', 'A narração ainda diz o nome da função. Selecione “Mostrar mais” ou termine de ouvir para ver o título e o guia.');
    hint.id = 'surprise-hint'; hide.setAttribute('aria-describedby', hint.id);
    try { hide.checked = localStorage.getItem('ocf-surprise-hidden:v1') === 'true'; } catch (_) { /* Optional storage. */ }
    const card = el('div', undefined, 'edition-card'); card.hidden = true;
    const title = el('h4', 'Sua sessão surpresa');
    const status = el('p'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('data-playback-status', '');
    const player = el('audio', undefined, 'ocf-compact-audio'); player.preload = 'none';
    player.dataset.surprisePlayer = 'true';
    const more = el('button', 'Mostrar mais'); more.type = 'button'; more.setAttribute('aria-controls', 'surprise-details');
    const details = el('div'); details.id = 'surprise-details'; details.tabIndex = -1;
    const formatLabel = el('p'); formatLabel.id = 'surprise-format'; player.setAttribute('aria-describedby', formatLabel.id);
    card.append(title, formatLabel, status, more, details);
    const explanation = el('details'); explanation.append(el('summary', 'Como funciona a escolha'), note);
    section.append(heading, choose, label, hint, card, explanation);
    document.querySelector('.library-tools').before(section);
    const next = createSurpriseHistory(() => localStorage);
    let current = null;
    let concealed = false;
    let ownsMetadata = false;
    const metadata = () => {
      if (!('mediaSession' in navigator)) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({title: concealed ? 'Sua sessão surpresa' : current.title, artist: 'OCF'});
      } catch (_) { /* The compact player works without Media Session. */ }
    };
    const present = () => {
      title.textContent = concealed ? 'Sua sessão surpresa' : current.title;
      formatLabel.textContent = `Formato de reprodução: ${player.dataset.sessionFormat.toUpperCase()}`;
      player.setAttribute('aria-label', concealed ? 'Ouvir sua sessão surpresa' : `Ouvir ${current.title}, ${current.locale}, ${current.voice}, edição ${current.edition}`);
      player.dataset.sessionTitle = concealed ? 'Sua sessão surpresa' : current.title;
      // Never put the selected title/edition in concealed accessible labels or status text.
      if (concealed) delete player.dataset.sessionEdition;
      else player.dataset.sessionEdition = current.edition;
      details.replaceChildren(); details.hidden = concealed;
      more.hidden = !concealed; more.setAttribute('aria-expanded', String(!concealed));
      if (!concealed) {
        const link = el('a', 'Ler o guia da função'); link.href = current.href;
        details.append(el('p', current.description), el('p', [current.locale, current.voice, `Edição ${current.edition}`].join(' · ')), link);
        const issue = recordingIssueLink(current);
        if (issue) details.append(issue);
      }
      if (ownsMetadata) metadata();
      window.ocfUpdateMediaPlayerStatus?.(player);
    };
    const reveal = () => { if (!current || !concealed) return; concealed = false; present(); };
    more.addEventListener('click', () => { reveal(); details.focus(); });
    player.addEventListener('ended', () => {
      if (!player.ended) return;
      const focused = document.activeElement === more;
      reveal();
      if (focused) details.focus();
    });
    // Clear our metadata when another library player takes over.
    document.addEventListener('play', event => {
      if (!(event.target instanceof HTMLMediaElement)) return;
      if (event.target === player) { ownsMetadata = true; metadata(); }
      else if (ownsMetadata) {
        ownsMetadata = false;
        if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
      }
    }, true);
    hide.addEventListener('change', () => {
      try { localStorage.setItem('ocf-surprise-hidden:v1', String(hide.checked)); } catch (_) { /* Optional storage. */ }
      if (current) { concealed = hide.checked; present(); }
    });
    const availability = el('p'); availability.setAttribute('role', 'status'); choose.after(availability);
    const eligible = () => items.filter(item => item.edition === currentEdition());
    const updateAvailability = () => {
      choose.disabled = surprisePool(eligible(), currentFormat()).size === 0;
      availability.textContent = choose.disabled ? `Nenhuma sessão em ${currentFormat().toUpperCase()} está disponível na edição ${currentEdition()}. Escolha outro formato ou edição.` : '';
    };
    document.addEventListener('ocf-edition-change', updateAvailability); updateAvailability();
    const selectNext = () => {
      const format = currentFormat();
      const selected = next(eligible(), format);
      if (!selected) return;
      player.pause();
      if (!player.isConnected) title.after(player);
      current = selected; concealed = hide.checked;
      player.src = current.assets.find(a => a.format === format && safeURL(a.download_url)).download_url;
      player.dataset.sessionFormat = format;
      player.dataset.learnedRecording = learningKey(current);
      card.hidden = false;
      present();
      window.ocfRegisterMediaPlayer?.(player);
      window.ocfFocusPlaybackControl?.(player);
    };
    choose.addEventListener('click', async () => {
      choose.disabled = true;
      try {
        // Serialize cooperating tabs when Web Locks is available (HTTPS/localhost).
        if (navigator.locks?.request) await navigator.locks.request('ocf-surprise-selection', selectNext);
        else selectNext();
      } finally { updateAvailability(); }
    });
    window.addEventListener('pagehide', () => {
      player.pause();
      if (ownsMetadata && 'mediaSession' in navigator) navigator.mediaSession.metadata = null;
      ownsMetadata = false;
    });
  }

  function createSessionCard(item) {
    const card = el('article', undefined, 'session-card');
    card.dataset.functionId = item.id;
    card.dataset.edition = item.edition;
    const title = el('h3'); const page = el('a', item.guideTitle || item.title);
    page.href = item.href; title.append(page);
    const header = el('div', undefined, 'session-card-heading');
    const art = el('a', undefined, 'browse-artwork');
    art.href = item.href;
    const guideLabel = `Abrir o guia de ${item.guideTitle || item.title}`;
    art.setAttribute('aria-label', `Capa indisponível. ${guideLabel}`);
    const fallback = el('span', 'Capa indisponível', 'artwork-fallback'); art.append(fallback);
    if (item.artwork) {
      const image = el('img'); image.alt = ''; image.width = 96; image.height = 96;
      image.loading = 'lazy'; image.decoding = 'async';
      image.addEventListener('load', () => { fallback.hidden = true; art.setAttribute('aria-label', guideLabel); });
      image.addEventListener('error', () => { image.hidden = true; fallback.hidden = false; art.setAttribute('aria-label', `Capa indisponível. ${guideLabel}`); });
      image.src = item.artwork; art.append(image);
    }
    header.append(art, title); card.append(header);
    card.dataset.formatSession = JSON.stringify(item.assets.map(asset => asset.format));
    const metadata = [item.categoryLabel || item.category, item.id, item.locale, item.voice, item.edition && `v${item.edition}`].filter(Boolean).join(' · ');
    card.append(el('p', metadata, 'session-meta'));
    if (item.cues?.length) card.append(el('p', `Comando em português: ${item.cues.join(' · ')}`, 'session-cues'));
    const pinned = el('p', undefined, 'playback-status');
    pinned.hidden = true; pinned.setAttribute('data-playback-status', ''); pinned.setAttribute('role', 'status'); pinned.setAttribute('aria-live', 'polite');
    card.append(pinned);
    if (item.description) card.append(el('p', item.description));
    card.append(el('p', item.assets.length ? 'Gravação original disponível em inglês' : 'Sem gravação no catálogo verificado', 'function-status'));
    if (item.assets.some(a => ['mp3', 'flac'].includes(a.format))) {
      const launch = el('button', 'Mostrar reprodutor', 'show-player');
      launch.type = 'button';
      launch.setAttribute('aria-label', `Mostrar reprodutor de ${item.title}, ${item.locale}, ${item.voice}, edição ${item.edition}`);
      card.append(launch);
      const updateLaunch = () => { launch.disabled = !item.assets.some(a => a.format === currentFormat()); };
      document.addEventListener('ocf-edition-change', updateLaunch); updateLaunch();
      card.ocfEnsurePlayer = (requestedFormat = currentFormat()) => {
        const asset = item.assets.find(a => a.format === requestedFormat);
        if (!asset) return null;
        const existing = card.querySelector('audio');
        if (existing) return existing;
      const player = el('audio', undefined, 'ocf-compact-audio'); player.preload = 'none'; player.src = asset.download_url;
      player.dataset.sessionFormat = asset.format;
      player.dataset.formatSources = JSON.stringify(Object.fromEntries(item.assets.map(a => [a.format, a.download_url])));
      player.setAttribute('aria-label', `Ouvir ${item.title}, ${item.locale}, ${item.voice}, edição ${item.edition}`);
      player.dataset.sessionTitle = item.title;
      player.dataset.sessionEdition = item.edition;
      player.dataset.sessionLocale = item.locale;
      if (item.edition==="0.3.0" && item.locale==="en-US"
          && item.voiceId==="mike-original" && window.ocfPublicSmartEligible?.has(item.id))
        player.dataset.localSmart=item.id;
      player.dataset.learnedRecording = learningKey(item);
      launch.before(player);
      launch.hidden = true;
      window.ocfRegisterMediaPlayer?.(player);
      ['play', 'pause', 'ended', 'waiting', 'playing', 'error'].forEach(event => player.addEventListener(event, render));
      player.addEventListener('play', () => {
        lastPlayedItem = item;
        try { sessionStorage.removeItem(playbackStateKey); } catch (_) { /* Keep playback usable if storage is unavailable. */ }
      });
      ['pause', 'ended', 'ocf-format-switched'].forEach(event => player.addEventListener(event, () => savePlaybackState(item, player)));
      player.addEventListener('seeking', () => {
        if (player.dataset.ocfApplyingResume !== 'true') player.dataset.ocfLiveSeek = 'true';
      });
      player.addEventListener('seeked', () => {
        const liveSeek = player.dataset.ocfLiveSeek === 'true';
        if (liveSeek) {
          delete player.dataset.ocfResumePosition;
          delete player.dataset.ocfResumeEnded;
          delete player.dataset.ocfResumePositionExplicit;
          delete player.dataset.ocfRestoredBookmarkPending;
          delete player.dataset.ocfRestoredBookmarkPosition;
          delete player.dataset.ocfRestoredBookmarkEnded;
        }
        savePlaybackState(item, player, {liveSeek});
        if (liveSeek) delete player.dataset.ocfLiveSeek;
      });
        return player;
      };
      launch.addEventListener('click', () => {
        const player = card.ocfEnsurePlayer();
        if (player) window.ocfFocusPlaybackControl?.(player);
        window.ocfFormats?.refresh();
        render();
      });
    }
    item.assets.forEach(asset => {
      const format = String(asset.format || 'file').toUpperCase();
      const row = el('div', undefined, 'asset-row'); row.dataset.formatContent = asset.format;
      const label = el('label'); const checkbox = el('input'); checkbox.type = 'checkbox'; checkbox.checked = selection.has(asset.asset_id);
      checkbox.dataset.selectedAssetId = asset.asset_id;
      checkbox.setAttribute('aria-label', downloadActionName('Selecionar', format, item));
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selection.set(asset.asset_id, {...asset, sessionTitle: item.title, locale: item.locale, voice: item.voice, edition: item.edition, functionId: item.id, sessionItem: item});
        else selection.delete(asset.asset_id);
        updateSelection();
      });
      label.append(checkbox, document.createTextNode(` Selecionar ${format}`));
      const link = el('a', `Baixar ${format}`); link.href = asset.download_url;
      link.setAttribute('aria-label', downloadActionName('Baixar', format, item));
      row.append(label, link); card.append(row);
      const detail = el('details'); detail.dataset.formatContent = asset.format; detail.append(el('summary', `Detalhes do arquivo ${format}`));
      const filename = el('p'); filename.append(document.createTextNode('Nome do arquivo da edição: '), el('code', asset.filename));
      const checksum = el('p'); checksum.append(document.createTextNode('SHA-256: '), el('code', asset.sha256));
      detail.append(filename, checksum);
      const measurements = [asset.size_bytes ? `${(asset.size_bytes / 1048576).toFixed(1)} MiB` : '', asset.duration_seconds ? `${Math.floor(Math.round(asset.duration_seconds) / 60)}m ${Math.round(asset.duration_seconds) % 60}s` : '', asset.sample_rate_hz ? `${asset.sample_rate_hz} Hz` : ''].filter(Boolean);
      detail.append(el('p', measurements.join(' · '))); card.append(detail);
    });
    const issue = recordingIssueLink(item);
    if (issue) card.append(issue);
    if (item.releaseURL) { const link = el('a', 'Notas da edição e arquivos originais'); link.href = item.releaseURL; card.append(link); }
    return card;
  }
  Promise.all([
    fetch('../../browse-catalog.json').then(response => { if (!response.ok) throw new Error('Catalog unavailable'); return response.json(); }),
    fetch('../documentation-index.json').then(response => response.ok ? response.json() : {functions: []}).catch(() => ({functions: []})),
    fetch('../../source.json').then(response => response.ok ? response.json() : {}).catch(() => ({}))
  ]).then(([catalog, documentationIndex, sourcePin]) => {
    if (!supportedCatalog(catalog)) throw new Error('Unsupported catalog');
    if (documentationIndex.source_commit !== sourcePin.source_commit) documentationIndex = {functions: []};
    const documentation = {
      byId: Object.fromEntries((documentationIndex.functions || []).map(row => [row.function_id, {
        title: row.title, cues: row.cues,
        description: row.description,
        category: row.primary_category,
        categoryLabel: row.primary_category_label,
        categories: row.categories,
        searchText: `${row.categories.join(' ')} ${row.cues.join(' ')} ${row.search_terms.join(' ')}`
      }]))
    };
    const items = entries(catalog, documentation);
    const extras = document.getElementById('release-extras');
    catalog.releases.forEach(release => {
      const files = [...(release.collections || []), ...(release.companions || [])].filter(a => safeURL(a.download_url));
      if (!files.length) return;
      const details = el('details'); details.dataset.editionContent = release.version; details.hidden = release.version !== currentEdition(); details.append(el('summary', `Coleções e arquivos complementares — v${release.version}`));
      files.forEach(asset => {
        const row = el('p'); if (asset.audio_format) row.dataset.formatContent = asset.audio_format; const link = el('a', asset.filename); link.href = asset.download_url;
        row.append(link, el('code', asset.sha256)); details.append(row);
      });
      extras.append(details);
    });
    const audioItems = items.filter(item => item.assets.length);
    count.textContent = `${audioItems.length} gravações`;
    status.hidden = audioItems.length > 0;
    if (!audioItems.length) status.textContent = 'O catálogo verificado não lista gravações publicadas. Os guias continuam disponíveis.';
    [...new Set(audioItems.map(i => i.locale).filter(Boolean))].sort().forEach(value => {
      if (!locale) return;
      const option = el('option', value); option.value = value; locale.append(option);
    });
    const voices = new Map(audioItems.filter(i => i.voiceId).map(i => [i.voiceId, i.voice]));
    [...voices].sort((a, b) => a[1].localeCompare(b[1])).forEach(([value, name]) => {
      if (!voice) return;
      const option = el('option', name); option.value = value; voice.append(option);
    });
    restoreFilterState();
    const params = new URLSearchParams(location.search);
    const functionId = params.get('function');
    if (functionId) search.value = functionId;
    if (params.get('category') && category) category.value = params.get('category');
    search.disabled = false;
    catalogItems = items;
    setupSurprise(items);
    catalogCards = items.map(createSessionCard);
    results.replaceChildren(...catalogCards);
    restorePlaybackState(items);
    window.addEventListener('pagehide', () => {
      if (!lastPlayedItem) return;
      const index = catalogItems.indexOf(lastPlayedItem);
      const player = index >= 0 ? catalogCards[index]?.querySelector('audio') : null;
      if (!player) return;
      savePlaybackState(lastPlayedItem, player);
      if (!player.paused && !player.ended) player.pause();
    });
    window.ocfEditions?.refresh();
    document.addEventListener('ocf-edition-change', () => { render(); updateSelection(); });
    document.addEventListener('ocf-learned-filter-change', () => { render(); updateSelection(); });
    const onFilter = () => { saveFilterState(); render(); updateSelection(); };
    filterControls.forEach(([, control]) => {
      control.addEventListener('input', onFilter);
      control.addEventListener('change', onFilter);
    });
    clearFilters?.addEventListener('click', () => {
      filterControls.forEach(([, control]) => { control.value = ''; });
      pinnedItems.clear();
      const url = new URL(location.href); url.searchParams.delete('function'); url.searchParams.delete('category');
      history.replaceState({}, '', url); saveFilterState(); render(); updateSelection(); search.focus();
    });
    window.ocfFormats?.refresh();
    render(); updateSelection();
  }).catch(() => {
    count.textContent = 'Detalhes do áudio publicado indisponíveis';
    status.hidden = false;
    status.textContent = 'Não foi possível carregar os detalhes do áudio publicado. Os guias de funções e os links diretos de download continuam disponíveis.';
    document.querySelector('.library-tools')?.setAttribute('hidden', '');
    document.querySelector('.selection-tools')?.setAttribute('hidden', '');
    resultsCount.textContent = '';
  });
})();
