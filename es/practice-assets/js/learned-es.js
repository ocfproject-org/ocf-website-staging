/* Private learning records and personal choices. No analytics, progress URLs, or network writes. */
(() => {
  'use strict';
  const affirmations = typeof module !== 'undefined' && module.exports ? require('./affirmations-state.js') : globalThis.ocfAffirmationsState;
  const routine = typeof module !== 'undefined' && module.exports ? require('./morning-state.js') : globalThis.ocfMorningState;
  const KEY = 'ocf-learned:v1';
  const LIMIT = 2 * 1024 * 1024;
  const MAX_RECORDS = 500;
  const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  const digest = async value => Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(value)))), b => b.toString(16).padStart(2, '0')).join('');
  const MODEL_ERRORS = {"Unsupported or corrupt affirmation data. Existing lines have not been replaced.":"Los datos de afirmaciones no son compatibles o están dañados. No se sustituyeron las afirmaciones existentes.","Conflicting affirmation copy could not be merged safely.":"No se pudo combinar de forma segura la copia de afirmación en conflicto.","Unsupported or corrupt morning routine. Existing cues have not been replaced.":"La rutina de la mañana no es compatible o está dañada. No se sustituyeron los comandos existentes.","Invalid public affirmation catalog.":"El catálogo público de afirmaciones no es válido.","Invalid public affirmation record.":"Un registro del catálogo público de afirmaciones no es válido.","Duplicate current public affirmation.":"Hay una afirmación pública duplicada en el catálogo actual."};
  function localizeError(error) {
    const text = error?.message || '';
    if (Object.hasOwn(MODEL_ERRORS,text)) return MODEL_ERRORS[text];
    const match = /^The (\d+)-line collection capacity would be exceeded\./.exec(text);
    if (match) return `Se superaría el límite de ${match[1]} afirmaciones. No se sustituyeron las existentes; divide la colección o elimina algunas antes de importar.`;
    if (['SyntaxError','QuotaExceededError','SecurityError','NotAllowedError','TypeError','RangeError'].includes(error?.name)) return 'No se pudo completar la operación. Revisa los datos actuales antes de volver a intentarlo.';
    return text || 'No se pudo completar la operación.';
  }
  const fail = () => { throw new Error('La copia de aprendizaje no es compatible o está dañada. No se sustituyeron los registros existentes.'); };
  const object = (v, keys) => {
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).sort().join('|') !== [...keys].sort().join('|')) fail();
  };
  const string = (v, max = 2048) => { if (typeof v !== 'string' || !v.length || v.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v)) fail(); };
  const hex = (v, length) => { if (typeof v !== 'string' || !(new RegExp(`^[a-f0-9]{${length}}$`)).test(v)) fail(); };
  const nullableHex = (v, length) => { if (v !== null) hex(v, length); };
  const uuid = v => { if (typeof v !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v)) fail(); };
  const identity = record => canonical({subject: record.subject, guide: record.guide, recording: record.recording, external: record.external});
  async function validateRecord(record, subjects) {
    object(record, ['id', 'subject', 'markedAt', 'guide', 'recording', 'external']);
    uuid(record.id);
    if (typeof record.subject !== 'string' || !Object.hasOwn(subjects, record.subject)) fail();
    if (typeof record.markedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(record.markedAt) || !Number.isFinite(Date.parse(record.markedAt)) || new Date(record.markedAt).toISOString() !== record.markedAt) fail();
    if (canonical(record).length > 64000) fail();
    const guide = record.guide;
    if (record.subject.startsWith('OCF-')) {
      object(guide, ['commit', 'locale', 'fingerprint', 'snapshot']);
      hex(guide.commit, 40); string(guide.locale, 32); hex(guide.fingerprint, 64);
      object(guide.snapshot, ['schema', 'fields']);
      if (guide.snapshot.schema !== 1 || !guide.snapshot.fields || typeof guide.snapshot.fields !== 'object' || Array.isArray(guide.snapshot.fields)) fail();
      const fields = Object.entries(guide.snapshot.fields);
      if (fields.length > 256) fail();
      for (const [key, value] of fields) { if (!/^(description|command\.[A-Za-z0-9_.-]+|lifecycle\.(activation|persistence|release_command|trigger\.\d+|scope\.\d+\.(kind|activation|persistence|description))|safety\.\d+)$/.test(key)) fail(); string(value, 4096); }
      if (await digest(guide.snapshot) !== guide.fingerprint) fail();
    } else if (guide !== null) fail();
    const recording = record.recording;
    if (recording !== null) {
      object(recording, ['tag', 'edition', 'locale', 'voice', 'source_commit', 'master_sha256', 'render_source', 'assets']);
      if (typeof recording.tag !== 'string' || typeof recording.edition !== 'string' || !/^audio-\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(recording.tag) || !/^\d+\.\d+\.\d+$/.test(recording.edition)) fail();
      string(recording.locale, 32); string(recording.voice, 100);
      nullableHex(recording.source_commit, 40); nullableHex(recording.master_sha256, 64);
      if (recording.render_source !== null) {
        object(recording.render_source, ['base_commit', 'state', 'snapshot_sha256']);
        nullableHex(recording.render_source.base_commit, 40); nullableHex(recording.render_source.snapshot_sha256, 64);
        if (!['committed', 'clean', 'frozen-working-tree'].includes(recording.render_source.state)) fail();
      }
      if (!Array.isArray(recording.assets) || !recording.assets.length || recording.assets.length > 8) fail();
      for (const asset of recording.assets) {
        object(asset, ['id', 'format', 'sha256']); hex(asset.sha256, 64);
        if (!/^asset-[a-f0-9]{64}$/.test(asset.id) || !['flac', 'mp3'].includes(asset.format)) fail();
      }
    }
    if (record.subject === 'preparation:ocf' && recording === null) fail();
    if (record.subject === 'preparation:human-plus') {
      if (recording !== null) fail();
      object(record.external, ['edition', 'date']);
      if (record.external.edition !== null) string(record.external.edition, 120);
      if (record.external.date !== null && (!/^\d{4}-\d\d-\d\d$/.test(record.external.date) || new Date(`${record.external.date}T00:00:00Z`).toISOString().slice(0, 10) !== record.external.date)) fail();
    } else if (record.external !== null) fail();
    return record;
  }
  async function parseBackup(text, subjects) {
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > LIMIT) fail();
    let parsed; try { parsed = JSON.parse(text.replace(/^\uFEFF/,'')); } catch (_) { fail(); }
    object(parsed, ['schema', 'records']);
    if (parsed.schema !== 1 || !Array.isArray(parsed.records) || parsed.records.length > MAX_RECORDS) fail();
    const ids = new Set(); const identities = new Set();
    for (const record of parsed.records) {
      await validateRecord(record, subjects);
      if (ids.has(record.id) || identities.has(identity(record))) fail();
      ids.add(record.id); identities.add(identity(record));
    }
    return parsed.records;
  }
  const newer = (a, b) => {
    if (!/^\d+\.\d+\.\d+$/.test(a) || !/^\d+\.\d+\.\d+$/.test(b)) return false;
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    return x[0] !== y[0] ? x[0] > y[0] : x[1] !== y[1] ? x[1] > y[1] : x[2] > y[2];
  };
  function status(record, current) {
    return {
      guideChanged: Boolean(record.guide && current.guide && record.guide.fingerprint !== current.guide.fingerprint),
      newerEdition: Boolean(record.recording && current.recordings.some(r => r.locale === record.recording.locale && r.voice === record.recording.voice && newer(r.edition, record.recording.edition))),
    };
  }
  function validateFlag(flag, subjects) {
    object(flag, ['subject', 'kind']);
    if (typeof flag.subject !== 'string' || !Object.hasOwn(subjects, flag.subject) || flag.subject === 'preparation:human-plus' || !['favorite', 'todo'].includes(flag.kind)) fail();
    return flag;
  }
  async function parsePersonalBackup(text, subjects) {
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > LIMIT) fail();
    let value; try { value = JSON.parse(text.replace(/^\uFEFF/,'')); } catch (_) { fail(); }
    if (value?.schema === 1) return {records: await parseBackup(text, subjects), flags: [], affirmations: null, routine: null};
    object(value, [4,5].includes(value?.schema) ? ['schema', 'records', 'flags', 'affirmations', 'routine'] : value?.schema === 3 ? ['schema', 'records', 'flags', 'affirmations'] : ['schema', 'records', 'flags']);
    if (![2,3,4,5].includes(value.schema) || !Array.isArray(value.flags) || value.flags.length > 120) fail();
    const seen = new Set();
    value.flags.forEach(flag => { validateFlag(flag, subjects); const key = `${flag.subject}:${flag.kind}`; if (seen.has(key)) fail(); seen.add(key); });
    if(value.schema===4&&value.routine?.some(row=>row?.kind==='hplus'))fail();
    const records = await parseBackup(JSON.stringify({schema: 1, records: value.records}), subjects);
    return {records, flags: value.flags, affirmations: value.schema >= 3 ? affirmations.validate(value.affirmations) : null, routine: value.schema >= 4 ? await routine.verify(value.routine,subjects,validateRecord) : null};
  }
  class Store {
    constructor(storage, subjects) { this.storage = storage; this.subjects = subjects; this.memory = new Map(); this.warning = ''; this.blocked = false; }
    fallback() { this.storage = null; this.warning = 'Los cambios solo están en memoria y se perderán al salir de esta página. El almacenamiento del navegador no está disponible; los datos guardados en otras pestañas pueden ser distintos.'; }
    config(includeManual = true) {
      let raw;
      try { raw = this.storage ? this.storage.getItem(KEY) : this.memory.get(KEY); } catch (_) { this.fallback(); raw = this.memory.get(KEY); }
      if (!raw) { this.blocked = false; return null; }
      try { const value = JSON.parse(raw); const scoped=Object.hasOwn(value||{},'manualOnly'); object(value, scoped?['schema','epoch','manualOnly']:['schema','epoch']); if (value.schema !== 1 || (scoped && value.manualOnly !== true)) fail(); uuid(value.epoch); this.blocked = false; return scoped&&!includeManual?null:value; }
      catch (_) { this.blocked = true; this.warning = 'Los ajustes de aprendizaje guardados no son compatibles o están dañados. No se han sobrescrito. Exporta los registros legibles antes de restablecerlos deliberadamente.'; return null; }
    }
    put(key, value) {
      try { if (this.storage) this.storage.setItem(key, value); } catch (_) { this.fallback(); }
      this.memory.set(key, value);
    }
    writeConfig(expectedEpoch) {
      const current = this.config();
      if (this.blocked) throw Error('No se pueden leer los ajustes locales guardados. No se sobrescribieron.');
      if (expectedEpoch !== undefined && (current?.epoch ?? null) !== expectedEpoch)
        throw Error('Los elementos guardados cambiaron en otra pestaña. Revísalos antes de guardar.');
      return current || this.enableManual();
    }
    manualConfig() { return this.config(true); }
    affirmationConfig() { return this.manualConfig(); }
    enableAffirmations() { return this.enableManual(); }
    enableManual() {
      const current=this.affirmationConfig();
      if(this.blocked)throw Error('No se pueden leer los ajustes locales guardados. No se sobrescribieron; usa Preferencias para recuperarlos o restablecerlos deliberadamente.');
      if(!current)this.put(KEY,JSON.stringify({schema:1,epoch:globalThis.crypto.randomUUID(),manualOnly:true}));
      return this.affirmationConfig();
    }
    chooseAffirmationFavorite(id,on) {
      const current=this.readAffirmations();
      if(!affirmations.starterIds.has(id)&&!current.custom.some(item=>item.id===id))throw Error('Esta afirmación ya no está guardada.');
      const config=this.enableAffirmations();
      this.favoriteAffirmation(id,on,config.epoch);
    }
    async read() {
      const config = this.config(); if (!config) return [];
      const prefix = `${KEY}:record:${config.epoch}:`;
      let entries;
      try {
        entries = this.storage ? Array.from({length: this.storage.length}, (_, i) => this.storage.key(i)).filter(k => k?.startsWith(prefix)).map(k => [k, this.storage.getItem(k)]) : [...this.memory].filter(([k]) => k.startsWith(prefix));
        if (this.storage) { for (const key of this.memory.keys()) if (key.startsWith(`${KEY}:record:`)) this.memory.delete(key); this.memory.set(KEY, JSON.stringify(config)); for (const [k, v] of entries) this.memory.set(k, v); }
      } catch (_) { this.fallback(); entries = [...this.memory].filter(([k]) => k.startsWith(prefix)); }
      const records = [];
      for (const [key, value] of entries.slice(0, MAX_RECORDS)) {
        try { if (value.length > 64000) fail(); const record = await validateRecord(JSON.parse(value), this.subjects); if (!key.endsWith(`:${record.id}`)) fail(); records.push(record); }
        catch (_) { this.warning = 'Algunos registros guardados están dañados o no son compatibles y no se cargaron ni eliminaron. Exporta los registros legibles antes de restablecerlos.'; }
      }
      if (entries.length > MAX_RECORDS) this.warning = 'Hay demasiados registros guardados; solo se cargaron los primeros 500. Exporta antes de restablecerlos.';
      return records.sort((a, b) => b.markedAt.localeCompare(a.markedAt) || a.id.localeCompare(b.id));
    }
    async merge(records, expectedEpoch) {
      const before=this.config()?.epoch ?? null;
      for (const record of records) await validateRecord(record, this.subjects);
      const config=this.writeConfig(expectedEpoch===undefined?before:expectedEpoch);
      const existing = await this.read();
      const identities = new Set(existing.map(identity));
      const additions = records.filter(record => !identities.has(identity(record)));
      if (existing.length + additions.length > MAX_RECORDS) throw new Error('Se superaría el límite de 500 registros. Primero exporta y elimina algunos registros.');
      const prepared = [];
      for (const record of additions) {
        const hash = await digest(identity(record));
        const id = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
        prepared.push({...record, id});
      }
      // Re-check after asynchronous validation: another tab may have cleared the library.
      if (this.config()?.epoch !== config.epoch) throw new Error('Los elementos guardados cambiaron en otra pestaña. Revisa el estado actual antes de guardar.');
      for (const saved of prepared) {
        // Identity-derived keys deduplicate concurrent saves without overwriting other versions.
        this.put(`${KEY}:record:${config.epoch}:${saved.id}`, JSON.stringify(saved));
      }
      return additions.length;
    }
    remove(id) {
      const config = this.config(); if (!config) return;
      const key = `${KEY}:record:${config.epoch}:${id}`;
      try { this.storage?.removeItem(key); } catch (_) { this.fallback(); this.warning += ' The saved browser copy could not be removed.'; }
      this.memory.delete(key);
    }
    readFlags() {
      const config = this.config(); if (!config) return [];
      const prefix = `${KEY}:flag:${config.epoch}:`;
      let entries;
      try {
        entries = this.storage ? Array.from({length: this.storage.length}, (_, i) => this.storage.key(i)).filter(k => k?.startsWith(prefix)).map(k => [k, this.storage.getItem(k)]) : [...this.memory].filter(([k]) => k.startsWith(prefix));
        if (this.storage) { for (const key of this.memory.keys()) if (key.startsWith(`${KEY}:flag:`)) this.memory.delete(key); for (const [k,v] of entries) this.memory.set(k,v); }
      } catch (_) { this.fallback(); entries = [...this.memory].filter(([k]) => k.startsWith(prefix)); }
      const flags = [];
      for (const [key, raw] of entries.slice(0, 120)) {
        try { if (raw.length > 300) fail(); const flag = validateFlag(JSON.parse(raw), this.subjects); if (key !== prefix + flag.subject + ':' + flag.kind) fail(); flags.push(flag); }
        catch (_) { this.warning = 'Algunas marcas personales están dañadas o no son compatibles y no se cargaron ni eliminaron.'; }
      }
      return flags;
    }
    setFlag(subject, kind, on, expectedEpoch) {
      validateFlag({subject, kind}, this.subjects);
      const config = this.writeConfig(expectedEpoch);
      const key = `${KEY}:flag:${config.epoch}:${subject}:${kind}`;
      if (on) this.put(key, JSON.stringify({subject, kind}));
      else { try { this.storage?.removeItem(key); } catch (_) { this.fallback(); this.warning += ' The saved browser copy could not be removed.'; } this.memory.delete(key); }
    }
    async mergePersonal(value, expectedEpoch) {
      const before=this.config()?.epoch ?? null;
      if(expectedEpoch!==undefined&&before!==expectedEpoch)throw Error('Los elementos guardados cambiaron. Revisa de nuevo la copia de seguridad antes de importar.');
      const includesAffirmations=value.affirmations !== null && value.affirmations !== undefined;
      const includesRoutine=value.routine !== null && value.routine !== undefined;
      const envelope=includesRoutine ? {schema:routine.backupSchema(value.routine),records:value.records,flags:value.flags,affirmations:value.affirmations,routine:value.routine} : includesAffirmations ? {schema:3,records:value.records,flags:value.flags,affirmations:value.affirmations} : {schema:2,records:value.records,flags:value.flags};
      const validated = await parsePersonalBackup(JSON.stringify(envelope), this.subjects);
      const config=this.writeConfig(before);
      const assertEpoch=()=>{if(this.config()?.epoch!==config.epoch)throw new Error('Los elementos guardados cambiaron en otra pestaña. Revísalos antes de importar.');};
      assertEpoch();
      let initialRoutine=null, mergedRoutine=null;
      if(includesRoutine){
        initialRoutine=this.readRoutine();this.routineContext(config.epoch);
        mergedRoutine=await routine.merge(initialRoutine.rows,validated.routine,this.subjects,digest,canonical);
        assertEpoch();this.routineContext(config.epoch);
        if(canonical(this.readRoutine())!==canonical(initialRoutine))throw Error('La rutina de la mañana cambió. Revisa de nuevo la copia de seguridad.');
      }
      let initialAffirmations=null, mergedAffirmations=null;
      // Legacy scopes must not inspect, hash, block on or write affirmation data.
      if(includesAffirmations) {
        initialAffirmations=this.readAffirmations();this.affirmationContext(config.epoch);
        mergedAffirmations=await affirmations.merge(initialAffirmations,validated.affirmations,digest);
        assertEpoch();this.affirmationContext(config.epoch);
        if(canonical(this.readAffirmations())!==canonical(initialAffirmations))throw new Error('Las afirmaciones cambiaron en otra pestaña. Revisa de nuevo esta copia de seguridad.');
        this.affirmationContext(config.epoch);
      }
      const result={learned:0,flags:0,custom:0,favorites:0,routine:0,memoryOnly:!this.storage};
      this.lastImportResult=null;
      this.readFlags(); // Cache readable existing marks before a possible storage-quota fallback.
      try {
        assertEpoch();result.learned=await this.merge(validated.records,config.epoch);
        assertEpoch();
        const flags=new Set(this.readFlags().map(flag=>`${flag.subject}:${flag.kind}`));
        for(const flag of validated.flags) {
          if(flags.has(`${flag.subject}:${flag.kind}`))continue;
          assertEpoch();this.setFlag(flag.subject,flag.kind,true,config.epoch);result.flags++;
        }
        if(includesAffirmations) {
          assertEpoch();
          if(canonical(this.readAffirmations())!==canonical(initialAffirmations))throw new Error('Las afirmaciones cambiaron en otra pestaña. Revisa de nuevo esta copia de seguridad.');
          this.affirmationContext(config.epoch);
          this.saveAffirmationsMerge(mergedAffirmations,config.epoch,initialAffirmations,result);
        }
        if(includesRoutine){
          await this.saveRoutine(mergedRoutine,initialRoutine,config.epoch);
          result.routine=mergedRoutine.length-initialRoutine.rows.length;
        }
        result.memoryOnly=!this.storage;this.lastImportResult=result;return result.learned;
      } catch(error) {
        result.memoryOnly=!this.storage;this.lastImportResult=result;
        if(result.learned||result.flags||result.custom||result.favorites||result.routine) {
          const interruption=new Error(`Importación interrumpida tras añadir ${result.learned} versiones aprendidas, ${result.flags} marcas personales, ${result.custom} afirmaciones personalizadas, ${result.favorites} favoritos de Mi mañana y ${result.routine} comandos de la rutina. Estas adiciones ya se realizaron, pero la importación no está completa. ${result.memoryOnly?'Algunos cambios solo están en memoria; exporta antes de salir. ':''}No se eliminaron otros registros existentes. Revisa los datos actuales antes de volver a intentarlo. ${localizeError(error)}`);
          interruption.importResult={...result};throw interruption;
        }
        throw error;
      }
    }
    readRoutine() {
      this.routineBlocked=false;
      const config=this.manualConfig();if(!config)return {revision:null,rows:[]};
      const key=`${KEY}:routine:${config.epoch}`;let raw;
      try{raw=this.storage?this.storage.getItem(key):this.memory.get(key);if(this.storage){this.memory.set(KEY,JSON.stringify(config));if(raw)this.memory.set(key,raw);else this.memory.delete(key);}}
      catch(_){this.fallback();raw=this.memory.get(key);}
      if(!raw)return {revision:null,rows:[]};
      try{if(raw.length>LIMIT)throw Error();const value=JSON.parse(raw);object(value,['revision','rows']);uuid(value.revision);routine.validate(value.rows,this.subjects);return value;}
      catch(_){this.routineBlocked=true;this.warning='La rutina de la mañana guardada está dañada o no es compatible. No se ha sobrescrito. Exporta los demás datos legibles antes de restablecerla deliberadamente.';return {revision:null,rows:[]};}
    }
    routineContext(epoch){
      if(this.routineBlocked)throw Error('No se puede leer la rutina de la mañana guardada; no se ha sobrescrito.');
      if(!epoch||this.manualConfig()?.epoch!==epoch)throw Error('Los datos locales guardados cambiaron. Vuelve a abrir la rutina o revisa de nuevo la copia de seguridad.');
      return `${KEY}:routine:${epoch}`;
    }
    async saveRoutineIntent(rows,previous,expectedEpoch){
      await routine.verify(rows,this.subjects,validateRecord);
      if((this.manualConfig()?.epoch??null)!==expectedEpoch)throw Error('Los datos locales guardados cambiaron. Vuelve a abrir la rutina antes de guardar.');
      if(!expectedEpoch&&!rows.length)return false;
      const epoch=expectedEpoch||this.enableManual().epoch;
      await this.saveRoutine(rows,previous,epoch);return true;
    }
    async saveRoutine(rows,previous,epoch){
      await routine.verify(rows,this.subjects,validateRecord);
      const write=()=>{
      const current=this.readRoutine(),key=this.routineContext(epoch);
      if(canonical(current)!==canonical(previous))throw Error('La rutina de la mañana cambió en otra pestaña. Vuelve a abrirla antes de guardar.');
      // One atomic storage value: order and rows cannot be partially written.
      const value=JSON.stringify({revision:crypto.randomUUID(),rows});if(new TextEncoder().encode(value).length>LIMIT)throw Error('La rutina de la mañana supera los 2 MiB.');
      this.put(key,value);
      };
      if(globalThis.navigator?.locks)return navigator.locks.request('ocf-private-routine',write);
      return write();
    }
    readAffirmations() {
      this.affirmationsBlocked=false;
      const config = this.affirmationConfig(); if (!config) return affirmations.empty();
      const prefix = `${KEY}:affirmation:${config.epoch}:`;
      let entries;
      try {
        entries = this.storage ? Array.from({length: this.storage.length}, (_, i) => this.storage.key(i)).filter(k => k?.startsWith(prefix)).map(k => [k,this.storage.getItem(k)]) : [...this.memory].filter(([k]) => k.startsWith(prefix));
        if (this.storage) { this.memory.set(KEY, JSON.stringify(config)); for (const k of this.memory.keys()) if(k.startsWith(`${KEY}:affirmation:`)) this.memory.delete(k); for(const [k,v] of entries) this.memory.set(k,v); }
      } catch (_) { this.fallback(); entries = [...this.memory].filter(([k]) => k.startsWith(prefix)); }
      const result = affirmations.empty(), favorites = [];
      for(const [key,raw] of entries.slice(0,affirmations.MAX_STORED)) {
        try {
          if(raw.length > 4000) throw Error();
          const value=JSON.parse(raw), suffix=key.slice(prefix.length);
          if(suffix.startsWith('line:')) { affirmations.line(value); if(suffix !== 'line:'+value.id) throw Error(); result.custom.push(value); }
          else { if(value !== true || !suffix.startsWith('favorite:')) throw Error(); favorites.push(suffix.slice(9)); }
        } catch (_) { this.affirmationsBlocked=true; this.warning='Algunos datos guardados de afirmaciones están dañados o no son compatibles; no se eliminaron. Exporta los datos legibles antes de restablecerlos.'; }
      }
      const ids=new Set(result.custom.map(item=>item.id));
      result.favorites=favorites.filter(id=>affirmations.starterIds.has(id)||ids.has(id));
      if(result.custom.length>affirmations.MAX_CUSTOM || entries.length>affirmations.MAX_STORED) { this.affirmationsBlocked=true; this.warning='Hay demasiadas afirmaciones personalizadas; no se han eliminado los datos guardados adicionales.'; result.custom=result.custom.slice(0,affirmations.MAX_CUSTOM); result.favorites=result.favorites.filter(id=>affirmations.starterIds.has(id)||result.custom.some(item=>item.id===id)); }
      result.custom.sort((a,b)=>a.id.localeCompare(b.id));result.favorites.sort();
      return result;
    }
    affirmationContext(epoch) {
      const config=this.affirmationConfig();
      if(this.affirmationsBlocked) throw Error('No se pueden leer algunos datos de afirmaciones guardadas. Exporta los datos legibles y restablécelos deliberadamente antes de guardar; no se ha sobrescrito ningún dato ilegible.');
      if(!config || config.epoch!==epoch) throw Error('Los datos locales guardados cambiaron en otra pestaña. Revísalos antes de guardar.');
      return `${KEY}:affirmation:${epoch}:`;
    }
    removeKey(key) {
      try { this.storage?.removeItem(key); } catch (_) { this.fallback(); this.warning += ' The saved browser copy could not be removed.'; }
      this.memory.delete(key);
    }
    saveCustom(line, original, epoch) {
      affirmations.line(line);
      const current=this.readAffirmations(); const prefix=this.affirmationContext(epoch);
      const found=current.custom.find(item=>item.id===line.id);
      if(original ? !found || !affirmations.same(found, original) : found) throw Error('Esta afirmación cambió en otra pestaña. Cancela y vuelve a abrirla antes de editar.');
      if(!found && current.custom.length>=affirmations.MAX_CUSTOM) throw Error(`Se alcanzó el límite de ${affirmations.MAX_CUSTOM} afirmaciones personalizadas. Haz una copia de seguridad y elimina una afirmación primero.`);
      this.put(prefix+'line:'+line.id, JSON.stringify(line));
    }
    favoriteAffirmation(id, on, epoch) {
      const current=this.readAffirmations(); const prefix=this.affirmationContext(epoch);
      if(!affirmations.starterIds.has(id)&&!current.custom.some(item=>item.id===id)) throw Error('Esta afirmación ya no está guardada.');
      const key=prefix+'favorite:'+id;
      if(on)this.put(key,'true'); else this.removeKey(key);
    }
    removeCustom(original, epoch) {
      const current=this.readAffirmations(); const prefix=this.affirmationContext(epoch);
      if(!current.custom.some(item=>item.id===original.id&&affirmations.same(item,original))) throw Error('Esta afirmación cambió en otra pestaña. Revísala antes de eliminarla.');
      this.removeKey(prefix+'favorite:'+original.id); this.removeKey(prefix+'line:'+original.id);
    }
    saveAffirmationsMerge(value, epoch, previous, result) {
      affirmations.validate(value); const prefix=this.affirmationContext(epoch);
      // Write additions only: an older backup never rewrites existing affirmation keys.
      const known=new Set(previous.custom.map(item=>item.id));
      value.custom.filter(item=>!known.has(item.id)).forEach(item=>{this.affirmationContext(epoch);this.put(prefix+'line:'+item.id,JSON.stringify(item));result.custom++;});
      value.favorites.filter(id=>!previous.favorites.includes(id)).forEach(id=>{this.affirmationContext(epoch);this.put(prefix+'favorite:'+id,'true');result.favorites++;});
    }
    reset() {
      // Disable first; an interrupted cleanup cannot reactivate old epochs.
      try {
        if (this.storage) {
          this.storage.removeItem(KEY);
          const keys = Array.from({length: this.storage.length}, (_, i) => this.storage.key(i));
          keys.filter(k => (k?.startsWith(`${KEY}:record:`) || k?.startsWith(`${KEY}:flag:`) || k?.startsWith(`${KEY}:affirmation:`) || k?.startsWith(`${KEY}:routine:`))).forEach(k => this.storage.removeItem(k));
        }
        this.memory.clear(); this.blocked = false;
        // A deliberate clear invalidates pending saves in other tabs even if
        // there was no data. No epoch is written by a passive read or visit.
        this.put(KEY, JSON.stringify({schema:1,epoch:globalThis.crypto.randomUUID(),manualOnly:true}));
        this.warning = this.storage ? '' : 'Se borraron los registros en memoria. El almacenamiento no está disponible; no se pudieron comprobar ni borrar las posibles copias del navegador.';
      } catch (_) { this.fallback(); this.memory.clear(); this.blocked = false; this.warning += ' Browser copies could not be fully cleared. Use browser site-data settings to remove them.'; }
    }
  }
  // A playhead near the end is not a completed listen. Allow only tiny decoder gaps.
  function listenedToEnd(played, duration) {
    if (!Number.isFinite(duration) || duration <= 0 || !played?.length) return false;
    const allowance = Math.min(0.5, duration / 100);
    let since = 0, gaps = 0;
    for (let i = 0; i < played.length; i++) {
      const start = played.start(i), end = played.end(i);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < since || end < start) return false;
      gaps += start - since;
      if (gaps > allowance) return false;
      since = end;
    }
    return since <= duration + allowance && gaps + Math.max(0, duration - since) <= allowance;
  }
  function mergePlayed(prior, played, duration) {
    if (!Number.isFinite(duration) || duration <= 0) return [];
    const ranges = [...prior];
    for (let i = 0; i < (played?.length || 0); i++) ranges.push([played.start(i), played.end(i)]);
    const valid = ranges.filter(r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite)
      && r[0] >= 0 && r[0] < r[1] && r[1] <= duration + 0.25);
    const merged = [];
    for (const [start, end] of valid.sort((a, b) => a[0] - b[0])) {
      const tail = merged.at(-1);
      if (tail && start <= tail[1]) tail[1] = Math.max(tail[1], end);
      else merged.push([start, end]);
    }
    return merged;
  }
  function asTimeRanges(ranges) {
    return {length:ranges.length, start:i=>ranges[i][0], end:i=>ranges[i][1]};
  }
  function recordingByKey(subjects, key) {
    if (!Array.isArray(key) || key.length !== 5 || key.some(v => typeof v !== 'string' || !v)) return null;
    const [subject, tag, edition, locale, voice] = key;
    if (!Object.hasOwn(subjects, subject)) return null;
    const current = subjects[subject];
    const matches = current.recordings.filter(r => r.tag === tag && r.edition === edition && r.locale === locale && r.voice === voice);
    return matches.length === 1 ? {subject, guide:current.guide, recording:matches[0]} : null;
  }
  const API = {validateFlag, parsePersonalBackup, canonical, digest, validateRecord, parseBackup, status, Store, identity, KEY, LIMIT, listenedToEnd, mergePlayed, asTimeRanges, recordingByKey};
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  const panel = document.querySelector('[data-learned-src]'); if (!panel) return;
  const completed = new Map();
  let saveCompleted;
  // A browser tab can resume a timeline, but neither a playhead nor a saved
  // seek is evidence of listening. Keep only bounded native played intervals.
  const progressKey = 'ocf-listening-progress:v1';
  const touched = new WeakMap(), lastWrite = new WeakMap();
  const hasProgress = audio => audio instanceof HTMLAudioElement && audio.dataset.learnedRecording;
  function sourceFor(audio) {
    if (audio.src) return audio.src;
    const sources = [...audio.querySelectorAll(':scope > source[src]')];
    return sources.find(source=>source.src===audio.currentSrc)?.src || sources[0]?.src || '';
  }
  const timeline = audio => {
    const source = sourceFor(audio);
    return source ? JSON.stringify([audio.dataset.learnedRecording,source]) : '';
  };
  const readProgress = () => {
    try {
      const rows = JSON.parse(sessionStorage.getItem(progressKey) || '[]');
      return Array.isArray(rows) ? rows.filter(row=>row && typeof row.key === 'string' &&
        typeof row.at === 'number' && Date.now()-row.at <= 12*60*60*1000 &&
        Array.isArray(row.ranges) && row.ranges.length <= 64).slice(0,8) : [];
    } catch (_) { return []; }
  };
  const writeProgress = entries => {
    try {
      if(entries.length) sessionStorage.setItem(progressKey,JSON.stringify(entries.slice(0,8)));
      else sessionStorage.removeItem(progressKey);
    } catch (_) { /* Session storage is optional. Live completion still works. */ }
  };
  const priorFor = (entries,key,duration) => entries.find(row=>row.key===key && Math.abs(row.duration-duration)<0.01);
  function capture(audio, finishing = false) {
    if(!hasProgress(audio) || (!finishing && audio.ended) ||
      audio.currentSrc !== sourceFor(audio) || !Number.isFinite(audio.duration) || audio.duration <= 0) return [];
    const key = timeline(audio);
    const entries = readProgress();
    const previous = priorFor(entries,key,audio.duration);
    const ranges = mergePlayed(previous?.ranges || [],audio.played,audio.duration);
    if (!ranges.length || !audio.played.length) return ranges;
    if (finishing && listenedToEnd(asTimeRanges(ranges),audio.duration)) {
      writeProgress(entries.filter(row=>row.key!==key));
    } else if (ranges.length<=64) {
      const current = audio.currentTime;
      const actual = Number.isFinite(current) && ranges.some(([from,to])=>current>=from && current<=to+.05);
      const position = actual ? current : previous?.position;
      writeProgress([{key,duration:audio.duration,ranges,position,at:Date.now()},...entries.filter(row=>row.key!==key)]);
    }
    return ranges;
  }
  document.addEventListener('seeking',event=>{
    if(event.isTrusted && hasProgress(event.target)) touched.set(event.target,timeline(event.target));
  },true);
  document.addEventListener('play',event=>{
    const audio=event.target;
    if(!event.isTrusted || !hasProgress(audio)) return;
    const key=timeline(audio);
    if(!key || touched.get(audio)===key) return;
    touched.set(audio,key);
    const restore=()=>{
      if(timeline(audio)!==key || audio.currentSrc!==sourceFor(audio) || audio.currentTime>0.25 ||
        audio.seeking || Number(audio.dataset.ocfResumePosition)>0 ||
        audio.dataset.ocfResumePositionExplicit==='true' || audio.dataset.ocfResumeEnded==='true') return;
      const saved=priorFor(readProgress(),key,audio.duration);
      if(Number.isFinite(saved?.position) && saved.position>0.25 && saved.position<audio.duration-.25)
        audio.currentTime=saved.position;
    };
    if(audio.readyState>0) restore();
    else audio.addEventListener('loadedmetadata',restore,{once:true});
  },true);
  for(const type of ['timeupdate','pause','seeked']) document.addEventListener(type,event=>{
    const audio=event.target;
    if(!event.isTrusted || !hasProgress(audio)) return;
    if(type==='timeupdate' && Date.now()-(lastWrite.get(audio)||0)<5000) return;
    lastWrite.set(audio,Date.now());
    capture(audio);
  },true);
  window.addEventListener('pagehide',()=>{
    document.querySelectorAll('audio[data-learned-recording]').forEach(audio=>capture(audio));
  });
  document.addEventListener('ended', event => {
    const audio = event.target;
    if (!event.isTrusted || !hasProgress(audio) || !audio.ended ||
        !listenedToEnd(asTimeRanges(capture(audio,true)),audio.duration)) return;
    try {
      const key = JSON.parse(audio.dataset.learnedRecording);
      if (Array.isArray(key) && key.length === 5) {
        completed.set(audio.dataset.learnedRecording, key);
        saveCompleted?.();
      }
    } catch (_) { /* Only use a well-formed published recording identity. */ }
  }, true);
  let records = [], flags = [], filterValue = 'all', sortValue = 'default', decorate = () => {};
  const has = (id, kind) => kind === 'learned'
    ? records.some(r => r.subject === id || (id === 'preparation:ocf' && r.subject === 'preparation:human-plus'))
    : flags.some(f => f.subject === id && f.kind === kind);
  const normalized = id => id === 'preparation-learning' ? 'preparation:ocf' : id;
  const originalOrder = new WeakMap(); let ordinal = 0;
  const order = (elements, idFor, priority = () => 0) => {
    const groups = new Map();
    elements.forEach(element => { if (!originalOrder.has(element)) originalOrder.set(element, ordinal++); const parent = element.parentElement; if (!groups.has(parent)) groups.set(parent, []); groups.get(parent).push(element); });
    for (const [parent, items] of groups) {
      const prepLast = item => Number(sortValue === 'default' && has('preparation:ocf', 'learned') &&
          normalized(idFor(item)) === 'preparation:ocf');
      const ordered = [...items].sort((a,b) => priority(a) - priority(b) || (sortValue === 'default' ? 0 : Number(has(normalized(idFor(b)), sortValue)) - Number(has(normalized(idFor(a)), sortValue))) || prepLast(a) - prepLast(b) || originalOrder.get(a) - originalOrder.get(b));
      if (ordered.some((item,i) => [...parent.children].filter(child => items.includes(child))[i] !== item)) {
        if (!parent.moveBefore && items.some(item => item.contains(document.activeElement) || [...item.querySelectorAll('audio')].some(audio => !audio.paused && !audio.ended))) continue;
        ordered.forEach(item => parent.moveBefore ? parent.moveBefore(item, null) : parent.append(item));
      }
    }
  };
  window.ocfLearned = {
    matches: id => filterValue === 'all' || (filterValue === 'unlearned' ? !has(normalized(id), 'learned') : has(normalized(id), filterValue)),
    order, decorate: () => decorate(),
  };
  const changed = () => document.dispatchEvent(new CustomEvent('ocf-learned-filter-change'));
  const node = (tag, text, parent) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; parent?.append(n); return n; };
  const button = (text, parent, action) => { const b = node('button', text, parent); b.type = 'button'; b.addEventListener('click', action); return b; };
  const sourceLink = (parent, label, commit) => { const a = node('a', label, parent); a.href = `https://github.com/ocfproject-org/open-consciousness-functions/tree/${commit}`; };
  const audioLabel = r => r ? `${r.tag}${r.tag === `audio-${r.edition}` || r.tag.startsWith(`audio-${r.edition}-`) ? '' : ` (edición de la grabación ${r.edition})`}, ${r.locale}, voz ${r.voice}` : 'Solo la guía, sin afirmar que se escuchó una grabación';
  async function start() {
    const initialHash = location.hash; let interacted = false;
    const interaction = () => { interacted = true; };
    const interactionEvents = ['pointerdown','keydown','wheel','touchstart'];
    interactionEvents.forEach(event => document.addEventListener(event, interaction, {passive: true, once: true}));
    const response = await fetch(panel.dataset.learnedSrc, {credentials: 'omit'});
    if (!response.ok) throw new Error('No se pudo cargar la información pública de aprendizaje.');
    const data = await response.json();
    const preferences = document.getElementById('preferences');
    if (!preferences?.showModal) throw new Error('Este navegador debe admitir cuadros de diálogo nativos para mostrar los elementos guardados.');
    let storage; try { storage = localStorage; } catch (_) { storage = null; }
    const store = new Store(storage, data.subjects); if (!storage) store.fallback();
    const pageSubject = panel.dataset.learnedSubject;
    const view = panel.dataset.learnedView;
    if (view !== 'settings') panel.hidden = false;
    const notice = node('p', '', panel); notice.className = 'personal-notice'; notice.setAttribute('role','status'); notice.tabIndex = -1;
    const settings = node('section', undefined, preferences); settings.className = 'personal-settings';
    node('h2', 'Elementos guardados', settings);
    node('p', 'Los favoritos, los pendientes y las funciones aprendidas se guardan en este navegador. Si terminas una grabación en el reproductor del sitio, se marca esa edición como aprendida. Para reanudar la escucha al recargar, la pestaña conserva temporalmente los tramos reproducidos. Usa Copia de seguridad del sitio en Preferencias para transferir tus elementos a otro navegador.', settings);
    const settingsNotice = node('p', '', settings); settingsNotice.setAttribute('role','status');
    const counts = node('p', '', settings);
    const recordsDisclosure = node('details', undefined, settings); node('summary', 'Revisar versiones aprendidas guardadas', recordsDisclosure);
    const settingsRecords = node('div', undefined, recordsDisclosure);
    const modal = node('dialog', undefined, document.body); modal.className = 'personal-dialog'; modal.id = 'mark-learned-dialog'; modal.setAttribute('aria-labelledby','mark-learned-heading');
    const heading = node('h2', 'Marcar como aprendida', modal); heading.id = 'mark-learned-heading';
    const modalNotice = node('p','',modal); modalNotice.setAttribute('role','status');
    const target = node('div','',modal); target.className = 'personal-target';
    const choiceLabel = node('label','Práctica que quieres marcar ',modal);
    const selection = node('select',undefined,choiceLabel); selection.id = 'learned-version'; selection.setAttribute('aria-label','Práctica que quieres marcar');
    const external = node('details',undefined,modal); node('summary','Detalles opcionales de la preparación externa',external);
    const editionLabel = node('label','Edición externa (si se conoce) ',external);
    const externalEdition = node('input',undefined,editionLabel); externalEdition.maxLength = 120;
    const dateLabel = node('label','Fecha de aprendizaje externo (si se conoce) ',external);
    const externalDate = node('input',undefined,dateLabel); externalDate.type='date';
    node('p','Es un registro personal. La guía y la grabación tienen fuentes distintas y no se comprueban sus cambios de contenido. Tu edición general de audio no cambia.',modal);
    const actions = node('div',undefined,modal); actions.className='personal-dialog-actions';
    let activeSubject = '', opener = null, pendingEpoch = null, explicitChoice = false, previewChoice = false;
    const close = () => { if (modal.open) modal.close(); if (opener?.isConnected && !opener.closest('[hidden]')) opener.focus(); };
    button('Cancelar',actions,close);
    const save = button('Guardar versión aprendida',actions,()=>act(async()=>{
      if ((store.config()?.epoch ?? null) !== pendingEpoch) throw Error('Los elementos guardados cambiaron. Revisa esta elección antes de guardar.');
      if (selection.value === '') throw Error('Elige la práctica que quieres marcar antes de guardar.');
      const current = data.subjects[activeSubject]; const isExternal = selection.value === 'external';
      const record = {id:crypto.randomUUID(),subject:isExternal?'preparation:human-plus':activeSubject,markedAt:new Date().toISOString(),guide:isExternal?null:current.guide,recording:isExternal||selection.value==='guide'?null:current.recordings[Number(selection.value)],external:isExternal?{edition:externalEdition.value.trim()||null,date:externalDate.value||null}:null};
      const added=await store.merge([record],pendingEpoch); close(); return added?'Versión aprendida guardada. Se conservan las versiones anteriores.':'Esa versión aprendida ya está guardada.';
    }));
    const versions = node('details',undefined,modal); node('summary','Versiones guardadas y cambios',versions);
    const saved = node('div',undefined,versions);
    modal.addEventListener('cancel',event=>{event.preventDefault();close();});
    window.addEventListener('popstate',close);
    window.addEventListener('pagehide',()=>{if(modal.open)modal.close();});
    function updateTarget() {
      const current=data.subjects[activeSubject]; if(!current)return;
      external.hidden=selection.value!=='external';
      save.disabled=store.blocked||selection.value==='';
      if(selection.value===''){
        target.replaceChildren();
        node('span','Elige una grabación publicada o la preparación oficial de Human Plus.',target);
        return;
      }
      const recording=selection.value==='guide'||selection.value==='external'?null:current.recordings[Number(selection.value)];
      target.replaceChildren();
      if(selection.value==='external') node('span','Preparación oficial de Human Plus; edición y fecha externas desconocidas si no se indican. No afirma que se haya escuchado una grabación de OCF.',target);
      else {
        node('span',audioLabel(recording)+'. ',target);
        if(current.guide) sourceLink(target,`Guía del sitio web ${current.guide.commit.slice(0,7)} (${current.guide.locale})`,current.guide.commit);
        if(recording?.source_commit) {node('span',' · ',target);sourceLink(target,`Fuente de la grabación ${recording.source_commit.slice(0,7)}`,recording.source_commit);}
        if(recording?.render_source?.snapshot_sha256) {const identity=node('details',undefined,target);node('summary','Identidad de la grabación',identity);node('small',`Captura fija de la grabación ${recording.render_source.snapshot_sha256}`,identity);}
      }
    }
    selection.addEventListener('change',()=>{explicitChoice=true;updateTarget();});
    function defaultChoice(edition) {
      const current=data.subjects[activeSubject];
      if(previewChoice){selection.value=activeSubject.startsWith('OCF-')?'guide':'';return;}
      const preferred=edition||window.ocfEditions?.current();
      const index=current.recordings.findIndex(r=>r.edition===preferred);
      selection.value=index>=0?String(index):current.recordings.length?'0':'guide';
    }
    const savePrompt=()=>previewChoice?'Las grabaciones de vista previa no aparecen aquí.':'No se aplicarán cambios hasta que guardes.';
    function openLearned(id, trigger, edition='', externalChoice=false) {
      if(!Object.hasOwn(data.subjects,id))return;
      activeSubject=id;opener=trigger;explicitChoice=Boolean(edition)||externalChoice;pendingEpoch=store.config()?.epoch||null;
      selection.replaceChildren(); const current=data.subjects[id];
      previewChoice=!edition&&!externalChoice&&Boolean(document.querySelector('[data-local-release-review][data-review-track]'));
      if(previewChoice&&!id.startsWith('OCF-')){
        const placeholder=node('option','Elige la práctica que quieres marcar',selection);
        placeholder.value='';placeholder.disabled=true;
      }
      current.recordings.forEach((r,i)=>{node('option',(previewChoice?'Grabación publicada: ':'')+audioLabel(r),selection).value=String(i);});
      if(id.startsWith('OCF-'))node('option','Solo la guía web, sin marcar una grabación',selection).value='guide';
      if(id==='preparation:ocf')node('option','Ya aprendí la preparación oficial de Human Plus',selection).value='external';
      defaultChoice(edition);if(externalChoice)selection.value='external';externalEdition.value='';externalDate.value='';external.open=false;versions.open=false;
      heading.textContent=`Marcar como aprendida: ${current.title}`;updateTarget();renderRecords(saved,records.filter(r=>r.subject===id||(id==='preparation:ocf'&&r.subject==='preparation:human-plus')));
      modalNotice.textContent=savePrompt();
      if(!modal.open)modal.showModal();selection.focus();
    }
    document.querySelectorAll('[data-preparation-mark]').forEach(trigger=>{
      const prep = data.subjects['preparation:ocf'];
      if (!prep || (trigger.dataset.preparationMark === 'ocf' && !prep.recordings.length)) return;
      trigger.addEventListener('click',()=>openLearned('preparation:ocf',trigger,'',trigger.dataset.preparationMark==='external'));
      trigger.hidden=false;
    });
    document.addEventListener('ocf-edition-change',()=>{if(modal.open&&!explicitChoice){defaultChoice();updateTarget();}});
    function openSettings(trigger) {
      opener=trigger;
      // Delegate to the shared controller so Escape/Back and focus restoration stay consistent.
      window.ocfPreferences?.open(trigger); settingsNotice.focus();
    }
    const icons={favorite:'♡',learned:'✓',todo:'☐'};
    const labels={favorite:'Favorito',learned:'Aprendida',todo:'Pendiente'};
    function addButtons(parent,id,edition='') {
      if(parent.querySelector(':scope > .personal-actions')||!Object.hasOwn(data.subjects,id))return;
      const bar=node('div',undefined,parent);bar.className='personal-actions';bar.setAttribute('role','group');bar.setAttribute('aria-label',`Elementos guardados: ${data.subjects[id].title}`);
      for(const kind of ['favorite','learned','todo']) {
        const control=button('',bar,()=>{
          if(kind==='learned'){openLearned(id,control,edition);return;}
          act(async()=>{store.readFlags();const on=!store.readFlags().some(f=>f.subject===id&&f.kind===kind);store.setFlag(id,kind,on);return `${labels[kind]}: ${on?'añadida':'eliminada'} para ${data.subjects[id].title}.`;});
        });
        control.dataset.personalSubject=id;control.dataset.personalKind=kind;
        control.setAttribute('aria-label',`${labels[kind]}: ${data.subjects[id].title}`);control.dataset.help=labels[kind];control.title=kind==='learned'?'Elige una versión aprendida o revisa y elimina versiones guardadas':`${labels[kind]} — guardado en este navegador`;
        node('span',icons[kind],control).setAttribute('aria-hidden','true');node('span',labels[kind],control).className='personal-action-label';
        if(kind==='learned'){control.setAttribute('aria-haspopup','dialog');control.setAttribute('aria-controls',modal.id);}
      }
    }
    decorate=()=>{
      if(pageSubject)addButtons(panel,pageSubject);
      document.querySelectorAll('.session-card[data-function-id]').forEach(card=>addButtons(card,normalized(card.dataset.functionId),card.dataset.edition||''));
      document.querySelectorAll('[data-reference-row]').forEach(row=>addButtons(row.querySelector('th'),row.dataset.learnedId));
      document.querySelectorAll('[data-function-card]').forEach(card=>addButtons(card,card.dataset.learnedId));
      document.querySelectorAll('[data-personal-kind]').forEach(control=>{
        const on=has(control.dataset.personalSubject,control.dataset.personalKind);
        control.setAttribute('aria-pressed',String(on));control.dataset.selected=String(on);
        control.querySelector('[aria-hidden]').textContent=control.dataset.personalKind==='favorite'?(on?'♥':'♡'):control.dataset.personalKind==='todo'?(on?'☑':'☐'):(on?'✓':'○');
      });
    };
    if(['browse','reference'].includes(view)) {
      const filters=node('div',undefined,panel);filters.className='personal-filters';
      const label=node('label','Mi biblioteca ',filters);const filter=node('select',undefined,label);filter.setAttribute('aria-label','Mi biblioteca');
      [['all','Todos los elementos'],['favorite','Favoritos'],['learned','Aprendidas'],['todo','Pendientes'],['unlearned','No aprendidas']].forEach(([v,text])=>{node('option',text,filter).value=v;});
      filter.addEventListener('change',()=>{filterValue=filter.value;changed();});
      const sortLabel=node('label','Ordenar por estado personal ',filters);const sort=node('select',undefined,sortLabel);sort.setAttribute('aria-label','Ordenar por estado personal');
      [['default','Orden original'],['favorite','Favoritos primero'],['learned','Aprendidas primero'],['todo','Pendientes primero']].forEach(([v,text])=>{node('option',text,sort).value=v;});
      sort.addEventListener('change',()=>{sortValue=sort.value;changed();});
    }
    const backup = {
      epoch: () => store.config()?.epoch ?? null,
      async snapshot() {
        const epoch=backup.epoch();
        const rows=store.readRoutine().rows;
        const value={schema:routine.backupSchema(rows),records:await store.read(),flags:store.readFlags(),affirmations:store.readAffirmations(),routine:rows};
        const payload=JSON.stringify(value);
        if(new TextEncoder().encode(payload).length>LIMIT)throw Error('Los elementos guardados superan el límite de importación de 2 MiB. No se descargó ni cambió nada. Desmarca Elementos guardados para exportar solo tus otros ajustes.');
        await parsePersonalBackup(payload,data.subjects);
        if(epoch!==backup.epoch())throw Error('Los datos locales guardados cambiaron mientras se preparaba la copia de seguridad. No se descargó nada; vuelve a exportar.');
        return value;
      },
      async review(text, epoch) {
        const candidate=await parsePersonalBackup(text,data.subjects);
        if(candidate.affirmations!==null) {
          const local=store.readAffirmations();if(epoch!==null)store.affirmationContext(epoch);
          await affirmations.merge(local,candidate.affirmations,digest);
        }
        if(candidate.routine!==null) {
          const local=store.readRoutine();if(epoch!==null)store.routineContext(epoch);
          await routine.merge(local.rows,candidate.routine,data.subjects,digest,canonical);
        }
        if(epoch!==backup.epoch())throw Error('Los elementos guardados cambiaron. Revisa de nuevo la copia de seguridad antes de importar.');
        return candidate;
      },
      renderReview(candidate,preview) {
        const incomingAffirmations=candidate.affirmations || affirmations.empty();
        const known=new Set(records.map(identity));const additions=candidate.records.filter(r=>!known.has(identity(r)));
        node('p',`${additions.length} versiones aprendidas nuevas; ${candidate.records.length-additions.length} ya guardadas; ${candidate.flags.length} marcas de Favoritos/Pendientes para combinar. Se conservan los estados y las versiones existentes. Los registros importados son declaraciones personales no verificadas.`,preview);
        node('p',`${incomingAffirmations.custom.length} afirmaciones personalizadas y ${incomingAffirmations.favorites.length} favoritos de Mi mañana para combinar. Las afirmaciones en conflicto se conservan como copias separadas; no se sustituye ninguna afirmación existente. Las copias antiguas no cambian las afirmaciones.`,preview);
        const lines=node('details',undefined,preview);node('summary','Revisar el texto de las afirmaciones personales',lines);
        let shown=0;const previewList=node('div',undefined,lines);
        const more=button('Mostrar más afirmaciones de la vista previa',lines,()=>{const before=shown;showPreview();const next=previewList.children[before];if(next){next.tabIndex=-1;next.focus({preventScroll:true});}});
        function showPreview(){const end=Math.min(shown+50,incomingAffirmations.custom.length);for(;shown<end;shown++)node('p',incomingAffirmations.custom[shown].text,previewList);more.hidden=shown>=incomingAffirmations.custom.length;}
        showPreview();
        node('p',`${candidate.routine?.length||0} comandos de la rutina para combinar. Se mantiene el orden actual; los nuevos comandos se añaden en el orden de la copia de seguridad. Las copias antiguas no cambian la rutina. El texto importado de las guías no se verifica de forma independiente.`,preview);
        const cues=node('details',undefined,preview);node('summary','Revisar el texto de la rutina personal',cues);(candidate.routine||[]).forEach(row=>node('p',routine.eligible(row,data.subjects)?routine.cue(row):'Comando no disponible (se conserva sin mostrar su frase de activación)',cues));
      },
      async merge(candidate,epoch) {
        try {
          const count=await store.mergePersonal(candidate,epoch);
          const result=store.lastImportResult;
          return `Se importaron ${count} versiones aprendidas y se combinaron las marcas personales. Se añadieron ${result.custom} afirmaciones personalizadas, ${result.favorites} favoritos de Mi mañana y ${result.routine} comandos de la rutina.${result.memoryOnly?' Los cambios solo están en memoria; exporta antes de salir.':''}`;
        } finally {
          await refresh();
        }
      },
    };
    const manage=node('details',undefined,settings);node('summary','Restablecer elementos guardados',manage);
    button('Borrar elementos guardados',manage,()=>act(async()=>{
      if(!window.confirm('¿Eliminar de este navegador todas las versiones aprendidas, favoritos, pendientes, afirmaciones personalizadas, favoritos de Mi mañana y comandos de la rutina? Exporta antes una copia de seguridad si quieres conservarlos.'))return;
      store.reset();writeProgress([]);document.dispatchEvent(new Event('ocf-private-library-reset'));if(modal.open)close();return 'Se borraron los elementos guardados.';
    }));
    function renderRecords(saved,shown) {
      saved.replaceChildren();if(!shown.length)node('p','No hay versiones aprendidas guardadas aquí.',saved);
      for (const record of shown) {
        const detail = node('details', undefined, saved);
        node('summary', `${data.subjects[record.subject].title} — ${record.external ? 'Preparación oficial de Human Plus; edición ' + (record.external.edition || 'desconocida') : audioLabel(record.recording)}`, detail);
        node('p', 'Las versiones guardadas y los registros importados son declaraciones personales, no pruebas independientes de aprendizaje ni un historial oficial de lo enseñado.', detail);
        node('p', `Guardado el ${record.markedAt.slice(0, 10)}. ${record.external ? 'Fecha de aprendizaje externo: ' + (record.external.date || 'desconocida') + '.' : ''}`, detail);
        if (record.guide) {
          sourceLink(detail, `Guía guardada del sitio web ${record.guide.commit.slice(0, 7)}`, record.guide.commit);
          node('p', `Identificador de la guía pública guardada: ${record.guide.fingerprint}`, detail);
        }
        if (record.recording) {
          const r = record.recording;
          if (r.source_commit) sourceLink(detail, `Fuente de la grabación ${r.source_commit.slice(0, 7)}`, r.source_commit);
          node('p', `SHA-256 del máster de la grabación: ${r.master_sha256 || 'sin registrar'}. Captura fija de renderizado: ${r.render_source?.snapshot_sha256 || 'sin registrar'}.`, detail);
          if (!data.subjects[record.subject].recordings.some(v => canonical(v) === canonical(r))) node('p', 'Esta identidad de grabación guardada no está presente en el catálogo publicado actual. No se ha sustituido; no se han verificado los cambios en lo enseñado.', detail);
        }
        const state = status(record, data.subjects[record.subject]);
        if (state.newerEdition) {
          node('p', 'Hay una nueva edición de audio disponible; no se han verificado los cambios en lo enseñado. Se conserva tu versión aprendida.', detail);
          const versions = new Set();
          for (const current of data.subjects[record.subject].recordings) {
            if (current.locale !== record.recording.locale || current.voice !== record.recording.voice || !newer(current.edition, record.recording.edition) || versions.has(current.tag)) continue;
            versions.add(current.tag);
            const link = node('a', `Notas de publicación de ${current.tag}`, detail);
            // Only trusted build-generated current catalog tags supply these links.
            link.href = `https://github.com/ocfproject-org/open-consciousness-functions-audio/releases/tag/${encodeURIComponent(current.tag)}`;
          }
        }
        if (state.guideChanged) {
          const diff = node('details', undefined, detail); node('summary', 'Ver diferencias en los campos guardados de la guía pública', diff);
          node('p', 'Los campos guardados y los actuales de la guía del sitio web son distintos. Estas capturas están incompletas y no demuestran cambios sustanciales en lo enseñado ni diferencias en la grabación. Las capturas importadas no se verifican de forma independiente.', diff);
          const current = data.subjects[record.subject].guide;
          sourceLink(diff, 'Fuente de la guía actual', current.commit);
          const before = record.guide.snapshot.fields, after = current.snapshot.fields;
          for (const key of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
            if (before[key] === after[key]) continue;
            node('h3', key, diff); node('p', `Guardado: ${before[key] || '(ausente)'}`, diff); node('p', `Actual: ${after[key] || '(ausente)'}`, diff);
          }
        }
        button('Eliminar esta versión aprendida', detail, () => act(async () => {
          if (window.confirm('¿Eliminar esta versión aprendida guardada? Se conservarán las demás versiones.')) { store.remove(record.id); return 'Versión aprendida eliminada.'; }
        }));
      }
    }    let generation=0;
    async function refresh(message='') {
      const turn=++generation;const loaded=await store.read();if(turn!==generation)return;
      records=loaded;flags=store.readFlags();save.disabled=store.blocked||selection.value==='';
      document.documentElement.toggleAttribute('data-ocf-preparation-learned', has('preparation:ocf', 'learned'));
      const text=[message,store.warning].filter(Boolean).join(' ');
      notice.textContent=text;notice.hidden=!text;
      settingsNotice.textContent=text;
      if(modal.open)modalNotice.textContent=text||savePrompt();
      counts.textContent=`${new Set(records.filter(r=>r.subject.startsWith('OCF-')).map(r=>r.subject)).size} funciones aprendidas · ${flags.filter(f=>f.kind==='favorite').length} favoritos · ${flags.filter(f=>f.kind==='todo').length} pendientes · ${store.readAffirmations().custom.length} afirmaciones propias · ${store.readAffirmations().favorites.length} favoritos de Mi mañana`;
      const focused=document.activeElement;
      renderRecords(settingsRecords,records);
      renderRecords(saved,records.filter(r=>r.subject===activeSubject||(activeSubject==='preparation:ocf'&&r.subject==='preparation:human-plus')));
      decorate();changed();
      document.dispatchEvent(new Event('ocf-private-library-change'));
      if(focused&&!focused.isConnected)(modal.open?modalNotice:settingsNotice).focus({preventScroll:true});
    }
    let savingCompletion = false;
    saveCompleted = async () => {
      if (savingCompletion) return;
      savingCompletion = true;
      try {
        while (completed.size) {
          const keys = [...completed.values()];
          completed.clear();
          const entries = keys.map(key => recordingByKey(data.subjects, key)).filter(Boolean);
          if (!entries.length) continue;
          const before = store.config()?.epoch ?? null;
          const exactRecording = ({subject, recording}) => canonical({subject, recording});
          const saved = new Set((await store.read()).map(exactRecording));
          const when = new Date().toISOString();
          const newEntries = entries.filter(entry => !saved.has(exactRecording(entry))).map(entry => ({
            ...entry, id: crypto.randomUUID(), markedAt: when, external: null,
          }));
          if (!newEntries.length) continue;
          const wrote = await store.merge(newEntries, before);
          if (wrote) await refresh('Escucha finalizada. Se marcó como aprendida en este navegador.');
        }
      } catch (error) { showError(error); }
      finally { savingCompletion = false; }
    };
    function showError(error){notice.hidden=false;notice.textContent=localizeError(error)+' '+store.warning;settingsNotice.textContent=notice.textContent;modalNotice.textContent=notice.textContent;}
    async function act(action){try{const message=await action();await refresh(message);}catch(error){showError(error);}}
    [modalNotice,settingsNotice].forEach(n=>n.tabIndex=-1);
    window.addEventListener('storage',event=>{if(store.storage&&(event.key===null||event.key.startsWith(KEY))) {if(modal.open&&(store.config()?.epoch??null)!==pendingEpoch){pendingEpoch=null;close();}refresh('Los registros privados cambiaron en otra pestaña.');}});
    window.addEventListener('pageshow',()=>{if(modal.open)close();refresh();});
    window.ocfPrivateLibrary={store,refresh,openSettings,backup};
    document.dispatchEvent(new Event('ocf-private-library-ready'));
    await refresh();
    saveCompleted();
    interactionEvents.forEach(event=>document.removeEventListener(event,interaction));
    if(initialHash&&initialHash===location.hash&&!interacted&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'){
      try{document.getElementById(decodeURIComponent(initialHash.slice(1)))?.scrollIntoView();}catch(_){}
    }
  }
  start().catch(error=>{panel.hidden=false;node('p',`Elementos guardados no disponibles: ${localizeError(error)}`,panel);});
})();
