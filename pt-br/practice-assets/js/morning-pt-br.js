/* Voluntary local reading list. Saved guide cues are not recording claims. */
(()=>{
'use strict';const root=document.querySelector('[data-morning-routine]');if(!root)return;
const model=window.ocfMorningState;
const l10n={"Edit routine":"Editar rotina","My own cue":"Meu comando personalizado","Public archive command reference":"Referência do comando no acervo público","Pinned project legacy record":"Registro histórico na revisão fixada do projeto","Alternate mode":"Modo alternativo","Activation":"Ativação","Saved learned guide":"Guia aprendido salvo","Chosen current guide":"Guia atual escolhido","Current instructions":"Instruções atuais","Saved source revision":"Revisão salva da fonte","No cues saved. Open Edit routine to choose functions or add your own cue.":"Nenhum comando salvo. Abra Editar rotina para escolher uma função ou adicionar um comando personalizado.","This command is no longer supported in the current guide. Its saved entry is retained; review or remove it in Edit routine.":"O guia atual não oferece mais este comando. O item salvo foi mantido. Você pode revisá-lo ou removê-lo em Editar rotina.","Routine editor closed.":"Editor da rotina fechado.","Discard unfinished custom cue text? Closing does not undo completed actions.":"Descartar o texto inacabado do comando personalizado? Fechar o editor não desfaz ações já salvas.","Search OCF activation/mode cues and optional original Human Plus cues. Favorites use the current guide; Learned choices use the saved guide snapshot. Audio edition does not determine cue text. Imported snapshots are not independently verified.":"Pesquise comandos de ativação ou modo do OCF e, se quiser, comandos originais do Human Plus. Os favoritos usam o guia atual; as funções aprendidas usam a versão salva. A edição de áudio não determina o texto do comando. As versões importadas não são verificadas separadamente.","Each completed action saves in this browser. Use Move up and Move down to choose the reading order. Unfinished custom text is not saved. Nothing is added to Favorites or Learned.":"Cada ação concluída é salva neste navegador. Use Mover para cima e Mover para baixo para definir a ordem de leitura. O texto personalizado inacabado não é salvo. Nada é adicionado aos Favoritos ou às funções aprendidas.","Learned — saved guides":"Aprendidas — guias salvos","Favorite functions — current guides":"Funções favoritas — guias atuais","All other functions — current guides":"Demais funções — guias atuais","Original Human Plus — historical cues":"Human Plus original — comandos históricos"," Show original Human Plus cues":" Mostrar comandos originais do Human Plus","Original cue coverage":"Comandos originais incluídos","Optional, for cues you already learned: 65 historical cues across 55 original titles. Twelve command wordings are individually corroborated in public archive command fields; the other 53 are project-recorded, not individually archive-verified. Roles distinguish function/mode cues, Close, Retrieval, Short Fix release, standalone Release and Cancel. These are not OCF recording cues. Availability and audio equivalence are not verified. Only Attention/Focus shares an existing choice; saved sources never change.":"Opcional, para comandos que você já aprendeu: 65 comandos históricos de 55 títulos originais. Doze são confirmados individualmente nos campos do acervo público; os outros 53 foram registrados pelo projeto, sem verificação individual no acervo. Os papéis distinguem função ou modo, fechamento, recuperação, liberação de Short Fix, liberação independente e cancelamento. Esses não são comandos das gravações do OCF. A disponibilidade e a equivalência com o áudio não foram verificadas. Apenas Attention/Focus compartilha uma opção existente; as fontes salvas nunca mudam.","Search function cues":"Pesquisar comandos de funções","Function name, cue or role":"Nome da função, comando ou tipo","Choose a function cue":"Escolher um comando de função","Choose explicitly…":"Escolha um comando…","learned snapshot":"versão aprendida salva","current guide":"guia atual","No eligible cues match. Try a function name or activation wording.":"Nenhum comando corresponde à busca. Tente o nome de uma função ou o texto de ativação.","Some learned snapshots have no supported activation command. No replacement cue has been substituted.":"Algumas versões aprendidas não têm um comando de ativação compatível. Nenhum comando foi substituído.","Private backups include your cue text. Backups containing Human Plus cues need this version of the site or newer (schema 5).":"Os backups privados incluem o texto dos seus comandos. Backups com comandos do Human Plus precisam desta versão do site ou de uma versão mais nova (esquema 5).","Reload saved routine":"Recarregar rotina salva","Discard unfinished custom cue text and reload the saved routine?":"Descartar o texto inacabado e recarregar a rotina salva?","Routine changed in another tab. Your input is kept here, but no action was saved. Reload the saved routine before making changes.":"A rotina mudou em outra aba. Seu texto continua aqui, mas nenhuma ação foi salva. Recarregue a rotina salva antes de fazer alterações.","Not saved. ":"Não foi salvo. ","Not saved in this browser. A page-only copy is available; keep or export it before leaving. Your input has been kept. ":"Não foi salvo neste navegador. A cópia só está disponível nesta página. Guarde-a ou exporte-a antes de sair. Seu texto foi preservado. ","Unavailable command — retained until you remove it":"Comando indisponível: permanece salvo até você removê-lo","Edit custom cue":"Editar comando personalizado","Move up":"Mover para cima","Move down":"Mover para baixo","Remove":"Remover","Remove this cue from your saved routine?":"Remover este comando da sua rotina salva?","Cue removed and saved.":"Comando removido. A rotina foi salva.","Add selected cue":"Adicionar comando selecionado","Choose a function cue first.":"Escolha primeiro um comando de função.","That guide command is already in your routine.":"Esse comando do guia já faz parte da sua rotina.","The routine limit is 50 cues.":"O limite da rotina é de 50 comandos.","Cue added and saved. Choose another cue.":"Comando adicionado e salvo. Você pode escolher outro.","Add custom cue":"Adicionar comando personalizado","Custom cue":"Comando personalizado","Discard unfinished custom cue text?":"Descartar o texto inacabado do comando personalizado?","Apply custom edit":"Salvar alteração do comando","This cue was removed. Your unfinished text is still here; cancel this edit before adding a new cue.":"Este comando foi removido. O texto inacabado continua aqui. Cancele a edição antes de adicionar outro comando.","Enter a custom cue first.":"Digite primeiro um comando personalizado.","Custom edit saved.":"A alteração do comando foi salva.","Custom cue added and saved.":"Comando personalizado adicionado e salvo.","Cancel custom edit":"Cancelar alteração","Done":"Concluir","Archive command corroborated":"Comando confirmado no acervo","Project-recorded":"Registrado pelo projeto","Cancel":"Cancelamento","Close":"Fechamento","Historical function / mode":"Função ou modo histórico","Retrieval":"Recuperação","Short Fix release":"Liberação de Short Fix","Standalone release":"Liberação independente","mode":"modo","activation":"ativação","Saved morning routine is unreadable; it has not been overwritten.":"Não é possível ler a rotina salva. Ela não foi sobrescrita.","Saved local data changed. Reopen the routine or preview the backup again.":"Os dados locais mudaram. Reabra a rotina ou confira o backup novamente.","Saved local data changed. Reopen the routine before saving.":"Os dados locais mudaram. Reabra a rotina antes de salvar.","Morning routine changed in another tab. Reopen it before saving.":"A rotina da manhã mudou em outra aba. Reabra a rotina antes de salvar.","Morning routine exceeds 2 MiB.":"A rotina da manhã excede 2 MiB.","Unsupported or corrupt morning routine. Existing cues have not been replaced.":"A rotina da manhã não é compatível ou está corrompida. Os comandos salvos não foram substituídos.","Changes are only in memory and will be lost when you leave this page. Browser storage is unavailable; saved data in other tabs may differ.":"As alterações estão apenas na memória e serão perdidas ao sair desta página. O armazenamento do navegador está indisponível; outras abas podem ter dados diferentes.","Stored learned settings are unsupported or corrupt. They have not been overwritten. Export any readable records before deliberately resetting.":"As configurações de aprendizado salvas não são compatíveis ou estão corrompidas. Elas não foram sobrescritas. Exporte os registros legíveis antes de redefini-las.","Some stored records are corrupt or unsupported and were not loaded or deleted. Export readable records before resetting.":"Alguns registros salvos estão corrompidos ou são incompatíveis. Não foram carregados nem excluídos. Exporte os registros legíveis antes de redefini-los.","Too many stored records; only the first 500 were loaded. Export before resetting.":"Há registros salvos demais: só os primeiros 500 foram carregados. Exporte os registros antes de redefini-los.","Some personal flags are corrupt or unsupported and were not loaded or deleted.":"Algumas marcações pessoais estão corrompidas ou são incompatíveis. Não foram carregadas nem excluídas.","Saved morning routine is corrupt or unsupported. It has not been overwritten. Export other readable data before deliberately resetting.":"A rotina da manhã salva está corrompida ou é incompatível. Ela não foi sobrescrita. Exporte os outros dados legíveis antes de redefinir a rotina.","Add custom cue now":"Adicionar e salvar comando personalizado"};
const guideTitles={"OCF-AUT-001":"Ação Automática","OCF-BOD-001":"Fluxo Cerebral","OCF-BOD-002":"Circulação","OCF-BOD-003":"Conforto","OCF-BOD-004":"Detox","OCF-BOD-005":"Escolhas Alimentares","OCF-BOD-006":"Fluxo Cardíaco","OCF-BOD-007":"Equilíbrio da Pressão Arterial","OCF-BOD-008":"Prontidão Imunológica","OCF-BOD-009":"Respire Melhor","OCF-BOD-010":"Nutricia","OCF-BOD-011":"Transições Hormonais","OCF-BOD-012":"Desejo Sexual","OCF-BOD-013":"Ajuste Corporal","OCF-BOD-014":"Regeneração","OCF-BOD-015":"Dormência Temporária","OCF-COG-001":"Acesso a Informações","OCF-COG-002":"Cálculo Mental","OCF-COG-003":"Contemplação","OCF-COG-004":"Registro","OCF-COG-005":"Opções","OCF-COG-006":"Lembrança","OCF-COG-007":"Raciocínio Rápido","OCF-COM-001":"Falar com clareza","OCF-EMG-001":"Resposta a lesões","OCF-EMG-002":"Resposta à exposição tóxica","OCF-EMO-001":"Soltar Emoções","OCF-EMO-002":"Descarregar","OCF-EMO-003":"Empatia","OCF-EXP-001":"Manifestar","OCF-EXP-002":"Isolamento","OCF-EXP-003":"Dissolver","OCF-EXP-005":"Espaço livre","OCF-EXP-006":"Intuição","OCF-EXP-007":"Esfera de Energia","OCF-FND-001":"Acesso à Energia","OCF-FND-002":"Foco","OCF-FND-003":"Recarga Rápida","OCF-FND-004":"Relaxe","OCF-FND-005":"Renovação","OCF-FND-006":"Encerrar aplicações","OCF-LIF-001":"Libertar-se de Hábitos","OCF-PRF-001":"Faça Agora","OCF-PRF-002":"Poder Interior","OCF-PRF-003":"Coordenação","OCF-PRF-004":"Passos Leves","OCF-PRF-005":"Molde Seu Dia","OCF-PRF-006":"Força e Rapidez","OCF-SEN-001":"Audição","OCF-SEN-002":"Visão","OCF-SEN-003":"Olfato","OCF-SEN-004":"Paladar","OCF-SEN-005":"Tato","OCF-SLP-001":"Sono restaurador","OCF-SLP-002":"Durma","OCF-SLP-003":"Tema do sonho","OCF-SLP-004":"Compreensão pelo sono","OCF-SLP-005":"Durma com facilidade","OCF-SLP-006":"Mantenha-se acordado"};
const display=value=>l10n[value]||value;
const warning=value=>value&&display(value);
const failure=error=>l10n[error.message]||"Não foi possível salvar a rotina. Recarregue os dados salvos e tente de novo.";
const node=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
const button=(text,parent,action)=>{const b=node('button',text,parent);b.type='button';b.addEventListener('click',action);return b;};
let started=false;
function start(){
 if(started||!window.ocfPrivateLibrary)return;started=true;
 const {store,refresh}=window.ocfPrivateLibrary;
 const list=node('ol',undefined,root);list.className='routine-reading';
 const status=node('p','',root);status.setAttribute('role','status');status.tabIndex=-1;
 const editor=node('details',undefined,root);editor.className='routine-editor';const summary=node('summary',"Editar rotina",editor);
 const body=node('div',undefined,editor);
 let original=null,epoch=null,draft=[],generation=0,busy=false,stale=false,invalidate=()=>{},hasInput=()=>false;
 const say=text=>{status.textContent=[text,warning(store.warning)].filter(Boolean).join(' ');};
 const guideTitle=subject=>guideTitles[subject]||store.subjects[subject].title;
 function describe(row,parent){
  if(row.kind==='custom'){node('p',"Meu comando personalizado",parent).className='routine-meta';return;}
  if(row.kind==='hplus'){const entry=model.historical[row.command],details=node('details',undefined,parent);details.className='routine-provenance';node('summary',`Human Plus original · ${entry.title} · ${display(entry.roleLabel)}`,details);node('p',`${entry.notation} · ${display(entry.evidenceLabel)}. ${entry.reference}`,details).className='routine-meta';const source=node('a',entry.evidence==='archive-command'?"Referência do comando no acervo público":"Registro histórico na revisão fixada do projeto",details);source.href=entry.source;if(entry.evidence==='archive-command'){node('span',' · ',details);const repo=node('a',"Registro histórico na revisão fixada do projeto",details);repo.href=entry.repoSource;}return;}
  const command=model.commands(row.guide).find(c=>c.command===row.command);
  const details=node('details',undefined,parent);details.className='routine-provenance';node('summary',`${guideTitle(row.subject)} · ${command.role==='mode'?"Modo alternativo":"Ativação"} · guia ${row.guide.commit.slice(0,8)}`,details);parent=details;
  node('p',row.command,parent).className='routine-meta';
  node('p',`${row.origin==='learned'?"Guia aprendido salvo":"Guia atual escolhido"} ${row.guide.commit.slice(0,12)} · ${row.guide.locale}. Versão pessoal. O texto importado e a equivalência com o comando da gravação não foram verificados separadamente.`,parent).className='routine-meta';
  const link=node('a',"Instruções atuais",parent);link.href=`../functions/${row.subject}/`;
  node('span',' · ',parent);const source=node('a',"Revisão salva da fonte",parent);source.href=`https://github.com/ocfproject-org/open-consciousness-functions/tree/${row.guide.commit}`;
 }
 function render(){
  const state=store.readRoutine();list.replaceChildren();
  if(!state.rows.length)node('li',"Nenhum comando salvo. Abra Editar rotina para escolher uma função ou adicionar um comando personalizado.",list);
  for(const row of state.rows){const li=node('li',undefined,list);node('p',model.eligible(row,store.subjects)?model.cue(row):"O guia atual não oferece mais este comando. O item salvo foi mantido. Você pode revisá-lo ou removê-lo em Editar rotina.",li).className='routine-cue';describe(row,li);}
  if(store.warning)say('');
  if(!busy&&editor.open&&original&&((store.manualConfig()?.epoch??null)!==epoch||JSON.stringify(state)!==JSON.stringify(original))){stale=true;invalidate();}
 }
 function close(message="Editor da rotina fechado."){if(busy)return;if(hasInput()&&!confirm("Descartar o texto inacabado do comando personalizado? Fechar o editor não desfaz ações já salvas."))return;generation++;editor.open=false;original=null;hasInput=()=>false;summary.focus();say(message);}
 async function open(){
  const turn=++generation;stale=false;hasInput=()=>false;body.replaceChildren();original=store.readRoutine();epoch=store.manualConfig()?.epoch??null;draft=structuredClone(original.rows);
  if(epoch){try{store.routineContext(epoch);}catch(e){node('p',failure(e),body);return;}}
  node('p',"Pesquise comandos de ativação ou modo do OCF e, se quiser, comandos originais do Human Plus. Os favoritos usam o guia atual; as funções aprendidas usam a versão salva. A edição de áudio não determina o texto do comando. As versões importadas não são verificadas separadamente.",body);
  node('p',"Cada ação concluída é salva neste navegador. Use Mover para cima e Mover para baixo para definir a ordem de leitura. O texto personalizado inacabado não é salvo. Nada é adicionado aos Favoritos ou às funções aprendidas.",body);
  node('p',"Os comandos salvos mantêm o idioma original. Consulte o guia traduzido para ver o comando daquela edição.",body);
  const records=await store.read();if(turn!==generation||!editor.open||(store.manualConfig()?.epoch??null)!==epoch)return;
  const choices=[];const seen=new Set();let unsupported=0;
  function offer(subject,guide,origin,group){
   const commands=model.commands(guide);if(!commands.length){unsupported++;return;}
   for(const c of commands){
    const row={id:crypto.randomUUID(),kind:'function',subject,command:c.command,guide:structuredClone(guide),origin};
    if(!model.eligible(row,store.subjects))continue;
    const key=model.choiceKey(row);if(seen.has(key))continue;seen.add(key);choices.push({row,group});
   }
  }
  records.filter(r=>r.subject.startsWith('OCF-')).forEach(r=>offer(r.subject,r.guide,'learned',"Aprendidas — guias salvos"));
  store.readFlags().filter(f=>f.kind==='favorite'&&f.subject.startsWith('OCF-')).forEach(f=>offer(f.subject,store.subjects[f.subject]?.guide,'current',"Funções favoritas — guias atuais"));
  Object.keys(store.subjects).filter(id=>/^OCF-[A-Z]{3}-[0-9]{3}$/.test(id)).sort().forEach(id=>offer(id,store.subjects[id].guide,'current',"Demais funções — guias atuais"));
  for(const [command,entry] of Object.entries(model.historical))choices.push({row:{id:crypto.randomUUID(),kind:'hplus',command,text:entry.text},group:"Human Plus original — comandos históricos"});
  const legacyLabel=node('label',undefined,body),legacy=node('input',undefined,legacyLabel);legacy.type='checkbox';legacyLabel.className='routine-original-choice';legacyLabel.append(document.createTextNode(" Mostrar comandos originais do Human Plus"));
  const coverage=node('details',undefined,body);node('summary',"Comandos originais incluídos",coverage);
  node('p',"Opcional, para comandos que você já aprendeu: 65 comandos históricos de 55 títulos originais. Doze são confirmados individualmente nos campos do acervo público; os outros 53 foram registrados pelo projeto, sem verificação individual no acervo. Os papéis distinguem função ou modo, fechamento, recuperação, liberação de Short Fix, liberação independente e cancelamento. Esses não são comandos das gravações do OCF. A disponibilidade e a equivalência com o áudio não foram verificadas. Apenas Attention/Focus compartilha uma opção existente; as fontes salvas nunca mudam.",coverage);
  const searchLabel=node('label',"Pesquisar comandos de funções",body),search=node('input',undefined,searchLabel);search.type='search';search.maxLength=200;search.placeholder="Nome da função, comando ou tipo";
  const label=node('label',"Escolher um comando de função",body),select=node('select',undefined,label);select.setAttribute('aria-label',"Escolher um comando de função");
  const matches=node('p','',body);matches.setAttribute('role','status');
  const choiceInfo=node('p','',body);choiceInfo.className='routine-choice-info';choiceInfo.setAttribute('role','status');
  const normalize=model.searchText;
  function describeChoice(){const row=select.value===''?null:choices[Number(select.value)]?.row;choiceInfo.textContent=!row?'':row.kind==='hplus'?`${model.historical[row.command].title} — ${row.text}. ${display(model.historical[row.command].roleLabel)}. Human Plus original · ${display(model.historical[row.command].evidenceLabel)}. Impresso: ${model.historical[row.command].notation}`:`${guideTitle(row.subject)} — ${model.cue(row)}. Comando do guia do OCF.`;}
  select.addEventListener('change',describeChoice);
  function showChoices(){
   const previous=select.value,query=normalize(search.value);select.replaceChildren();node('option',"Escolha um comando…",select).value='';let count=0;const groups=new Map();
   choices.forEach(({row,group},i)=>{
    if(draft.some(saved=>model.choiceKey(saved)===model.choiceKey(row)))return;
    const hp=row.kind==='hplus';if(hp&&!legacy.checked)return;
    if(!hp&&legacy.checked&&choices.some(x=>x.row.kind==='hplus'&&model.choiceKey(x.row)===model.choiceKey(row)))return;
    const c=hp?{text:row.text,role:'activation'}:model.commands(row.guide).find(x=>x.command===row.command),title=hp?model.historical[row.command].title:guideTitle(row.subject);
    const entry=hp?model.historical[row.command]:null;
    const terms=normalize(`${title} ${c.text} ${row.subject||''} ${entry?`${entry.notation} ${display(entry.roleLabel)} ${entry.legacyCommand} ${display(entry.evidenceLabel)}`:''}`);
    if(!model.matchesSearch(terms,query))return;
    let parent=groups.get(group);if(!parent){parent=node('optgroup',undefined,select);parent.label=group;groups.set(group,parent);}
    const provenance=hp?`Human Plus original; ${display(entry.roleLabel)}; ${display(entry.evidenceLabel)}`:`OCF ${display(c.role)}; ${row.command}; ${row.origin==='learned'?"versão aprendida salva":"guia atual"} ${row.guide.commit.slice(0,8)}`;
    node('option',`${title} — ${c.text} (${provenance})`,parent).value=String(i);count++;
   });
   if([...select.options].some(option=>option.value===previous))select.value=previous;
   describeChoice();
   matches.textContent=count?`${count} opções de comandos disponíveis. Escolha uma.`:"Nenhum comando corresponde à busca. Tente o nome de uma função ou o texto de ativação.";
  }
  legacy.addEventListener('change',showChoices);search.addEventListener('input',showChoices);showChoices();
  if(unsupported)node('p',"Algumas versões aprendidas não têm um comando de ativação compatível. Nenhum comando foi substituído.",body);
  const draftList=node('ol',undefined,body);draftList.className='routine-draft';
  const editorStatus=node('p',"Os backups privados incluem o texto dos seus comandos. Backups com comandos do Human Plus precisam desta versão do site ou de uma versão mais nova (esquema 5).",body);editorStatus.setAttribute('role','status');editorStatus.tabIndex=-1;
  const reload=button("Recarregar rotina salva",body,()=>{if(busy)return;if(hasInput()&&!confirm("Descartar o texto inacabado e recarregar a rotina salva?"))return;open();});reload.hidden=true;
  invalidate=()=>{editorStatus.textContent="A rotina mudou em outra aba. Seu texto continua aqui, mas nenhuma ação foi salva. Recarregue a rotina salva antes de fazer alterações.";reload.hidden=false;};
  async function commit(candidate,message,onSaved){
   if(busy)return;if(stale){invalidate();editorStatus.focus();return;}
   busy=true;const controls=[...body.querySelectorAll('button,input,select,textarea')].map(n=>[n,n.disabled]);controls.forEach(([n])=>n.disabled=true);
   let applied=false;
   try{
    await store.saveRoutineIntent(candidate,original,epoch);
    original=store.readRoutine();epoch=store.manualConfig()?.epoch??null;draft=structuredClone(original.rows);
    applied=true;render();await refresh();
   }catch(e){editorStatus.textContent="Não foi salvo. "+failure(e)+' '+warning(store.warning);reload.hidden=false;editorStatus.focus();}
   finally{busy=false;controls.forEach(([n,disabled])=>{if(n.isConnected)n.disabled=disabled;});if(applied){draw();if(store.storage){showChoices();editorStatus.textContent=message;onSaved?.();}else{editorStatus.textContent="Não foi salvo neste navegador. A cópia só está disponível nesta página. Guarde-a ou exporte-a antes de sair. Seu texto foi preservado. "+warning(store.warning);editorStatus.focus();}}render();}
  }
  function draw(focusId,action){
   draftList.replaceChildren();draft.forEach((row,index)=>{
    const li=node('li',undefined,draftList);li.dataset.routineId=row.id;
    node('p',row.kind==='custom'?row.text:model.eligible(row,store.subjects)?model.cue(row):"Comando indisponível: permanece salvo até você removê-lo",li).className='routine-cue';
    describe(row,li);
    const actions=node('div',undefined,li);actions.className='routine-actions';
    if(row.kind==='custom')button("Editar comando personalizado",actions,()=>editCustom(row)).setAttribute('aria-label',`Editar comando personalizado ${index+1}`);
    for(const [name,delta] of [["Mover para cima",-1],["Mover para baixo",1]]){
     const b=button(name,actions,()=>{const candidate=structuredClone(draft),target=index+delta;[candidate[index],candidate[target]]=[candidate[target],candidate[index]];commit(candidate,`Movido para a posição ${target+1} e salvo.`,()=>draw(row.id,name));});
     b.disabled=index+delta<0||index+delta>=draft.length;b.setAttribute('aria-label',`${name}: comando ${index+1}`);b.dataset.action=name;
    }
    button("Remover",actions,()=>{if(busy)return;if(!confirm("Remover este comando da sua rotina salva?"))return;commit(draft.filter(x=>x.id!==row.id),"Comando removido. A rotina foi salva.",()=>editorStatus.focus());}).setAttribute('aria-label',`Remover comando ${index+1}`);
   });
   if(focusId){const li=[...draftList.children].find(n=>n.dataset.routineId===focusId);const next=[...li.querySelectorAll('button')].find(b=>b.dataset.action===action&&!b.disabled)||li.querySelector('button:not(:disabled)');next?.focus();}
  }
  const add=button("Adicionar comando selecionado",body,()=>{
   if(select.value===''){editorStatus.textContent="Escolha primeiro um comando de função.";select.focus();return;}
   const row=choices[Number(select.value)]?.row;if(!row)return;
   if(draft.some(x=>model.choiceKey(x)===model.choiceKey(row))){editorStatus.textContent="Esse comando do guia já faz parte da sua rotina.";return;}
   if(draft.length>=model.MAX){editorStatus.textContent="O limite da rotina é de 50 comandos.";return;}
   commit([...draft,{...structuredClone(row),id:crypto.randomUUID()}],"Comando adicionado e salvo. Você pode escolher outro.",()=>{search.value='';select.value='';showChoices();search.focus();});
  });
  body.insertBefore(add,draftList);
  const customAdd=button("Adicionar comando personalizado",body,()=>editCustom(null));
  const custom=node('div',undefined,body);custom.className='routine-custom-editor';custom.hidden=true;
  const customLabel=node('label',"Comando personalizado",custom),text=node('textarea',undefined,customLabel);text.maxLength=500;
  let editing=null,initialText='';
  hasInput=()=>!custom.hidden&&text.value!==initialText;
  function editCustom(row){
   if(busy)return;if(hasInput()&&!confirm("Descartar o texto inacabado do comando personalizado?"))return;
   editing=row;initialText=row?.text||'';text.value=initialText;custom.hidden=false;apply.textContent=row?"Salvar alteração do comando":"Adicionar e salvar comando personalizado";text.focus();
  }
  const customActions=node('div',undefined,custom);customActions.className='routine-actions';
  const apply=button("Adicionar e salvar comando personalizado",customActions,()=>{
   if(editing&&!draft.some(row=>row.id===editing.id)){editorStatus.textContent="Este comando foi removido. O texto inacabado continua aqui. Cancele a edição antes de adicionar outro comando.";editorStatus.focus();return;}
   if(!text.value.trim()){editorStatus.textContent="Digite primeiro um comando personalizado.";text.focus();return;}
   if(!editing&&draft.length>=model.MAX){editorStatus.textContent="O limite da rotina é de 50 comandos.";return;}
   const row=editing?{...editing,text:text.value}:{id:crypto.randomUUID(),kind:'custom',text:text.value};
   const candidate=editing?draft.map(x=>x.id===editing.id?row:x):[...draft,row];
   commit(candidate,editing?"A alteração do comando foi salva.":"Comando personalizado adicionado e salvo.",()=>{initialText=text.value;custom.hidden=true;customAdd.focus();});
  });
  button("Cancelar alteração",customActions,()=>{if(hasInput()&&!confirm("Descartar o texto inacabado do comando personalizado?"))return;custom.hidden=true;customAdd.focus();});
  button("Concluir",body,()=>close());draw();

 }
 summary.addEventListener('click',event=>{if(editor.open){event.preventDefault();close();}});
 editor.addEventListener('toggle',()=>{list.hidden=editor.open;if(editor.open)open();else{generation++;original=null;}});
 editor.addEventListener('keydown',event=>{if(event.key==='Escape'&&!busy){event.preventDefault();close();}});
 document.addEventListener('ocf-private-library-change',render);
 for(const event of ['pageshow','popstate'])window.addEventListener(event,()=>{if(editor.open)close();render();});render();
}
document.addEventListener('ocf-private-library-ready',start);start();
})();
