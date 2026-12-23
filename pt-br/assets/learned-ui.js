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
  const MODEL_ERRORS = {"Unsupported or corrupt affirmation data. Existing lines have not been replaced.":"Os dados de afirmações são incompatíveis ou estão corrompidos. As afirmações existentes não foram substituídas.","Conflicting affirmation copy could not be merged safely.":"Não foi possível combinar com segurança a cópia de afirmação em conflito.","Unsupported or corrupt morning routine. Existing cues have not been replaced.":"A rotina da manhã é incompatível ou está corrompida. Os comandos existentes não foram substituídos.","Invalid public affirmation catalog.":"O catálogo público de afirmações é inválido.","Invalid public affirmation record.":"Um registro do catálogo público de afirmações é inválido.","Duplicate current public affirmation.":"Há uma afirmação pública duplicada no catálogo atual."};
  function localizeError(error) {
    const text = error?.message || '';
    if (Object.hasOwn(MODEL_ERRORS,text)) return MODEL_ERRORS[text];
    const match = /^The (\d+)-line collection capacity would be exceeded\./.exec(text);
    if (match) return `O limite de ${match[1]} afirmações seria ultrapassado. As existentes não foram substituídas; divida a coleção ou remova algumas antes de importar.`;
    if (['SyntaxError','QuotaExceededError','SecurityError','NotAllowedError','TypeError','RangeError'].includes(error?.name)) return 'Não foi possível concluir a operação. Confira os dados atuais antes de tentar novamente.';
    return text || 'Não foi possível concluir a operação.';
  }
  const fail = () => { throw new Error("Backup de aprendizado incompatível ou corrompido. Os registros existentes não foram substituídos."); };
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
    fallback() { this.storage = null; this.warning = "As alterações estão apenas na memória e serão perdidas ao sair desta página. O armazenamento do navegador não está disponível; os dados salvos em outras abas podem ser diferentes."; }
    config(includeManual = true) {
      let raw;
      try { raw = this.storage ? this.storage.getItem(KEY) : this.memory.get(KEY); } catch (_) { this.fallback(); raw = this.memory.get(KEY); }
      if (!raw) { this.blocked = false; return null; }
      try { const value = JSON.parse(raw); const scoped=Object.hasOwn(value||{},'manualOnly'); object(value, scoped?['schema','epoch','manualOnly']:['schema','epoch']); if (value.schema !== 1 || (scoped && value.manualOnly !== true)) fail(); uuid(value.epoch); this.blocked = false; return scoped&&!includeManual?null:value; }
      catch (_) { this.blocked = true; this.warning = "As configurações de aprendizado salvas são incompatíveis ou estão corrompidas. Elas não foram substituídas. Exporte os registros legíveis antes de redefinir."; return null; }
    }
    put(key, value) {
      try { if (this.storage) this.storage.setItem(key, value); } catch (_) { this.fallback(); }
      this.memory.set(key, value);
    }
    writeConfig(expectedEpoch) {
      const current = this.config();
      if (this.blocked) throw Error("Não foi possível ler as configurações locais salvas. Elas não foram substituídas.");
      if (expectedEpoch !== undefined && (current?.epoch ?? null) !== expectedEpoch)
        throw Error("Os itens salvos mudaram em outra aba. Confira antes de salvar.");
      return current || this.enableManual();
    }
    manualConfig() { return this.config(true); }
    affirmationConfig() { return this.manualConfig(); }
    enableAffirmations() { return this.enableManual(); }
    enableManual() {
      const current=this.affirmationConfig();
      if(this.blocked)throw Error("Não foi possível ler as configurações locais salvas. Elas não foram substituídas. Use Preferências para recuperá-las ou redefini-las deliberadamente.");
      if(!current)this.put(KEY,JSON.stringify({schema:1,epoch:globalThis.crypto.randomUUID(),manualOnly:true}));
      return this.affirmationConfig();
    }
    chooseAffirmationFavorite(id,on) {
      const current=this.readAffirmations();
      if(!affirmations.starterIds.has(id)&&!current.custom.some(item=>item.id===id))throw Error("Esta afirmação não está mais salva.");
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
        catch (_) { this.warning = "Alguns registros salvos estão corrompidos ou são incompatíveis. Eles não foram carregados nem excluídos. Exporte os registros legíveis antes de redefinir."; }
      }
      if (entries.length > MAX_RECORDS) this.warning = "Há registros demais no armazenamento; somente os primeiros 500 foram carregados. Faça uma exportação antes de redefinir.";
      return records.sort((a, b) => b.markedAt.localeCompare(a.markedAt) || a.id.localeCompare(b.id));
    }
    async merge(records, expectedEpoch) {
      const before=this.config()?.epoch ?? null;
      for (const record of records) await validateRecord(record, this.subjects);
      const config=this.writeConfig(expectedEpoch===undefined?before:expectedEpoch);
      const existing = await this.read();
      const identities = new Set(existing.map(identity));
      const additions = records.filter(record => !identities.has(identity(record)));
      if (existing.length + additions.length > MAX_RECORDS) throw new Error("O limite de 500 registros seria ultrapassado. Exporte e remova registros primeiro.");
      const prepared = [];
      for (const record of additions) {
        const hash = await digest(identity(record));
        const id = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
        prepared.push({...record, id});
      }
      // Re-check after asynchronous validation: another tab may have cleared the library.
      if (this.config()?.epoch !== config.epoch) throw new Error("Os itens salvos mudaram em outra aba. Confira o estado atual antes de salvar.");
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
        catch (_) { this.warning = "Algumas marcações pessoais estão corrompidas ou são incompatíveis. Elas não foram carregadas nem excluídas."; }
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
      if(expectedEpoch!==undefined&&before!==expectedEpoch)throw Error("Os itens salvos mudaram. Confira novamente o conteúdo do backup antes de importar.");
      const includesAffirmations=value.affirmations !== null && value.affirmations !== undefined;
      const includesRoutine=value.routine !== null && value.routine !== undefined;
      const envelope=includesRoutine ? {schema:routine.backupSchema(value.routine),records:value.records,flags:value.flags,affirmations:value.affirmations,routine:value.routine} : includesAffirmations ? {schema:3,records:value.records,flags:value.flags,affirmations:value.affirmations} : {schema:2,records:value.records,flags:value.flags};
      const validated = await parsePersonalBackup(JSON.stringify(envelope), this.subjects);
      const config=this.writeConfig(before);
      const assertEpoch=()=>{if(this.config()?.epoch!==config.epoch)throw new Error("Os itens salvos mudaram em outra aba. Confira antes de importar.");};
      assertEpoch();
      let initialRoutine=null, mergedRoutine=null;
      if(includesRoutine){
        initialRoutine=this.readRoutine();this.routineContext(config.epoch);
        mergedRoutine=await routine.merge(initialRoutine.rows,validated.routine,this.subjects,digest,canonical);
        assertEpoch();this.routineContext(config.epoch);
        if(canonical(this.readRoutine())!==canonical(initialRoutine))throw Error("A rotina da manhã mudou. Confira novamente o conteúdo do backup.");
      }
      let initialAffirmations=null, mergedAffirmations=null;
      // Legacy scopes must not inspect, hash, block on or write affirmation data.
      if(includesAffirmations) {
        initialAffirmations=this.readAffirmations();this.affirmationContext(config.epoch);
        mergedAffirmations=await affirmations.merge(initialAffirmations,validated.affirmations,digest);
        assertEpoch();this.affirmationContext(config.epoch);
        if(canonical(this.readAffirmations())!==canonical(initialAffirmations))throw new Error("As afirmações mudaram em outra aba. Confira novamente o conteúdo deste backup.");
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
          if(canonical(this.readAffirmations())!==canonical(initialAffirmations))throw new Error("As afirmações mudaram em outra aba. Confira novamente o conteúdo deste backup.");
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
          const interruption=new Error(`Importação interrompida após adicionar ${result.learned} versões aprendidas, ${result.flags} marcações pessoais, ${result.custom} frases personalizadas, ${result.favorites} favoritos da Minha manhã e ${result.routine} frases da rotina. Essas adições já foram feitas, mas a importação está incompleta. ${result.memoryOnly?"Algumas alterações estão apenas na memória. Exporte antes de sair. ":''}Os demais registros existentes não foram excluídos. Confira os dados atuais antes de tentar novamente. ${localizeError(error)}`);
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
      catch(_){this.routineBlocked=true;this.warning="A rotina da manhã salva está corrompida ou é incompatível. Ela não foi substituída. Exporte os outros dados legíveis antes de redefinir.";return {revision:null,rows:[]};}
    }
    routineContext(epoch){
      if(this.routineBlocked)throw Error("Não foi possível ler a rotina da manhã salva. Ela não foi substituída.");
      if(!epoch||this.manualConfig()?.epoch!==epoch)throw Error("Os dados locais salvos mudaram. Reabra a rotina ou confira novamente o conteúdo do backup.");
      return `${KEY}:routine:${epoch}`;
    }
    async saveRoutineIntent(rows,previous,expectedEpoch){
      await routine.verify(rows,this.subjects,validateRecord);
      if((this.manualConfig()?.epoch??null)!==expectedEpoch)throw Error("Os dados locais salvos mudaram. Reabra a rotina antes de salvar.");
      if(!expectedEpoch&&!rows.length)return false;
      const epoch=expectedEpoch||this.enableManual().epoch;
      await this.saveRoutine(rows,previous,epoch);return true;
    }
    async saveRoutine(rows,previous,epoch){
      await routine.verify(rows,this.subjects,validateRecord);
      const write=()=>{
      const current=this.readRoutine(),key=this.routineContext(epoch);
      if(canonical(current)!==canonical(previous))throw Error("A rotina da manhã mudou em outra aba. Reabra-a antes de salvar.");
      // One atomic storage value: order and rows cannot be partially written.
      const value=JSON.stringify({revision:crypto.randomUUID(),rows});if(new TextEncoder().encode(value).length>LIMIT)throw Error("A rotina da manhã ultrapassa 2 MiB.");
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
        } catch (_) { this.affirmationsBlocked=true; this.warning="Alguns dados de afirmações estão corrompidos ou são incompatíveis. Eles não foram excluídos. Exporte os dados legíveis antes de redefinir."; }
      }
      const ids=new Set(result.custom.map(item=>item.id));
      result.favorites=favorites.filter(id=>affirmations.starterIds.has(id)||ids.has(id));
      if(result.custom.length>affirmations.MAX_CUSTOM || entries.length>affirmations.MAX_STORED) { this.affirmationsBlocked=true; this.warning="Há frases personalizadas demais. Os dados excedentes não foram excluídos."; result.custom=result.custom.slice(0,affirmations.MAX_CUSTOM); result.favorites=result.favorites.filter(id=>affirmations.starterIds.has(id)||result.custom.some(item=>item.id===id)); }
      result.custom.sort((a,b)=>a.id.localeCompare(b.id));result.favorites.sort();
      return result;
    }
    affirmationContext(epoch) {
      const config=this.affirmationConfig();
      if(this.affirmationsBlocked) throw Error("Não foi possível ler alguns dados de afirmações salvas. Exporte os dados legíveis e redefina deliberadamente antes de salvar. Nenhum dado ilegível foi substituído.");
      if(!config || config.epoch!==epoch) throw Error("Os dados locais salvos mudaram em outra aba. Confira antes de salvar.");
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
      if(original ? !found || !affirmations.same(found, original) : found) throw Error("Esta frase mudou em outra aba. Cancele e abra-a novamente antes de editar.");
      if(!found && current.custom.length>=affirmations.MAX_CUSTOM) throw Error(`O limite de ${affirmations.MAX_CUSTOM} frases personalizadas foi atingido. Faça um backup e remova uma frase primeiro.`);
      this.put(prefix+'line:'+line.id, JSON.stringify(line));
    }
    favoriteAffirmation(id, on, epoch) {
      const current=this.readAffirmations(); const prefix=this.affirmationContext(epoch);
      if(!affirmations.starterIds.has(id)&&!current.custom.some(item=>item.id===id)) throw Error("Esta afirmação não está mais salva.");
      const key=prefix+'favorite:'+id;
      if(on)this.put(key,'true'); else this.removeKey(key);
    }
    removeCustom(original, epoch) {
      const current=this.readAffirmations(); const prefix=this.affirmationContext(epoch);
      if(!current.custom.some(item=>item.id===original.id&&affirmations.same(item,original))) throw Error("Esta frase mudou em outra aba. Confira antes de removê-la.");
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
        this.warning = this.storage ? '' : "Os registros em memória foram apagados. O armazenamento está indisponível e não foi possível verificar nem apagar eventuais cópias no navegador.";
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
  const displayTitles = {"OCF-AUT-001": "Ação Automática", "OCF-BOD-001": "Fluxo Cerebral", "OCF-BOD-002": "Circulação", "OCF-BOD-003": "Conforto", "OCF-BOD-004": "Detox", "OCF-BOD-005": "Escolhas Alimentares", "OCF-BOD-006": "Fluxo Cardíaco", "OCF-BOD-007": "Equilíbrio da Pressão Arterial", "OCF-BOD-008": "Prontidão Imunológica", "OCF-BOD-009": "Respire Melhor", "OCF-BOD-010": "Nutricia", "OCF-BOD-011": "Transições Hormonais", "OCF-BOD-012": "Desejo Sexual", "OCF-BOD-013": "Ajuste Corporal", "OCF-BOD-014": "Regeneração", "OCF-BOD-015": "Dormência Temporária", "OCF-COG-001": "Acesso a Informações", "OCF-COG-002": "Cálculo Mental", "OCF-COG-003": "Contemplação", "OCF-COG-004": "Registro", "OCF-COG-005": "Opções", "OCF-COG-006": "Lembrança", "OCF-COG-007": "Raciocínio Rápido", "OCF-COM-001": "Falar com clareza", "OCF-EMG-001": "Resposta a lesões", "OCF-EMG-002": "Resposta à exposição tóxica", "OCF-EMO-001": "Soltar Emoções", "OCF-EMO-002": "Descarregar", "OCF-EMO-003": "Empatia", "OCF-EXP-001": "Manifestar", "OCF-EXP-002": "Isolamento", "OCF-EXP-003": "Dissolver", "OCF-EXP-005": "Espaço livre", "OCF-EXP-006": "Intuição", "OCF-EXP-007": "Esfera de Energia", "OCF-FND-001": "Acesso à Energia", "OCF-FND-002": "Foco", "OCF-FND-003": "Recarga Rápida", "OCF-FND-004": "Relaxe", "OCF-FND-005": "Renovação", "OCF-FND-006": "Encerrar aplicações", "OCF-LIF-001": "Libertar-se de Hábitos", "OCF-PRF-001": "Faça Agora", "OCF-PRF-002": "Poder Interior", "OCF-PRF-003": "Coordenação", "OCF-PRF-004": "Passos Leves", "OCF-PRF-005": "Molde Seu Dia", "OCF-PRF-006": "Força e Rapidez", "OCF-SEN-001": "Audição", "OCF-SEN-002": "Visão", "OCF-SEN-003": "Olfato", "OCF-SEN-004": "Paladar", "OCF-SEN-005": "Tato", "OCF-SLP-001": "Sono restaurador", "OCF-SLP-002": "Durma", "OCF-SLP-003": "Tema do sonho", "OCF-SLP-004": "Compreensão pelo sono", "OCF-SLP-005": "Durma com facilidade", "OCF-SLP-006": "Mantenha-se acordado", "preparation:ocf": "Aprendizado da Preparação", "preparation:human-plus": "Preparação oficial do Human Plus"};
  const displayTitle = (id,data) => displayTitles[id] || data.subjects[id].title;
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
  const audioLabel = r => r ? `${r.tag}${r.tag === `audio-${r.edition}` || r.tag.startsWith(`audio-${r.edition}-`) ? '' : ` (edição da gravação ${r.edition})`}, ${r.locale}, voz ${r.voice}` : "Somente o guia — sem declarar ter ouvido uma gravação";
  async function start() {
    const initialHash = location.hash; let interacted = false;
    const interaction = () => { interacted = true; };
    const interactionEvents = ['pointerdown','keydown','wheel','touchstart'];
    interactionEvents.forEach(event => document.addEventListener(event, interaction, {passive: true, once: true}));
    const response = await fetch(panel.dataset.learnedSrc, {credentials: 'omit'});
    if (!response.ok) throw new Error("Não foi possível carregar as informações públicas de aprendizado.");
    const data = await response.json();
    const preferences = document.getElementById('preferences');
    if (!preferences?.showModal) throw new Error("Este navegador precisa oferecer suporte a caixas de diálogo nativas para exibir os itens salvos.");
    let storage; try { storage = localStorage; } catch (_) { storage = null; }
    const store = new Store(storage, data.subjects); if (!storage) store.fallback();
    const pageSubject = panel.dataset.learnedSubject;
    const view = panel.dataset.learnedView;
    if (view !== 'settings') panel.hidden = false;
    const notice = node('p', '', panel); notice.className = 'personal-notice'; notice.setAttribute('role','status'); notice.tabIndex = -1;
    const settings = node('section', undefined, preferences); settings.className = 'personal-settings';
    node('h2', "Itens salvos", settings);
    node('p', "Favoritos, itens para fazer e registros de aprendizado são salvos neste navegador. Quando você termina uma gravação no reprodutor do site, a edição é marcada como aprendida. Esta aba guarda temporariamente os trechos ouvidos para que você possa continuar depois de recarregar. Para levar seus itens salvos a outro navegador, use «Backup do site» em Preferências.", settings);
    const settingsNotice = node('p', '', settings); settingsNotice.setAttribute('role','status');
    const counts = node('p', '', settings);
    const recordsDisclosure = node('details', undefined, settings); node('summary', "Rever versões aprendidas salvas", recordsDisclosure);
    const settingsRecords = node('div', undefined, recordsDisclosure);
    const modal = node('dialog', undefined, document.body); modal.className = 'personal-dialog'; modal.id = 'mark-learned-dialog'; modal.setAttribute('aria-labelledby','mark-learned-heading');
    const heading = node('h2', "Marcar como aprendido", modal); heading.id = 'mark-learned-heading';
    const modalNotice = node('p','',modal); modalNotice.setAttribute('role','status');
    const target = node('div','',modal); target.className = 'personal-target';
    const choiceLabel = node('label',"O que você aprendeu ",modal);
    const selection = node('select',undefined,choiceLabel); selection.id = 'learned-version'; selection.setAttribute('aria-label',"O que você aprendeu");
    const external = node('details',undefined,modal); node('summary',"Detalhes opcionais da preparação externa",external);
    const editionLabel = node('label',"Edição externa (deixe em branco se não souber) ",external);
    const externalEdition = node('input',undefined,editionLabel); externalEdition.maxLength = 120;
    const dateLabel = node('label',"Data do aprendizado externo (deixe em branco se não souber) ",external);
    const externalDate = node('input',undefined,dateLabel); externalDate.type='date';
    node('p',"Registro pessoal. As fontes do guia e da gravação são distintas, e mudanças no conteúdo ensinado não foram verificadas. Sua edição de áudio padrão permanece a mesma.",modal);
    const actions = node('div',undefined,modal); actions.className='personal-dialog-actions';
    let activeSubject = '', opener = null, pendingEpoch = null, explicitChoice = false, previewChoice = false;
    const close = () => { if (modal.open) modal.close(); if (opener?.isConnected && !opener.closest('[hidden]')) opener.focus(); };
    button("Cancelar",actions,close);
    const save = button("Salvar versão aprendida",actions,()=>act(async()=>{
      if ((store.config()?.epoch ?? null) !== pendingEpoch) throw Error("Os itens salvos mudaram. Confira a escolha antes de salvar.");
      if (selection.value === '') throw Error("Escolha o que aprendeu antes de salvar.");
      const current = data.subjects[activeSubject]; const isExternal = selection.value === 'external';
      const record = {id:crypto.randomUUID(),subject:isExternal?'preparation:human-plus':activeSubject,markedAt:new Date().toISOString(),guide:isExternal?null:current.guide,recording:isExternal||selection.value==='guide'?null:current.recordings[Number(selection.value)],external:isExternal?{edition:externalEdition.value.trim()||null,date:externalDate.value||null}:null};
      const added=await store.merge([record],pendingEpoch); close(); return added?"Versão aprendida salva; as versões anteriores foram mantidas.":"Essa versão aprendida já está salva.";
    }));
    const versions = node('details',undefined,modal); node('summary',"Versões salvas e alterações",versions);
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
        node('span',"Escolha uma gravação publicada ou a preparação oficial do Human Plus.",target);
        return;
      }
      const recording=selection.value==='guide'||selection.value==='external'?null:current.recordings[Number(selection.value)];
      target.replaceChildren();
      if(selection.value==='external') node('span',"Preparação oficial do Human Plus. A edição e a data externas ficam como desconhecidas se não forem informadas. Isso não declara que você ouviu uma gravação do OCF.",target);
      else {
        node('span',audioLabel(recording)+'. ',target);
        if(current.guide) sourceLink(target,`Guia do site ${current.guide.commit.slice(0,7)} (${current.guide.locale})`,current.guide.commit);
        if(recording?.source_commit) {node('span',' · ',target);sourceLink(target,`Fonte da gravação ${recording.source_commit.slice(0,7)}`,recording.source_commit);}
        if(recording?.render_source?.snapshot_sha256) {const identity=node('details',undefined,target);node('summary',"Identidade da gravação",identity);node('small',`Registro congelado da gravação ${recording.render_source.snapshot_sha256}`,identity);}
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
    const savePrompt=()=>previewChoice?"As gravações em prévia não aparecem nesta lista.":"Nada muda até você salvar.";
    function openLearned(id, trigger, edition='', externalChoice=false) {
      if(!Object.hasOwn(data.subjects,id))return;
      activeSubject=id;opener=trigger;explicitChoice=Boolean(edition)||externalChoice;pendingEpoch=store.config()?.epoch||null;
      selection.replaceChildren(); const current=data.subjects[id];
      previewChoice=!edition&&!externalChoice&&Boolean(document.querySelector('[data-local-release-review][data-review-track]'));
      if(previewChoice&&!id.startsWith('OCF-')){
        const placeholder=node('option',"Escolha o que você aprendeu",selection);
        placeholder.value='';placeholder.disabled=true;
      }
      current.recordings.forEach((r,i)=>{node('option',(previewChoice?"Gravação publicada: ":'')+audioLabel(r),selection).value=String(i);});
      if(id.startsWith('OCF-'))node('option',"Somente o guia do site — sem declarar ter ouvido uma gravação",selection).value='guide';
      if(id==='preparation:ocf')node('option',"Já aprendi a preparação oficial do Human Plus",selection).value='external';
      defaultChoice(edition);if(externalChoice)selection.value='external';externalEdition.value='';externalDate.value='';external.open=false;versions.open=false;
      heading.textContent=`Marcar como aprendido: ${displayTitle(id,data)}`;updateTarget();renderRecords(saved,records.filter(r=>r.subject===id||(id==='preparation:ocf'&&r.subject==='preparation:human-plus')));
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
    const labels={favorite:"Favorito",learned:"Aprendido",todo:"Para fazer"};
    function addButtons(parent,id,edition='') {
      if(parent.querySelector(':scope > .personal-actions')||!Object.hasOwn(data.subjects,id))return;
      const bar=node('div',undefined,parent);bar.className='personal-actions';bar.setAttribute('role','group');bar.setAttribute('aria-label',`Itens salvos: ${displayTitle(id,data)}`);
      for(const kind of ['favorite','learned','todo']) {
        const control=button('',bar,()=>{
          if(kind==='learned'){openLearned(id,control,edition);return;}
          act(async()=>{store.readFlags();const on=!store.readFlags().some(f=>f.subject===id&&f.kind===kind);store.setFlag(id,kind,on);return `${on?'Marcação adicionada':'Marcação removida'}: ${labels[kind]} — ${displayTitle(id,data)}.`;});
        });
        control.dataset.personalSubject=id;control.dataset.personalKind=kind;
        control.setAttribute('aria-label',`${labels[kind]}: ${displayTitle(id,data)}`);control.dataset.help=labels[kind];control.title=kind==='learned'?"Escolha uma versão aprendida ou confira e remova versões salvas":`${labels[kind]} — salvo neste navegador`;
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
      const label=node('label',"Minha biblioteca ",filters);const filter=node('select',undefined,label);filter.setAttribute('aria-label',"Minha biblioteca");
      [['all',"Todos os itens"],['favorite',"Favoritos"],['learned',"Aprendido"],['todo',"Para fazer"],['unlearned',"Não aprendido"]].forEach(([v,text])=>{node('option',text,filter).value=v;});
      filter.addEventListener('change',()=>{filterValue=filter.value;changed();});
      const sortLabel=node('label',"Ordenar por estado pessoal ",filters);const sort=node('select',undefined,sortLabel);sort.setAttribute('aria-label',"Ordenar por estado pessoal");
      [['default',"Ordem original"],['favorite',"Favoritos primeiro"],['learned',"Aprendidos primeiro"],['todo',"Para fazer primeiro"]].forEach(([v,text])=>{node('option',text,sort).value=v;});
      sort.addEventListener('change',()=>{sortValue=sort.value;changed();});
    }
    const backup = {
      epoch: () => store.config()?.epoch ?? null,
      async snapshot() {
        const epoch=backup.epoch();
        const rows=store.readRoutine().rows;
        const value={schema:routine.backupSchema(rows),records:await store.read(),flags:store.readFlags(),affirmations:store.readAffirmations(),routine:rows};
        const payload=JSON.stringify(value);
        if(new TextEncoder().encode(payload).length>LIMIT)throw Error("Os itens salvos ultrapassam o limite de importação de 2 MiB. Nada foi baixado nem alterado. Desmarque Itens salvos para exportar apenas as outras configurações.");
        await parsePersonalBackup(payload,data.subjects);
        if(epoch!==backup.epoch())throw Error("Os dados locais salvos mudaram durante a preparação do backup. Nada foi baixado. Exporte novamente.");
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
        if(epoch!==backup.epoch())throw Error("Os itens salvos mudaram. Confira novamente o conteúdo do backup antes de importar.");
        return candidate;
      },
      renderReview(candidate,preview) {
        const incomingAffirmations=candidate.affirmations || affirmations.empty();
        const known=new Set(records.map(identity));const additions=candidate.records.filter(r=>!known.has(identity(r)));
        node('p',`${additions.length} novas versões aprendidas, ${candidate.records.length-additions.length} já salvas e ${candidate.flags.length} marcações de Favorito ou Para fazer para combinar. Os estados e as versões atuais são mantidos. Os registros importados são relatos pessoais não verificados.`,preview);
        node('p',`${incomingAffirmations.custom.length} afirmações personalizadas e ${incomingAffirmations.favorites.length} favoritos da Minha manhã para combinar. Frases em conflito são mantidas em cópias separadas; nenhuma frase existente é substituída. Backups mais antigos não alteram afirmações.`,preview);
        const lines=node('details',undefined,preview);node('summary',"Conferir o texto das afirmações pessoais",lines);
        let shown=0;const previewList=node('div',undefined,lines);
        const more=button("Mostrar mais frases da prévia",lines,()=>{const before=shown;showPreview();const next=previewList.children[before];if(next){next.tabIndex=-1;next.focus({preventScroll:true});}});
        function showPreview(){const end=Math.min(shown+50,incomingAffirmations.custom.length);for(;shown<end;shown++)node('p',incomingAffirmations.custom[shown].text,previewList);more.hidden=shown>=incomingAffirmations.custom.length;}
        showPreview();
        node('p',`${candidate.routine?.length||0} frases da rotina para combinar. A ordem atual é mantida, e as novas frases são acrescentadas na ordem do backup. Backups mais antigos não alteram a rotina. O texto dos guias importados não foi verificado de forma independente.`,preview);
        const cues=node('details',undefined,preview);node('summary',"Conferir o texto da rotina pessoal",cues);(candidate.routine||[]).forEach(row=>node('p',routine.eligible(row,data.subjects)?routine.cue(row):"Comando indisponível (mantido sem exibir a frase de ativação)",cues));
      },
      async merge(candidate,epoch) {
        try {
          const count=await store.mergePersonal(candidate,epoch);
          const result=store.lastImportResult;
          return `${count} versões aprendidas importadas; marcações pessoais combinadas. Foram adicionadas ${result.custom} frases personalizadas, ${result.favorites} favoritos da Minha manhã e ${result.routine} frases da rotina.${result.memoryOnly?" As alterações estão apenas na memória. Exporte antes de sair.":''}`;
        } finally {
          await refresh();
        }
      },
    };
    const manage=node('details',undefined,settings);node('summary',"Redefinir itens salvos",manage);
    button("Apagar itens salvos",manage,()=>act(async()=>{
      if(!window.confirm("Remover deste navegador todas as versões aprendidas, os favoritos, as marcações para fazer, as afirmações personalizadas, os favoritos da Minha manhã e as frases da rotina? Exporte um backup primeiro se quiser mantê-los."))return;
      store.reset();writeProgress([]);document.dispatchEvent(new Event('ocf-private-library-reset'));if(modal.open)close();return "Itens salvos apagados.";
    }));
    function renderRecords(saved,shown) {
      saved.replaceChildren();if(!shown.length)node('p',"Nenhuma versão aprendida salva aqui.",saved);
      for (const record of shown) {
        const detail = node('details', undefined, saved);
        node('summary', `${displayTitle(record.subject,data)} — ${record.external ? "Preparação oficial do Human Plus; edição " + (record.external.edition || "desconhecida") : audioLabel(record.recording)}`, detail);
        node('p', "As versões salvas e os registros importados são relatos pessoais, não comprovação independente de aprendizado nem histórico oficial do que foi ensinado.", detail);
        node('p', `Salvo em ${record.markedAt.slice(0, 10)}. ${record.external ? "Data do aprendizado externo: " + (record.external.date || "desconhecida") + '.' : ''}`, detail);
        if (record.guide) {
          sourceLink(detail, `Guia do site salvo ${record.guide.commit.slice(0, 7)}`, record.guide.commit);
          node('p', `Identificador do guia público acompanhado: ${record.guide.fingerprint}`, detail);
        }
        if (record.recording) {
          const r = record.recording;
          if (r.source_commit) sourceLink(detail, `Fonte da gravação ${r.source_commit.slice(0, 7)}`, r.source_commit);
          node('p', `SHA-256 da gravação-mestre: ${r.master_sha256 || "não registrado"}. Registro congelado da renderização: ${r.render_source?.snapshot_sha256 || "não registrado"}.`, detail);
          if (!data.subjects[record.subject].recordings.some(v => canonical(v) === canonical(r))) node('p', "Esta identidade de gravação salva não está presente no catálogo publicado atual. Ela não foi substituída, e alterações no conteúdo ensinado não foram verificadas.", detail);
        }
        const state = status(record, data.subjects[record.subject]);
        if (state.newerEdition) {
          node('p', "Há uma nova edição de áudio. As alterações no conteúdo ensinado não foram verificadas. Sua versão aprendida foi mantida.", detail);
          const versions = new Set();
          for (const current of data.subjects[record.subject].recordings) {
            if (current.locale !== record.recording.locale || current.voice !== record.recording.voice || !newer(current.edition, record.recording.edition) || versions.has(current.tag)) continue;
            versions.add(current.tag);
            const link = node('a', `Notas de lançamento publicadas de ${current.tag}`, detail);
            // Only trusted build-generated current catalog tags supply these links.
            link.href = `https://github.com/ocfproject-org/open-consciousness-functions-audio/releases/tag/${encodeURIComponent(current.tag)}`;
          }
        }
        if (state.guideChanged) {
          const diff = node('details', undefined, detail); node('summary', "Ver diferenças nos campos acompanhados do guia público", diff);
          node('p', "Alguns campos do guia salvo diferem dos do guia atual. Esses registros são incompletos e não comprovam mudanças relevantes no conteúdo ensinado nem na gravação. Os registros importados não foram verificados de forma independente.", diff);
          const current = data.subjects[record.subject].guide;
          sourceLink(diff, "Fonte do guia atual", current.commit);
          const before = record.guide.snapshot.fields, after = current.snapshot.fields;
          for (const key of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
            if (before[key] === after[key]) continue;
            node('h3', key, diff); node('p', `Salvo: ${before[key] || "(ausente)"}`, diff); node('p', `Atual: ${after[key] || "(ausente)"}`, diff);
          }
        }
        button("Remover esta versão aprendida", detail, () => act(async () => {
          if (window.confirm("Remover esta versão aprendida salva? As demais serão mantidas.")) { store.remove(record.id); return "Versão aprendida removida."; }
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
      counts.textContent=`${new Set(records.filter(r=>r.subject.startsWith('OCF-')).map(r=>r.subject)).size} funções aprendidas · ${flags.filter(f=>f.kind==='favorite').length} favoritos · ${flags.filter(f=>f.kind==='todo').length} para fazer · ${store.readAffirmations().custom.length} afirmações personalizadas · ${store.readAffirmations().favorites.length} favoritos da Minha manhã`;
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
          if (wrote) await refresh("Escuta concluída. A versão foi marcada como aprendida neste navegador.");
        }
      } catch (error) { showError(error); }
      finally { savingCompletion = false; }
    };
    function showError(error){notice.hidden=false;notice.textContent=localizeError(error)+' '+store.warning;settingsNotice.textContent=notice.textContent;modalNotice.textContent=notice.textContent;}
    async function act(action){try{const message=await action();await refresh(message);}catch(error){showError(error);}}
    [modalNotice,settingsNotice].forEach(n=>n.tabIndex=-1);
    window.addEventListener('storage',event=>{if(store.storage&&(event.key===null||event.key.startsWith(KEY))) {if(modal.open&&(store.config()?.epoch??null)!==pendingEpoch){pendingEpoch=null;close();}refresh("Os registros privados mudaram em outra aba.");}});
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
  start().catch(error=>{panel.hidden=false;node('p',`Itens salvos indisponíveis: ${localizeError(error)}`,panel);});
})();
