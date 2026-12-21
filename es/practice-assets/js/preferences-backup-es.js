/* One device-local backup, with independent selectable scopes. No network writes. */
(() => {
  'use strict';
  const LIMIT = 16 * 1024;
  const SMART_LIMIT = 128 * 1024;
  const LIBRARY_LIMIT = 2 * 1024 * 1024;
  const TOTAL_LIMIT = LIMIT + SMART_LIMIT + LIBRARY_LIMIT;
  const SMART_KEY = 'ocf.smart-play.preferences.v1';
  const SMART_PREFIX = SMART_KEY + '.session.';
  const MODES = ['standard', 'full', 'experienced', 'advanced'];
  const CONTROLS = ['preparation', 'relaxation', 'resonant-tuning', 'energy-ball', 'affirmation', 'return'];
  const VALUES = ['off', 'reminder', 'short', 'full'];
  const SCOPES = {settings: 'Preferencias del sitio y del audio', smartPlay: 'Ajustes de Smart Play', library: 'Elementos guardados (Aprendidas, Favoritos, Pendientes, afirmaciones y Mi mañana)'};
  const size = text => new TextEncoder().encode(text).length;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const shape = (value, names) => object(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));
  const sessionId = id => /^[a-z0-9-]{1,120}$/.test(id);
  function validate(text, editions) {
    if (typeof text !== 'string' || size(text) > LIMIT) throw Error('Settings backup exceeds 16 KiB.');
    let value; try { value = JSON.parse(text); } catch (_) { throw Error('Invalid settings JSON.'); }
    if (!shape(value, ['edition', 'format', 'kind', 'schema', 'theme']) || value.schema !== 1 || value.kind !== 'ocf-site-preferences' || !['system','light','dark','black'].includes(value.theme) || !['mp3','flac'].includes(value.format) || !['latest',...editions].includes(value.edition)) throw Error('Unsupported or invalid settings backup. No settings changed.');
    return value;
  }
  function smartChoice(value, legacy = false) {
    const mode = value?.mode ?? (legacy ? value?.preset : undefined);
    const choices = value?.choices ?? (legacy ? {} : undefined);
    if (!shape(value, ['mode', 'choices']) && !(legacy && object(value) && Object.keys(value).every(k => ['mode','preset','choices'].includes(k)))) return null;
    if (!MODES.includes(mode) || !object(choices)) return null;
    for (const [control, choice] of Object.entries(choices)) if (!CONTROLS.includes(control) || !VALUES.includes(choice)) return null;
    return {mode, choices};
  }
  function validateSmart(value) {
    const bad = () => { throw Error('Unsupported or invalid Smart Play settings backup.'); };
    if (!shape(value, ['kind', 'schema', 'default', 'sessions']) || value.kind !== 'ocf-smart-play-preferences' || value.schema !== 1 || !object(value.sessions) || size(JSON.stringify(value)) > SMART_LIMIT) bad();
    const defaultChoice = value.default === null ? null : smartChoice(value.default, true);
    if (value.default !== null && !defaultChoice) bad();
    const sessions = {};
    for (const [id, item] of Object.entries(value.sessions)) {
      const choice = smartChoice(item, true);
      if (!sessionId(id) || !choice) bad();
      sessions[id] = choice;
    }
    return {kind: value.kind, schema: 1, default: defaultChoice, sessions};
  }
  function decode(text, editions) {
    if (typeof text !== 'string' || size(text) > TOTAL_LIMIT) throw Error('La copia supera el límite de importación. Los elementos guardados no deben superar los 2 MiB.');
    let value; try { value = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (_) { throw Error('Copia de seguridad no compatible o dañada: el archivo JSON no es válido.'); }
    let sections;
    if (value?.kind === 'ocf-site-preferences') sections = {settings: validate(text.replace(/^\uFEFF/, ''), editions)};
    else if (value?.kind === 'ocf-smart-play-preferences') sections = {smartPlay: value};
    else if (object(value) && !Object.hasOwn(value, 'kind') && Object.hasOwn(value, 'records')) {
      if (size(text) > LIBRARY_LIMIT) throw Error('Saved-items backup exceeds 2 MiB.');
      sections = {library: value};
    } else {
      if (!shape(value, ['kind','schema','sections']) || value.kind !== 'ocf-site-backup' || value.schema !== 1 || !object(value.sections) || !Object.keys(value.sections).length || Object.keys(value.sections).some(key => !Object.hasOwn(SCOPES, key))) throw Error('La copia del sitio no es compatible o no es válida. No se cambió ningún ajuste.');
      sections = value.sections;
    }
    const out = {};
    if (Object.hasOwn(sections, 'settings')) out.settings = validate(JSON.stringify(sections.settings), editions);
    if (Object.hasOwn(sections, 'smartPlay')) out.smartPlay = validateSmart(sections.smartPlay);
    if (Object.hasOwn(sections, 'library')) {
      if (!object(sections.library) || size(JSON.stringify(sections.library)) > LIBRARY_LIMIT) throw Error('Unsupported or oversized saved-items backup.');
      out.library = sections.library;
    }
    return out;
  }
  function snapshotSmart(storage) {
    const raw = storage.getItem(SMART_KEY);
    return validateSmart({kind:'ocf-smart-play-preferences',schema:1,default:raw===null?null:JSON.parse(raw),
      sessions:Object.fromEntries(Object.keys(storage).filter(key => key.startsWith(SMART_PREFIX) && sessionId(key.slice(SMART_PREFIX.length)))
        .map(key => [key.slice(SMART_PREFIX.length), JSON.parse(storage.getItem(key))]))});
  }
  function applySmart(storage, value) {
    // Restore the default and merge explicitly backed-up sessions. Other saved sessions and friendly labels stay put.
    const entries = [[SMART_KEY, value.default], ...Object.entries(value.sessions).map(([id, setting]) => [SMART_PREFIX + id, setting])];
    const previous = entries.map(([key]) => [key, storage.getItem(key)]);
    const write = (key, text) => text===null ? storage.removeItem(key) : storage.setItem(key,text);
    let applied = 0;
    try {
      for (const [key, setting] of entries) { write(key, setting===null ? null : JSON.stringify(setting)); applied++; }
    } catch (_) {
      try { for (const [key, raw] of previous.slice(0,applied).reverse()) write(key,raw); }
      catch (_) { throw Error('Smart Play storage failed and some settings could not be restored. Check your Smart Play defaults before retrying.'); }
      throw Error('Browser storage could not save the Smart Play settings. They were not changed.');
    }
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = {validate, decode, validateSmart, snapshotSmart, applySmart, LIMIT, TOTAL_LIMIT}; return; }
  const preferences = document.getElementById('preferences');
  const edition = document.getElementById('edition-filter'), format = document.getElementById('format-filter'), theme = document.querySelector('[data-theme-toggle]');
  if (!preferences || !edition || !format || !theme) return;
  const versions = () => [...edition.options].map(option => option.value);
  const node = (tag,text,parent) => {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
  const section=node('details',undefined,preferences);section.className='preferences-backup';
  node('summary','Copia de seguridad del sitio',section);
  node('p','Transfiere tus ajustes y elementos guardados a otro navegador en un solo archivo. Se queda en tu dispositivo. Si incluyes elementos guardados, no compartas el archivo: puede contener texto personal.',section);
  const chosen=node('fieldset',undefined,section);
  node('legend','Incluir en la exportación',chosen);
  const toggles=new Map();
  for (const [key,title] of Object.entries(SCOPES)) {
    const label=node('label',undefined,chosen), check=node('input',undefined,label);
    check.type='checkbox';check.checked=true;label.append(' '+title);toggles.set(key,check);
  }
  const notice=node('p','',section);notice.setAttribute('role','status');
  const button=(label,action)=>{const b=node('button',label,section);b.type='button';b.addEventListener('click',action);return b;};
  const current=()=>({schema:1,kind:'ocf-site-preferences',theme:theme.dataset.themePreference||'system',edition:edition.value,format:format.value});
  const library=()=>window.ocfPrivateLibrary?.backup;
  const smartStorage=()=>{
    try { const storage=window.localStorage; void storage.length; return storage; }
    catch (_) { throw Error('Smart Play settings are unavailable. Uncheck Smart Play settings to export your other data.'); }
  };
  let exporting=false;
  const exportButton=button('Exportar copia de seguridad del sitio',async()=>{
    if(exporting)return;
    exporting=true;updateExport();
    try {
      const sections={};
      if(toggles.get('settings').checked)sections.settings=current();
      if(toggles.get('smartPlay').checked)sections.smartPlay=snapshotSmart(smartStorage());
      if(toggles.get('library').checked) {
        const saved=library();
        if(!saved)throw Error('Los elementos guardados no están disponibles. Inténtalo de nuevo o desmarca Elementos guardados para exportar solo tus ajustes.');
        sections.library=await saved.snapshot();
      }
      const scoped=Object.keys(sections);
      const single=scoped.length===1?scoped[0]:null;
      const text=JSON.stringify(single?sections[single]:{kind:'ocf-site-backup',schema:1,sections});
      decode(text,versions());
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
      const a=node('a');a.href=url;a.download=({settings:'ocf-site-settings-v1.json',smartPlay:'ocf-smart-play-settings.json',library:'ocf-private-library-backup.json'})[single]||'ocf-site-backup-v1.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      notice.textContent='Se descargó la copia de seguridad del sitio.';
    } catch(error) {notice.textContent=error.message;}
    finally {exporting=false;updateExport();}
  });
  const updateExport=()=>{exportButton.disabled=exporting||![...toggles.values()].some(check=>check.checked);};
  chosen.addEventListener('change',updateExport);
  const label=node('label','Importar copia de seguridad (JSON) ',section);
  const input=node('input',undefined,label);input.type='file';input.accept='.json,application/json';
  const preview=node('div',undefined,section);
  let pending=null,reading=null,generation=0;
  async function commit(target,confirm,cancel) {
    if(input.disabled)return;
    if(target!==pending || (target.saved && target.epoch!==target.saved.epoch())) {
      notice.textContent='Cambiaron los elementos guardados o el archivo seleccionado. Revisa la copia de seguridad antes de volver a importar.';return;
    }
    const completed=[];
    input.disabled=true;confirm.disabled=true;cancel.disabled=true;
    try {
      let storage;
      if(target.sections.smartPlay) {
        try {storage=window.localStorage; void storage.length;}
        catch (_) {throw Error('El almacenamiento del navegador no está disponible. No se importó nada.');}
      }
      if(target.saved) completed.push(await target.saved.merge(target.candidate,target.epoch));
      if(target.sections.smartPlay) {
        applySmart(storage,target.sections.smartPlay);
        document.dispatchEvent(new Event('ocf-smart-preferences-import'));
        completed.push('Smart Play defaults and included sessions restored.');
      }
      if(target.sections.settings) {
        const value=target.sections.settings;
        // Existing controllers retain their playback and storage behavior.
        for(let i=0;i<4&&theme.dataset.themePreference!==value.theme;i++)theme.click();
        edition.value=value.edition;edition.dispatchEvent(new Event('change',{bubbles:true}));
        format.value=value.format;format.dispatchEvent(new Event('change',{bubbles:true}));
        completed.push('Site settings applied. Browser storage availability determines whether settings persist.');
      }
      clear();notice.textContent=completed.join(' ');
    } catch(error) {
      clear();notice.textContent=[...completed,error.message].join(' ');
    } finally {input.disabled=false;if(preferences.open)input.focus();}
  }
  function clear(clearFile=true){pending=null;reading=null;generation++;preview.replaceChildren();if(clearFile)input.value='';}
  clear();
  input.addEventListener('change',async()=>{
    const file=input.files[0];clear(false);const turn=generation;if(!file)return;
    notice.textContent='';
    const saved=library(), epoch=saved?.epoch()??null;
    reading=saved?{saved,epoch}:null;
    try {
      if(file.size>TOTAL_LIMIT)throw Error('La copia supera el límite de importación. Los elementos guardados no deben superar los 2 MiB.');
      const sections=decode(await file.text(),versions());
      if(turn!==generation)return;
      if(!sections.library)reading=null;
      if(sections.library && !saved)throw Error('Los elementos guardados no están disponibles. No se importó nada. Inténtalo cuando termine de cargar la página.');
      const candidate=sections.library ? await saved.review(JSON.stringify(sections.library),epoch) : null;
      if(turn!==generation || (candidate && saved.epoch()!==epoch))return;
      const target={sections, candidate, saved:candidate?saved:null, epoch};
      pending=target;reading=null;
      node('p','Included: '+Object.keys(sections).map(key=>SCOPES[key]).join('; ')+'. Other data stays unchanged.',preview);
      if(sections.settings) {
        const value=sections.settings;
        node('p',`Preview: theme ${value.theme}; audio edition ${value.edition}; format ${value.format.toUpperCase()}.`,preview);
      }
      if(sections.smartPlay)node('p',`Restore the Smart Play default and merge settings for ${Object.keys(sections.smartPlay.sessions).length} saved sessions. Current playback is not restarted by these choices.`,preview);
      if(candidate)saved.renderReview(candidate,preview);
      const cancel=node('button','Cancelar importación',preview);cancel.type='button';
      cancel.addEventListener('click',()=>{if(target!==pending)return;clear();notice.textContent='Importación cancelada. No se cambió nada.';input.focus();});
      const confirm=node('button','Confirmar la importación y combinar los datos',preview);confirm.type='button';
      confirm.addEventListener('click',()=>commit(target,confirm,cancel));
      notice.textContent='Copia validada. No cambiará nada hasta que confirmes.';
    }catch(error){if(turn===generation){reading=null;notice.textContent=error.message;}}
  });
  document.addEventListener('ocf-private-library-reset',()=>{if(!input.disabled)clear();});
  window.addEventListener('storage',()=>{const state=pending||reading;if(!input.disabled&&state?.saved&&state.epoch!==state.saved.epoch())clear();});
  preferences.addEventListener('close',()=>{if(!input.disabled)clear();});
})();
