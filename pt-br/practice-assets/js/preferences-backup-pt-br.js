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
  const SCOPES = {settings: 'Preferências do site e do áudio', smartPlay: 'Configurações do Smart Play', library: 'Itens salvos (Aprendidos, Favoritos, Para fazer, afirmações e Minha manhã)'};
  const THEMES = {system:'do sistema',light:'claro',dark:'escuro',black:'preto'};
  const LATEST = 'mais recente';
  const MODEL_ERRORS = {"Unsupported or corrupt affirmation data. Existing lines have not been replaced.":"Os dados de afirmações são incompatíveis ou estão corrompidos. As afirmações existentes não foram substituídas.","Conflicting affirmation copy could not be merged safely.":"Não foi possível combinar com segurança a cópia de afirmação em conflito.","Unsupported or corrupt morning routine. Existing cues have not been replaced.":"A rotina da manhã é incompatível ou está corrompida. Os comandos existentes não foram substituídos.","Invalid public affirmation catalog.":"O catálogo público de afirmações é inválido.","Invalid public affirmation record.":"Um registro do catálogo público de afirmações é inválido.","Duplicate current public affirmation.":"Há uma afirmação pública duplicada no catálogo atual."};
  function displayError(error) {
    const text = error?.message || '';
    if (Object.hasOwn(MODEL_ERRORS,text)) return MODEL_ERRORS[text];
    const match = /^The (\d+)-line collection capacity would be exceeded\./.exec(text);
    if (match) return `O limite de ${match[1]} afirmações seria ultrapassado. As existentes não foram substituídas; divida a coleção ou remova algumas antes de importar.`;
    if (error?.name === 'SyntaxError') return 'Não foi possível ler as configurações salvas. Confira os dados antes de tentar novamente.';
    if (['QuotaExceededError','SecurityError','NotAllowedError','TypeError','RangeError'].includes(error?.name)) return 'Não foi possível acessar o armazenamento do navegador. Confira os dados atuais antes de tentar novamente.';
    return text || 'Não foi possível concluir a operação. Confira os dados atuais antes de tentar novamente.';
  }
  const size = text => new TextEncoder().encode(text).length;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const shape = (value, names) => object(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));
  const sessionId = id => /^[a-z0-9-]{1,120}$/.test(id);
  function validate(text, editions) {
    if (typeof text !== 'string' || size(text) > LIMIT) throw Error('O backup das configurações ultrapassa 16 KiB.');
    let value; try { value = JSON.parse(text); } catch (_) { throw Error('JSON de configurações inválido.'); }
    if (!shape(value, ['edition', 'format', 'kind', 'schema', 'theme']) || value.schema !== 1 || value.kind !== 'ocf-site-preferences' || !['system','light','dark','black'].includes(value.theme) || !['mp3','flac'].includes(value.format) || !['latest',...editions].includes(value.edition)) throw Error('Backup de configurações incompatível ou inválido. Nenhuma configuração foi alterada.');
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
    const bad = () => { throw Error('Backup das configurações do Smart Play incompatível ou inválido.'); };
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
    if (typeof text !== 'string' || size(text) > TOTAL_LIMIT) throw Error('O backup do site supera o limite de importação. Os itens salvos não devem ultrapassar 2 MiB.');
    let value; try { value = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (_) { throw Error('Backup incompatível ou danificado: JSON inválido.'); }
    let sections;
    if (value?.kind === 'ocf-site-preferences') sections = {settings: validate(text.replace(/^\uFEFF/, ''), editions)};
    else if (value?.kind === 'ocf-smart-play-preferences') sections = {smartPlay: value};
    else if (object(value) && !Object.hasOwn(value, 'kind') && Object.hasOwn(value, 'records')) {
      if (size(text) > LIBRARY_LIMIT) throw Error('O backup dos itens salvos ultrapassa 2 MiB.');
      sections = {library: value};
    } else {
      if (!shape(value, ['kind','schema','sections']) || value.kind !== 'ocf-site-backup' || value.schema !== 1 || !object(value.sections) || !Object.keys(value.sections).length || Object.keys(value.sections).some(key => !Object.hasOwn(SCOPES, key))) throw Error('Backup do site incompatível ou inválido. Nenhuma configuração foi alterada.');
      sections = value.sections;
    }
    const out = {};
    if (Object.hasOwn(sections, 'settings')) out.settings = validate(JSON.stringify(sections.settings), editions);
    if (Object.hasOwn(sections, 'smartPlay')) out.smartPlay = validateSmart(sections.smartPlay);
    if (Object.hasOwn(sections, 'library')) {
      if (!object(sections.library) || size(JSON.stringify(sections.library)) > LIBRARY_LIMIT) throw Error('Backup dos itens salvos incompatível ou acima do limite de tamanho.');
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
      catch (_) { throw Error('O armazenamento do Smart Play falhou e algumas configurações não puderam ser restauradas. Confira as configurações padrão do Smart Play antes de tentar novamente.'); }
      throw Error('O armazenamento do navegador não conseguiu salvar as configurações do Smart Play. Elas não foram alteradas.');
    }
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = {validate, decode, validateSmart, snapshotSmart, applySmart, LIMIT, TOTAL_LIMIT}; return; }
  const preferences = document.getElementById('preferences');
  const edition = document.getElementById('edition-filter'), format = document.getElementById('format-filter'), theme = document.querySelector('[data-theme-toggle]');
  if (!preferences || !edition || !format || !theme) return;
  const versions = () => [...edition.options].map(option => option.value);
  const node = (tag,text,parent) => {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
  const section=node('details',undefined,preferences);section.className='preferences-backup';
  node('summary','Backup do site',section);
  node('p','Transfira as configurações e os itens salvos para outro navegador em um único arquivo. O arquivo fica no seu dispositivo. Se incluir itens salvos, mantenha-o privado: ele pode conter texto pessoal.',section);
  const chosen=node('fieldset',undefined,section);
  node('legend','Incluir na exportação',chosen);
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
    catch (_) { throw Error('As configurações do Smart Play estão indisponíveis. Desmarque Configurações do Smart Play para exportar os outros dados.'); }
  };
  let exporting=false;
  const exportButton=button('Exportar backup do site',async()=>{
    if(exporting)return;
    exporting=true;updateExport();
    try {
      const sections={};
      if(toggles.get('settings').checked)sections.settings=current();
      if(toggles.get('smartPlay').checked)sections.smartPlay=snapshotSmart(smartStorage());
      if(toggles.get('library').checked) {
        const saved=library();
        if(!saved)throw Error('Os itens salvos estão indisponíveis. Tente novamente ou desmarque Itens salvos para exportar apenas as configurações.');
        sections.library=await saved.snapshot();
      }
      const scoped=Object.keys(sections);
      const single=scoped.length===1?scoped[0]:null;
      const text=JSON.stringify(single?sections[single]:{kind:'ocf-site-backup',schema:1,sections});
      decode(text,versions());
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
      const a=node('a');a.href=url;a.download=({settings:'ocf-site-settings-v1.json',smartPlay:'ocf-smart-play-settings.json',library:'ocf-private-library-backup.json'})[single]||'ocf-site-backup-v1.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      notice.textContent='O backup do site foi baixado.';
    } catch(error) {notice.textContent=displayError(error);}
    finally {exporting=false;updateExport();}
  });
  const updateExport=()=>{exportButton.disabled=exporting||![...toggles.values()].some(check=>check.checked);};
  chosen.addEventListener('change',updateExport);
  const label=node('label','Importar backup (JSON) ',section);
  const input=node('input',undefined,label);input.type='file';input.accept='.json,application/json';
  const preview=node('div',undefined,section);
  let pending=null,reading=null,generation=0;
  async function commit(target,confirm,cancel) {
    if(input.disabled)return;
    if(target!==pending || (target.saved && target.epoch!==target.saved.epoch())) {
      notice.textContent='Os itens salvos ou o arquivo selecionado mudaram. Confira novamente o conteúdo do backup antes de importar.';return;
    }
    const completed=[];
    input.disabled=true;confirm.disabled=true;cancel.disabled=true;
    try {
      let storage;
      if(target.sections.smartPlay) {
        try {storage=window.localStorage; void storage.length;}
        catch (_) {throw Error('O armazenamento do navegador está indisponível. Nada foi importado.');}
      }
      if(target.saved) completed.push(await target.saved.merge(target.candidate,target.epoch));
      if(target.sections.smartPlay) {
        applySmart(storage,target.sections.smartPlay);
        document.dispatchEvent(new Event('ocf-smart-preferences-import'));
        completed.push('As configurações padrão do Smart Play e as sessões incluídas foram restauradas.');
      }
      if(target.sections.settings) {
        const value=target.sections.settings;
        // Existing controllers retain their playback and storage behavior.
        for(let i=0;i<4&&theme.dataset.themePreference!==value.theme;i++)theme.click();
        edition.value=value.edition;edition.dispatchEvent(new Event('change',{bubbles:true}));
        format.value=value.format;format.dispatchEvent(new Event('change',{bubbles:true}));
        completed.push('As preferências do site foram aplicadas. Elas serão mantidas se o armazenamento do navegador estiver disponível.');
      }
      clear();notice.textContent=completed.join(' ');
    } catch(error) {
      clear();notice.textContent=[...completed,displayError(error)].join(' ');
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
      if(file.size>TOTAL_LIMIT)throw Error('O backup do site supera o limite de importação. Os itens salvos não devem ultrapassar 2 MiB.');
      const sections=decode(await file.text(),versions());
      if(turn!==generation)return;
      if(!sections.library)reading=null;
      if(sections.library && !saved)throw Error('Os itens salvos estão indisponíveis. Nada foi importado. Tente novamente quando a página terminar de carregar.');
      const candidate=sections.library ? await saved.review(JSON.stringify(sections.library),epoch) : null;
      if(turn!==generation || (candidate && saved.epoch()!==epoch))return;
      const target={sections, candidate, saved:candidate?saved:null, epoch};
      pending=target;reading=null;
      node('p','Incluído: '+Object.keys(sections).map(key=>SCOPES[key]).join('; ')+'. Os outros dados permanecem inalterados.',preview);
      if(sections.settings) {
        const value=sections.settings;
        node('p',`Prévia: tema ${THEMES[value.theme]}; edição de áudio ${value.edition==='latest'?LATEST:value.edition}; formato ${value.format.toUpperCase()}.`,preview);
      }
      if(sections.smartPlay)node('p',`Restaura as configurações padrão do Smart Play e combina as configurações de ${Object.keys(sections.smartPlay.sessions).length} ${Object.keys(sections.smartPlay.sessions).length===1?'sessão salva':'sessões salvas'}. Essas opções não reiniciam a reprodução atual.`,preview);
      if(candidate)saved.renderReview(candidate,preview);
      const cancel=node('button','Cancelar importação',preview);cancel.type='button';
      cancel.addEventListener('click',()=>{if(target!==pending)return;clear();notice.textContent='Importação cancelada. Nada mudou.';input.focus();});
      const confirm=node('button','Confirmar importação e mesclar',preview);confirm.type='button';
      confirm.addEventListener('click',()=>commit(target,confirm,cancel));
      notice.textContent='Backup validado. Nada muda até você confirmar.';
    }catch(error){if(turn===generation){reading=null;notice.textContent=displayError(error);}}
  });
  document.addEventListener('ocf-private-library-reset',()=>{if(!input.disabled)clear();});
  window.addEventListener('storage',()=>{const state=pending||reading;if(!input.disabled&&state?.saved&&state.epoch!==state.saved.epoch())clear();});
  preferences.addEventListener('close',()=>{if(!input.disabled)clear();});
})();
