/* Voluntary local reading list. Saved guide cues are not recording claims. */
(()=>{
'use strict';const root=document.querySelector('[data-morning-routine]');if(!root)return;
const model=window.ocfMorningState;
const l10n={"Edit routine":"Editar rutina","My own cue":"Mi comando personal","Public archive command reference":"Referencia del comando en el archivo público","Pinned project legacy record":"Referencia histórica con revisión fija del proyecto","Alternate mode":"Modo alternativo","Activation":"Activación","Saved learned guide":"Guía aprendida guardada","Chosen current guide":"Guía actual elegida","Current instructions":"Instrucciones actuales","Saved source revision":"Revisión de la fuente guardada","No cues saved. Open Edit routine to choose functions or add your own cue.":"No hay comandos guardados. Abre Editar rutina para elegir una función o añadir un comando propio.","This command is no longer supported in the current guide. Its saved entry is retained; review or remove it in Edit routine.":"La guía actual ya no admite este comando. Su entrada guardada se conserva. Puedes revisarla o eliminarla en Editar rutina.","Routine editor closed.":"Editor de rutina cerrado.","Discard unfinished custom cue text? Closing does not undo completed actions.":"¿Descartar el texto sin terminar del comando personalizado? Cerrar el editor no deshace las acciones ya guardadas.","Search OCF activation/mode cues and optional original Human Plus cues. Favorites use the current guide; Learned choices use the saved guide snapshot. Audio edition does not determine cue text. Imported snapshots are not independently verified.":"Busca comandos de activación o de modo de OCF y, si quieres, los comandos originales de Human Plus. Los favoritos usan la guía actual; las funciones aprendidas usan su versión guardada. La edición de audio no determina el texto del comando. Las versiones importadas no se verifican por separado.","Each completed action saves in this browser. Use Move up and Move down to choose the reading order. Unfinished custom text is not saved. Nothing is added to Favorites or Learned.":"Cada acción completada se guarda en este navegador. Usa Subir y Bajar para ordenar la lectura. El texto personalizado sin terminar no se guarda. No se añade nada a Favoritos ni a Aprendidas.","Learned — saved guides":"Aprendidas — guías guardadas","Favorite functions — current guides":"Funciones favoritas — guías actuales","All other functions — current guides":"Otras funciones — guías actuales","Original Human Plus — historical cues":"Human Plus original — comandos históricos"," Show original Human Plus cues":" Mostrar los comandos originales de Human Plus","Original cue coverage":"Comandos originales incluidos","Optional, for cues you already learned: 65 historical cues across 55 original titles. Twelve command wordings are individually corroborated in public archive command fields; the other 53 are project-recorded, not individually archive-verified. Roles distinguish function/mode cues, Close, Retrieval, Short Fix release, standalone Release and Cancel. These are not OCF recording cues. Availability and audio equivalence are not verified. Only Attention/Focus shares an existing choice; saved sources never change.":"Opcional, para los comandos que ya aprendiste: 65 comandos históricos de 55 títulos originales. Doce están corroborados individualmente en los campos del archivo público; el proyecto registró los otros 53 sin verificarlos allí de forma individual. Se distinguen los comandos de función o modo, cierre, recuperación, liberación de Short Fix, liberación independiente y cancelación. No son comandos de las grabaciones de OCF. La disponibilidad y la equivalencia con el audio no se han verificado. Solo Attention/Focus comparte una opción existente; las fuentes guardadas nunca cambian.","Search function cues":"Buscar comandos de funciones","Function name, cue or role":"Nombre de la función, comando o tipo","Choose a function cue":"Elegir un comando de función","Choose explicitly…":"Elige un comando…","learned snapshot":"versión aprendida guardada","current guide":"guía actual","No eligible cues match. Try a function name or activation wording.":"No hay comandos que coincidan. Prueba con el nombre de una función o el texto de activación.","Some learned snapshots have no supported activation command. No replacement cue has been substituted.":"Algunas versiones aprendidas no tienen un comando de activación compatible. No se ha sustituido ninguno.","Private backups include your cue text. Backups containing Human Plus cues need this version of the site or newer (schema 5).":"Las copias de seguridad privadas incluyen el texto de tus comandos. Las que contienen comandos de Human Plus requieren esta versión del sitio o una posterior (esquema 5).","Reload saved routine":"Volver a cargar la rutina guardada","Discard unfinished custom cue text and reload the saved routine?":"¿Descartar el texto sin terminar y volver a cargar la rutina guardada?","Routine changed in another tab. Your input is kept here, but no action was saved. Reload the saved routine before making changes.":"La rutina cambió en otra pestaña. Tu texto sigue aquí, pero no se guardó ninguna acción. Vuelve a cargar la rutina guardada antes de hacer cambios.","Not saved. ":"No se guardó. ","Not saved in this browser. A page-only copy is available; keep or export it before leaving. Your input has been kept. ":"No se guardó en este navegador. La copia solo está disponible en esta página. Consérvala o expórtala antes de salir. Se ha conservado tu texto. ","Unavailable command — retained until you remove it":"Comando no disponible: se conserva hasta que lo elimines","Edit custom cue":"Editar comando personalizado","Move up":"Subir","Move down":"Bajar","Remove":"Eliminar","Remove this cue from your saved routine?":"¿Eliminar este comando de tu rutina guardada?","Cue removed and saved.":"Comando eliminado. Se guardó la rutina.","Add selected cue":"Añadir comando seleccionado","Choose a function cue first.":"Elige primero un comando de función.","That guide command is already in your routine.":"El comando de esa guía ya está en tu rutina.","The routine limit is 50 cues.":"El límite de la rutina es de 50 comandos.","Cue added and saved. Choose another cue.":"Comando añadido y guardado. Puedes elegir otro.","Add custom cue":"Añadir comando personalizado","Custom cue":"Comando personalizado","Discard unfinished custom cue text?":"¿Descartar el texto sin terminar del comando personalizado?","Apply custom edit":"Guardar cambio del comando","This cue was removed. Your unfinished text is still here; cancel this edit before adding a new cue.":"Este comando se eliminó. El texto sin terminar sigue aquí; cancela la edición antes de añadir otro comando.","Enter a custom cue first.":"Escribe primero un comando personalizado.","Custom edit saved.":"Cambio del comando guardado.","Custom cue added and saved.":"Comando personalizado añadido y guardado.","Cancel custom edit":"Cancelar edición","Done":"Listo","Archive command corroborated":"Comando corroborado en el archivo","Project-recorded":"Registrado por el proyecto","Cancel":"Cancelación","Close":"Cierre","Historical function / mode":"Función o modo histórico","Retrieval":"Recuperación","Short Fix release":"Liberación de Short Fix","Standalone release":"Liberación independiente","mode":"modo","activation":"activación","Saved morning routine is unreadable; it has not been overwritten.":"No se puede leer la rutina guardada; no se ha sobrescrito.","Saved local data changed. Reopen the routine or preview the backup again.":"Los datos locales cambiaron. Vuelve a abrir la rutina o vuelve a revisar la copia de seguridad.","Saved local data changed. Reopen the routine before saving.":"Los datos locales cambiaron. Vuelve a abrir la rutina antes de guardar.","Morning routine changed in another tab. Reopen it before saving.":"La rutina de la mañana cambió en otra pestaña. Vuelve a abrirla antes de guardar.","Morning routine exceeds 2 MiB.":"La rutina de la mañana supera los 2 MiB.","Unsupported or corrupt morning routine. Existing cues have not been replaced.":"La rutina de la mañana no es compatible o está dañada. Los comandos guardados no se han sustituido.","Changes are only in memory and will be lost when you leave this page. Browser storage is unavailable; saved data in other tabs may differ.":"Los cambios están solo en memoria y se perderán al salir de esta página. El almacenamiento del navegador no está disponible; puede haber datos distintos en otras pestañas.","Stored learned settings are unsupported or corrupt. They have not been overwritten. Export any readable records before deliberately resetting.":"Los ajustes de aprendizaje guardados no son compatibles o están dañados. No se han sobrescrito. Exporta los registros legibles antes de restablecerlos.","Some stored records are corrupt or unsupported and were not loaded or deleted. Export readable records before resetting.":"Algunos registros guardados están dañados o no son compatibles. No se cargaron ni se eliminaron. Exporta los registros legibles antes de restablecerlos.","Too many stored records; only the first 500 were loaded. Export before resetting.":"Hay demasiados registros guardados: solo se cargaron los primeros 500. Exporta los registros antes de restablecerlos.","Some personal flags are corrupt or unsupported and were not loaded or deleted.":"Algunas marcas personales están dañadas o no son compatibles. No se cargaron ni se eliminaron.","Saved morning routine is corrupt or unsupported. It has not been overwritten. Export other readable data before deliberately resetting.":"La rutina de la mañana guardada está dañada o no es compatible. No se ha sobrescrito. Exporta los demás datos legibles antes de restablecerla.","Add custom cue now":"Añadir y guardar comando personalizado"};
const guideTitles={"OCF-AUT-001":"Acción automática","OCF-BOD-001":"Flujo Cerebral","OCF-BOD-002":"Circulación","OCF-BOD-003":"Alivio","OCF-BOD-004":"Detox","OCF-BOD-005":"Elecciones de Apetito","OCF-BOD-006":"Flujo Cardíaco","OCF-BOD-007":"Equilibrio de la Presión Arterial","OCF-BOD-008":"Preparación Inmunitaria","OCF-BOD-009":"Respira Mejor","OCF-BOD-010":"Nutricia","OCF-BOD-011":"Transiciones Hormonales","OCF-BOD-012":"Deseo Sexual","OCF-BOD-013":"Puesta a Punto del Cuerpo","OCF-BOD-014":"Regeneración","OCF-BOD-015":"Adormecimiento Temporal","OCF-COG-001":"Acceso a la información","OCF-COG-002":"Cálculo mental","OCF-COG-003":"Contemplación","OCF-COG-004":"Grabar en la memoria","OCF-COG-005":"Opciones","OCF-COG-006":"Recordar","OCF-COG-007":"Pensamiento ágil","OCF-COM-001":"Hablar con claridad","OCF-EMG-001":"Respuesta ante lesiones","OCF-EMG-002":"Respuesta ante una exposición tóxica","OCF-EMO-001":"Dejar ir","OCF-EMO-002":"Descarga mental","OCF-EMO-003":"Conectar con empatía","OCF-EXP-001":"Manifestación","OCF-EXP-002":"Aislamiento","OCF-EXP-003":"Disolver","OCF-EXP-005":"Zona Despejada","OCF-EXP-006":"Intuición","OCF-EXP-007":"Esfera de Energía","OCF-FND-001":"Acceso a la energía","OCF-FND-002":"Concentración","OCF-FND-003":"Recarga rápida","OCF-FND-004":"Relajación","OCF-FND-005":"Restablecer","OCF-FND-006":"Finalizar","OCF-LIF-001":"Libérate de un hábito","OCF-PRF-001":"Pasa a la acción","OCF-PRF-002":"Poder interior","OCF-PRF-003":"Coordinación","OCF-PRF-004":"Paso ligero","OCF-PRF-005":"Dale forma a tu día","OCF-PRF-006":"Fuerza y rapidez","OCF-SEN-001":"Audición","OCF-SEN-002":"Visión","OCF-SEN-003":"Olfato","OCF-SEN-004":"Gusto","OCF-SEN-005":"Tacto","OCF-SLP-001":"Sueño reparador","OCF-SLP-002":"Dormir","OCF-SLP-003":"Tema del sueño","OCF-SLP-004":"Comprensión a través del sueño","OCF-SLP-005":"Dormir con facilidad","OCF-SLP-006":"Mantenerse despierto"};
const display=value=>l10n[value]||value;
const warning=value=>value&&display(value);
const failure=error=>l10n[error.message]||"No se pudo guardar la rutina. Vuelve a cargar los datos guardados e inténtalo de nuevo.";
const node=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
const button=(text,parent,action)=>{const b=node('button',text,parent);b.type='button';b.addEventListener('click',action);return b;};
let started=false;
function start(){
 if(started||!window.ocfPrivateLibrary)return;started=true;
 const {store,refresh}=window.ocfPrivateLibrary;
 const list=node('ol',undefined,root);list.className='routine-reading';
 const status=node('p','',root);status.setAttribute('role','status');status.tabIndex=-1;
 const editor=node('details',undefined,root);editor.className='routine-editor';const summary=node('summary',"Editar rutina",editor);
 const body=node('div',undefined,editor);
 let original=null,epoch=null,draft=[],generation=0,busy=false,stale=false,invalidate=()=>{},hasInput=()=>false;
 const say=text=>{status.textContent=[text,warning(store.warning)].filter(Boolean).join(' ');};
 const guideTitle=subject=>guideTitles[subject]||store.subjects[subject].title;
 function describe(row,parent){
  if(row.kind==='custom'){node('p',"Mi comando personal",parent).className='routine-meta';return;}
  if(row.kind==='hplus'){const entry=model.historical[row.command],details=node('details',undefined,parent);details.className='routine-provenance';node('summary',`Human Plus original · ${entry.title} · ${display(entry.roleLabel)}`,details);node('p',`${entry.notation} · ${display(entry.evidenceLabel)}. ${entry.reference}`,details).className='routine-meta';const source=node('a',entry.evidence==='archive-command'?"Referencia del comando en el archivo público":"Referencia histórica con revisión fija del proyecto",details);source.href=entry.source;if(entry.evidence==='archive-command'){node('span',' · ',details);const repo=node('a',"Referencia histórica con revisión fija del proyecto",details);repo.href=entry.repoSource;}return;}
  const command=model.commands(row.guide).find(c=>c.command===row.command);
  const details=node('details',undefined,parent);details.className='routine-provenance';node('summary',`${guideTitle(row.subject)} · ${command.role==='mode'?"Modo alternativo":"Activación"} · guía ${row.guide.commit.slice(0,8)}`,details);parent=details;
  node('p',row.command,parent).className='routine-meta';
  node('p',`${row.origin==='learned'?"Guía aprendida guardada":"Guía actual elegida"} ${row.guide.commit.slice(0,12)} · ${row.guide.locale}. Versión personal. No se ha verificado por separado el texto importado ni su equivalencia con el comando de la grabación.`,parent).className='routine-meta';
  const link=node('a',"Instrucciones actuales",parent);link.href=`../functions/${row.subject}/`;
  node('span',' · ',parent);const source=node('a',"Revisión de la fuente guardada",parent);source.href=`https://github.com/ocfproject-org/open-consciousness-functions/tree/${row.guide.commit}`;
 }
 function render(){
  const state=store.readRoutine();list.replaceChildren();
  if(!state.rows.length)node('li',"No hay comandos guardados. Abre Editar rutina para elegir una función o añadir un comando propio.",list);
  for(const row of state.rows){const li=node('li',undefined,list);node('p',model.eligible(row,store.subjects)?model.cue(row):"La guía actual ya no admite este comando. Su entrada guardada se conserva. Puedes revisarla o eliminarla en Editar rutina.",li).className='routine-cue';describe(row,li);}
  if(store.warning)say('');
  if(!busy&&editor.open&&original&&((store.manualConfig()?.epoch??null)!==epoch||JSON.stringify(state)!==JSON.stringify(original))){stale=true;invalidate();}
 }
 function close(message="Editor de rutina cerrado."){if(busy)return;if(hasInput()&&!confirm("¿Descartar el texto sin terminar del comando personalizado? Cerrar el editor no deshace las acciones ya guardadas."))return;generation++;editor.open=false;original=null;hasInput=()=>false;summary.focus();say(message);}
 async function open(){
  const turn=++generation;stale=false;hasInput=()=>false;body.replaceChildren();original=store.readRoutine();epoch=store.manualConfig()?.epoch??null;draft=structuredClone(original.rows);
  if(epoch){try{store.routineContext(epoch);}catch(e){node('p',failure(e),body);return;}}
  node('p',"Busca comandos de activación o de modo de OCF y, si quieres, los comandos originales de Human Plus. Los favoritos usan la guía actual; las funciones aprendidas usan su versión guardada. La edición de audio no determina el texto del comando. Las versiones importadas no se verifican por separado.",body);
  node('p',"Cada acción completada se guarda en este navegador. Usa Subir y Bajar para ordenar la lectura. El texto personalizado sin terminar no se guarda. No se añade nada a Favoritos ni a Aprendidas.",body);
  node('p',"Los comandos guardados conservan su idioma original. Consulta la guía traducida para ver el comando de esa edición.",body);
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
  records.filter(r=>r.subject.startsWith('OCF-')).forEach(r=>offer(r.subject,r.guide,'learned',"Aprendidas — guías guardadas"));
  store.readFlags().filter(f=>f.kind==='favorite'&&f.subject.startsWith('OCF-')).forEach(f=>offer(f.subject,store.subjects[f.subject]?.guide,'current',"Funciones favoritas — guías actuales"));
  Object.keys(store.subjects).filter(id=>/^OCF-[A-Z]{3}-[0-9]{3}$/.test(id)).sort().forEach(id=>offer(id,store.subjects[id].guide,'current',"Otras funciones — guías actuales"));
  for(const [command,entry] of Object.entries(model.historical))choices.push({row:{id:crypto.randomUUID(),kind:'hplus',command,text:entry.text},group:"Human Plus original — comandos históricos"});
  const legacyLabel=node('label',undefined,body),legacy=node('input',undefined,legacyLabel);legacy.type='checkbox';legacyLabel.className='routine-original-choice';legacyLabel.append(document.createTextNode(" Mostrar los comandos originales de Human Plus"));
  const coverage=node('details',undefined,body);node('summary',"Comandos originales incluidos",coverage);
  node('p',"Opcional, para los comandos que ya aprendiste: 65 comandos históricos de 55 títulos originales. Doce están corroborados individualmente en los campos del archivo público; el proyecto registró los otros 53 sin verificarlos allí de forma individual. Se distinguen los comandos de función o modo, cierre, recuperación, liberación de Short Fix, liberación independiente y cancelación. No son comandos de las grabaciones de OCF. La disponibilidad y la equivalencia con el audio no se han verificado. Solo Attention/Focus comparte una opción existente; las fuentes guardadas nunca cambian.",coverage);
  const searchLabel=node('label',"Buscar comandos de funciones",body),search=node('input',undefined,searchLabel);search.type='search';search.maxLength=200;search.placeholder="Nombre de la función, comando o tipo";
  const label=node('label',"Elegir un comando de función",body),select=node('select',undefined,label);select.setAttribute('aria-label',"Elegir un comando de función");
  const matches=node('p','',body);matches.setAttribute('role','status');
  const choiceInfo=node('p','',body);choiceInfo.className='routine-choice-info';choiceInfo.setAttribute('role','status');
  const normalize=model.searchText;
  function describeChoice(){const row=select.value===''?null:choices[Number(select.value)]?.row;choiceInfo.textContent=!row?'':row.kind==='hplus'?`${model.historical[row.command].title} — ${row.text}. ${display(model.historical[row.command].roleLabel)}. Human Plus original · ${display(model.historical[row.command].evidenceLabel)}. Impreso: ${model.historical[row.command].notation}`:`${guideTitle(row.subject)} — ${model.cue(row)}. Comando de la guía de OCF.`;}
  select.addEventListener('change',describeChoice);
  function showChoices(){
   const previous=select.value,query=normalize(search.value);select.replaceChildren();node('option',"Elige un comando…",select).value='';let count=0;const groups=new Map();
   choices.forEach(({row,group},i)=>{
    if(draft.some(saved=>model.choiceKey(saved)===model.choiceKey(row)))return;
    const hp=row.kind==='hplus';if(hp&&!legacy.checked)return;
    if(!hp&&legacy.checked&&choices.some(x=>x.row.kind==='hplus'&&model.choiceKey(x.row)===model.choiceKey(row)))return;
    const c=hp?{text:row.text,role:'activation'}:model.commands(row.guide).find(x=>x.command===row.command),title=hp?model.historical[row.command].title:guideTitle(row.subject);
    const entry=hp?model.historical[row.command]:null;
    const terms=normalize(`${title} ${c.text} ${row.subject||''} ${entry?`${entry.notation} ${display(entry.roleLabel)} ${entry.legacyCommand} ${display(entry.evidenceLabel)}`:''}`);
    if(!model.matchesSearch(terms,query))return;
    let parent=groups.get(group);if(!parent){parent=node('optgroup',undefined,select);parent.label=group;groups.set(group,parent);}
    const provenance=hp?`Human Plus original; ${display(entry.roleLabel)}; ${display(entry.evidenceLabel)}`:`OCF ${display(c.role)}; ${row.command}; ${row.origin==='learned'?"versión aprendida guardada":"guía actual"} ${row.guide.commit.slice(0,8)}`;
    node('option',`${title} — ${c.text} (${provenance})`,parent).value=String(i);count++;
   });
   if([...select.options].some(option=>option.value===previous))select.value=previous;
   describeChoice();
   matches.textContent=count?`${count} opciones de comandos disponibles. Elige una.`:"No hay comandos que coincidan. Prueba con el nombre de una función o el texto de activación.";
  }
  legacy.addEventListener('change',showChoices);search.addEventListener('input',showChoices);showChoices();
  if(unsupported)node('p',"Algunas versiones aprendidas no tienen un comando de activación compatible. No se ha sustituido ninguno.",body);
  const draftList=node('ol',undefined,body);draftList.className='routine-draft';
  const editorStatus=node('p',"Las copias de seguridad privadas incluyen el texto de tus comandos. Las que contienen comandos de Human Plus requieren esta versión del sitio o una posterior (esquema 5).",body);editorStatus.setAttribute('role','status');editorStatus.tabIndex=-1;
  const reload=button("Volver a cargar la rutina guardada",body,()=>{if(busy)return;if(hasInput()&&!confirm("¿Descartar el texto sin terminar y volver a cargar la rutina guardada?"))return;open();});reload.hidden=true;
  invalidate=()=>{editorStatus.textContent="La rutina cambió en otra pestaña. Tu texto sigue aquí, pero no se guardó ninguna acción. Vuelve a cargar la rutina guardada antes de hacer cambios.";reload.hidden=false;};
  async function commit(candidate,message,onSaved){
   if(busy)return;if(stale){invalidate();editorStatus.focus();return;}
   busy=true;const controls=[...body.querySelectorAll('button,input,select,textarea')].map(n=>[n,n.disabled]);controls.forEach(([n])=>n.disabled=true);
   let applied=false;
   try{
    await store.saveRoutineIntent(candidate,original,epoch);
    original=store.readRoutine();epoch=store.manualConfig()?.epoch??null;draft=structuredClone(original.rows);
    applied=true;render();await refresh();
   }catch(e){editorStatus.textContent="No se guardó. "+failure(e)+' '+warning(store.warning);reload.hidden=false;editorStatus.focus();}
   finally{busy=false;controls.forEach(([n,disabled])=>{if(n.isConnected)n.disabled=disabled;});if(applied){draw();if(store.storage){showChoices();editorStatus.textContent=message;onSaved?.();}else{editorStatus.textContent="No se guardó en este navegador. La copia solo está disponible en esta página. Consérvala o expórtala antes de salir. Se ha conservado tu texto. "+warning(store.warning);editorStatus.focus();}}render();}
  }
  function draw(focusId,action){
   draftList.replaceChildren();draft.forEach((row,index)=>{
    const li=node('li',undefined,draftList);li.dataset.routineId=row.id;
    node('p',row.kind==='custom'?row.text:model.eligible(row,store.subjects)?model.cue(row):"Comando no disponible: se conserva hasta que lo elimines",li).className='routine-cue';
    describe(row,li);
    const actions=node('div',undefined,li);actions.className='routine-actions';
    if(row.kind==='custom')button("Editar comando personalizado",actions,()=>editCustom(row)).setAttribute('aria-label',`Editar comando personalizado ${index+1}`);
    for(const [name,delta] of [["Subir",-1],["Bajar",1]]){
     const b=button(name,actions,()=>{const candidate=structuredClone(draft),target=index+delta;[candidate[index],candidate[target]]=[candidate[target],candidate[index]];commit(candidate,`Movido a la posición ${target+1} y guardado.`,()=>draw(row.id,name));});
     b.disabled=index+delta<0||index+delta>=draft.length;b.setAttribute('aria-label',`${name}: comando ${index+1}`);b.dataset.action=name;
    }
    button("Eliminar",actions,()=>{if(busy)return;if(!confirm("¿Eliminar este comando de tu rutina guardada?"))return;commit(draft.filter(x=>x.id!==row.id),"Comando eliminado. Se guardó la rutina.",()=>editorStatus.focus());}).setAttribute('aria-label',`Eliminar comando ${index+1}`);
   });
   if(focusId){const li=[...draftList.children].find(n=>n.dataset.routineId===focusId);const next=[...li.querySelectorAll('button')].find(b=>b.dataset.action===action&&!b.disabled)||li.querySelector('button:not(:disabled)');next?.focus();}
  }
  const add=button("Añadir comando seleccionado",body,()=>{
   if(select.value===''){editorStatus.textContent="Elige primero un comando de función.";select.focus();return;}
   const row=choices[Number(select.value)]?.row;if(!row)return;
   if(draft.some(x=>model.choiceKey(x)===model.choiceKey(row))){editorStatus.textContent="El comando de esa guía ya está en tu rutina.";return;}
   if(draft.length>=model.MAX){editorStatus.textContent="El límite de la rutina es de 50 comandos.";return;}
   commit([...draft,{...structuredClone(row),id:crypto.randomUUID()}],"Comando añadido y guardado. Puedes elegir otro.",()=>{search.value='';select.value='';showChoices();search.focus();});
  });
  body.insertBefore(add,draftList);
  const customAdd=button("Añadir comando personalizado",body,()=>editCustom(null));
  const custom=node('div',undefined,body);custom.className='routine-custom-editor';custom.hidden=true;
  const customLabel=node('label',"Comando personalizado",custom),text=node('textarea',undefined,customLabel);text.maxLength=500;
  let editing=null,initialText='';
  hasInput=()=>!custom.hidden&&text.value!==initialText;
  function editCustom(row){
   if(busy)return;if(hasInput()&&!confirm("¿Descartar el texto sin terminar del comando personalizado?"))return;
   editing=row;initialText=row?.text||'';text.value=initialText;custom.hidden=false;apply.textContent=row?"Guardar cambio del comando":"Añadir y guardar comando personalizado";text.focus();
  }
  const customActions=node('div',undefined,custom);customActions.className='routine-actions';
  const apply=button("Añadir y guardar comando personalizado",customActions,()=>{
   if(editing&&!draft.some(row=>row.id===editing.id)){editorStatus.textContent="Este comando se eliminó. El texto sin terminar sigue aquí; cancela la edición antes de añadir otro comando.";editorStatus.focus();return;}
   if(!text.value.trim()){editorStatus.textContent="Escribe primero un comando personalizado.";text.focus();return;}
   if(!editing&&draft.length>=model.MAX){editorStatus.textContent="El límite de la rutina es de 50 comandos.";return;}
   const row=editing?{...editing,text:text.value}:{id:crypto.randomUUID(),kind:'custom',text:text.value};
   const candidate=editing?draft.map(x=>x.id===editing.id?row:x):[...draft,row];
   commit(candidate,editing?"Cambio del comando guardado.":"Comando personalizado añadido y guardado.",()=>{initialText=text.value;custom.hidden=true;customAdd.focus();});
  });
  button("Cancelar edición",customActions,()=>{if(hasInput()&&!confirm("¿Descartar el texto sin terminar del comando personalizado?"))return;custom.hidden=true;customAdd.focus();});
  button("Listo",body,()=>close());draw();

 }
 summary.addEventListener('click',event=>{if(editor.open){event.preventDefault();close();}});
 editor.addEventListener('toggle',()=>{list.hidden=editor.open;if(editor.open)open();else{generation++;original=null;}});
 editor.addEventListener('keydown',event=>{if(event.key==='Escape'&&!busy){event.preventDefault();close();}});
 document.addEventListener('ocf-private-library-change',render);
 for(const event of ['pageshow','popstate'])window.addEventListener(event,()=>{if(editor.open)close();render();});render();
}
document.addEventListener('ocf-private-library-ready',start);start();
})();
