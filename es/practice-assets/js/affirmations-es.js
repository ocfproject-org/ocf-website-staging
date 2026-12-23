/* Device-local optional reflection; no requests, personal URLs or automatic actions. */
(() => {
  'use strict';
  const root=document.querySelector('[data-affirmations-view]'); if(!root)return;
  const model=window.ocfAffirmationsState, data=model?.data;
  // Localized display only: never substitute English or rewrite saved IDs.
  const pack=window.ocfStagedSpanishAffirmations;
  let displayLines, categories;
  try {
    if(!data || !pack || document.documentElement.lang!=='es' || pack.locale!=='es' ||
       pack.status!=='draft-not-enabled' || !Array.isArray(pack.lines) ||
       pack.lines.length!==data.lines.length) throw Error('Invalid localized affirmation overlay.');
    const keys=Object.keys(data.categories);
    if (!pack.categories || Object.keys(pack.categories).length!==keys.length ||
        keys.some(key=>!Object.hasOwn(pack.categories,key) ||
          typeof pack.categories[key]!=='string' || !pack.categories[key].trim()))
      throw Error('Invalid affirmation category display labels.');
    categories=pack.categories;
    displayLines=data.lines.map((row,i)=>{
      const local=pack.lines[i];
      if(!local || local.id!==row.id || local.category!==row.category ||
         local.archived!==row.archived || local.subtopic!==row.subtopic || typeof local.text!=='string' ||
         !local.text.trim() || local.text.length>1000 || /[\u0000-\u001f\u007f]/u.test(local.text))
        throw Error('Invalid localized affirmation display row.');
      return {...row,text:local.text};
    });
  } catch (_) {
    root.querySelector('[data-affirmation-status]').textContent='No se pudieron cargar las afirmaciones en español. Los datos guardados no se han modificado.';
    return;
  }

  const searchKey=value=>{
    const lower=value.toLocaleLowerCase('es').normalize('NFC');
    const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'');
    return lower.split('ñ').map(fold).join('ñ');
  };
  const node=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
  const button=(text,parent,action)=>{const b=node('button',text,parent);b.type='button';b.addEventListener('click',action);return b;};
  let started=false;
  function start() {
    if(started||!window.ocfPrivateLibrary)return; started=true;
    const {store,refresh:refreshPrivate}=window.ocfPrivateLibrary;
    const morning=root.dataset.affirmationsView==='morning';
    const list=root.querySelector('[data-affirmation-list]'), status=root.querySelector('[data-affirmation-status]'), count=root.querySelector('[data-affirmation-count]');
    count.setAttribute('role','status');count.tabIndex=-1;
    const PAGE=50;let visible=PAGE;
    const more=button('Mostrar 50 afirmaciones más',list.parentElement,()=>{const before=visible;visible+=PAGE;render();const next=list.children[before]?.querySelector('.affirmation-text');if(next){next.tabIndex=-1;next.focus({preventScroll:true});}else status.focus();});more.hidden=true;list.after(more);
    const search=root.querySelector('[data-affirmation-search]'), category=root.querySelector('[data-affirmation-category]');
    let collection=null, collectionHelp=null;
    if(!morning && data.lines.some(item=>item.archived)){
      const label=node('label','Colección',category.parentElement.parentElement);collection=node('select',undefined,label);collection.setAttribute('aria-label','Colección');
      for(const [value,text] of [['public','Solo la biblioteca pública'],['current','Biblioteca actual y mis afirmaciones'],['archive','Afirmaciones archivadas e iniciales'],['custom','Mis afirmaciones'],['all','Todas, incluidas las archivadas']])node('option',text,collection).value=value;
      collectionHelp=node('p','Las afirmaciones iniciales siguen disponibles aquí y en tus favoritas.',root.querySelector('[data-affirmation-controls]'));collectionHelp.className='affirmation-help';collectionHelp.hidden=true;
    }
    // The URL may select an existing public category ID only. Never write
    // private search text, lines, favorites or draft state to a URL.
    const categoryFromUrl=()=>{
      const slug=new URLSearchParams(location.search).get('category');
      if(category) category.value=slug && Object.hasOwn(data.categories,slug) ? slug : '';
    };
    const add=root.querySelector('[data-affirmation-add]');
    let managing=false;
    if(morning){
      list.id='morning-affirmations';add.hidden=true;
      const manage=button('Administrar favoritos',add.parentElement,()=>{managing=!managing;add.hidden=!managing;manage.textContent=managing?'Terminar de administrar favoritos':'Administrar favoritos';manage.setAttribute('aria-expanded',String(managing));render();});
      manage.setAttribute('aria-expanded','false');manage.setAttribute('aria-controls',list.id);add.before(manage);
    }

    const dialog=node('dialog',undefined,document.body);dialog.className='affirmation-dialog';dialog.setAttribute('aria-labelledby','affirmation-editor-title');
    const form=node('form',undefined,dialog), title=node('h2','Añadir mi propia afirmación',form);title.id='affirmation-editor-title';
    const label=node('label','Mi afirmación (hasta 500 caracteres)',form), text=node('textarea',undefined,label);text.maxLength=500;text.required=true;
    const catLabel=node('label','Categoría',form), cat=node('select',undefined,catLabel);cat.setAttribute('aria-label','Categoría');
    for(const [id,label] of Object.entries(categories)){node('option',label,cat).value=id;if(category)node('option',label,category).value=id;}
    categoryFromUrl();
    const favoriteLabel=node('label',undefined,form);favoriteLabel.className='affirmation-check';const favorite=node('input',undefined,favoriteLabel);favorite.type='checkbox';node('span','Guardar directamente en Mi mañana',favoriteLabel);
    node('p','Se guarda solo en este navegador. Las copias de seguridad privadas pueden incluir este texto personal. Tú eliges si lo añades a Mi mañana.',form);
    const editorStatus=node('p','',form);editorStatus.setAttribute('role','status');
    const actions=node('div',undefined,form);actions.className='affirmation-actions';
    let original=null, epoch=null, opener=null, originalFavorite=false;
    function close(){dialog.close();if(opener?.isConnected)opener.focus();else status.focus();}
    button('Cancelar',actions,close);const save=node('button','Guardar afirmación',actions);save.type='submit';
    function edit(item,trigger){
      original=item?{...item}:null;epoch=store.affirmationConfig()?.epoch??null;opener=trigger;
      title.textContent=item?'Editar mi afirmación':'Añadir mi propia afirmación';text.value=item?.text||'';cat.value=item?.category||Object.keys(data.categories)[0];
      favorite.checked=item?store.readAffirmations().favorites.includes(item.id):morning;originalFavorite=favorite.checked;editorStatus.textContent='No se aplicarán cambios hasta que guardes.';
      dialog.showModal();text.focus();
    }
    let lastMessage='';
    const say=message=>{lastMessage=message;status.textContent=[message,store.warning].filter(Boolean).join(' ');};
    function act(action){try{const message=action();say(message);render();refreshPrivate();}catch(error){say(error.message);}}
    add.addEventListener('click',()=>edit(null,add));
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    form.addEventListener('submit',event=>{
      event.preventDefault();
      try {
        const item={id:original?.id||`custom:${crypto.randomUUID()}`,text:text.value.trim(),category:cat.value};
        model.line(item);
        if((store.affirmationConfig()?.epoch??null)!==epoch)throw Error('Los datos locales cambiaron en otra pestaña. Vuelve a abrir el editor antes de guardar.');
        if(!epoch)epoch=store.enableAffirmations().epoch;
        store.saveCustom(item,original,epoch);if(!original||favorite.checked!==originalFavorite)store.favoriteAffirmation(item.id,favorite.checked,epoch);
        if(collection&&!original)collection.value='custom';
        close();say(store.storage?'Tu afirmación se ha guardado. '+(store.readAffirmations().favorites.includes(item.id)?'Está en Mi mañana.':'Está en tu biblioteca.'):'Tu afirmación solo está disponible en esta página; no se guardó en el navegador.');render();refreshPrivate();
      }catch(error){editorStatus.textContent=error.message+' '+store.warning;}
    });
    function render(){
      const current=store.readAffirmations();
      if(collectionHelp)collectionHelp.hidden=collection.value!=='archive';
      const focused=document.activeElement, focusId=focused?.dataset.affirmationId, focusAction=focused?.dataset.action;
      list.replaceChildren();list.classList.toggle('morning-affirmation-list',morning&&!managing);
      const favoriteIds=new Set(current.favorites);
      const query=searchKey((search?.value||'').trim());
      const candidates=morning?[...displayLines,...current.custom]:[...current.custom,...displayLines];
      const items=candidates.filter(item=>(!morning||favoriteIds.has(item.id))&&(!collection||collection.value==='all'||(collection.value==='current'&&!item.archived)||(collection.value==='public'&&!item.archived&&!model.customId(item.id))||(collection.value==='archive'&&item.archived)||(collection.value==='custom'&&model.customId(item.id)))&&(!category?.value||item.category===category.value)&&(!query||searchKey(`${item.text} ${categories[item.category]} ${item.subtopic||''}`).includes(query)));
      count.textContent=morning?`${items.length} ${items.length===1?'afirmación guardada':'afirmaciones guardadas'} en este dispositivo`:`${items.length} ${items.length===1?'afirmación encontrada':'afirmaciones encontradas'}`;
      if(!items.length)node('li',morning?'Tu lista de afirmaciones de la mañana está vacía. Marca favoritos en la biblioteca o añade una afirmación propia.':'No se encontraron afirmaciones. Prueba otra palabra o borra los filtros.',list);
      more.hidden=items.length<=visible;
      if(!more.hidden)more.textContent=`Mostrar ${Math.min(PAGE,items.length-visible)} afirmaciones más`;
      if(items.length>visible)count.textContent+=` · Se muestran ${visible}`;
      items.slice(0,visible).forEach(item=>{
        if(morning&&!managing){const row=node('li',undefined,list);row.className='morning-affirmation';node('p',item.text,row).className='affirmation-text';return;}
        const card=node('li',undefined,list);card.className='affirmation-card';card.dataset.affirmationId=item.id;
        node('p',item.text,card).className='affirmation-text';
        const categoryRow=node('p',undefined,card);categoryRow.className='affirmation-category';
        if(category){const choose=button(categories[item.category],categoryRow,()=>{category.value=item.category;visible=PAGE;render();count.focus();});choose.className='affirmation-category-filter';choose.setAttribute('aria-label',`Filtrar por categoría: ${categories[item.category]}`);}
        else node('span',categories[item.category],categoryRow);
        node('span',`${item.subtopic?' · '+item.subtopic:''}${item.archived?(item.id.startsWith('starter:')?' · Afirmación inicial archivada':' · Afirmación archivada'):''}${model.customId(item.id)?' · Mi afirmación':''}`,categoryRow);
        const actions=node('div',undefined,card);actions.className='affirmation-actions';const on=favoriteIds.has(item.id);
        const heart=button(on?'♥':'♡',actions,()=>{
          act(()=>{const state=store.readAffirmations();const selected=!state.favorites.includes(item.id);store.chooseAffirmationFavorite(item.id,selected);return store.storage?(selected?'Guardada en Mi mañana en este navegador.':'Quitada de Mi mañana.'):(selected?'Seleccionada solo en esta página; no se guardó en el navegador.':'Quitada solo en esta página; es posible que la copia del navegador siga guardada.');});
        });heart.className='affirmation-heart';heart.setAttribute('aria-pressed',String(on));heart.setAttribute('aria-label',`Favorita: ${item.text}`);heart.title=on?'Quitar de Mi mañana':'Guardar en Mi mañana';heart.dataset.affirmationId=item.id;heart.dataset.action='favorite';
        if(model.customId(item.id)){
          const editButton=button('Editar',actions,()=>edit(item,editButton));editButton.setAttribute('aria-label',`Editar: ${item.text}`);editButton.dataset.affirmationId=item.id;editButton.dataset.action='edit';
          const remove=button('Eliminar',actions,()=>act(()=>{const currentEpoch=store.affirmationConfig()?.epoch;if(!confirm('¿Eliminar esta afirmación y quitarla de tus favoritas de Mi mañana? Exporta antes una copia de seguridad privada si quieres conservarla.'))return '';store.removeCustom(item,currentEpoch);return 'Afirmación personal eliminada.';}));remove.setAttribute('aria-label',`Eliminar: ${item.text}`);remove.dataset.affirmationId=item.id;remove.dataset.action='remove';
        }
      });
      if(focusId&&focused&&!focused.isConnected){const replacement=[...list.querySelectorAll('button')].find(b=>b.dataset.affirmationId===focusId&&b.dataset.action===focusAction);(replacement||status).focus({preventScroll:true});}
      if(dialog.open&&(store.affirmationConfig()?.epoch??null)!==epoch){close();say('Los datos locales cambiaron en otra pestaña. El editor se cerró sin guardar.');}
    }
    collection?.addEventListener('change',()=>{visible=PAGE;render();});
    search?.addEventListener('input',()=>{visible=PAGE;render();});category?.addEventListener('change',()=>{visible=PAGE;render();});
    root.querySelector('[data-affirmation-clear]')?.addEventListener('click',()=>{search.value='';category.value='';if(collection)collection.value='public';visible=PAGE;render();search.focus();});
    document.addEventListener('ocf-private-library-change',()=>{render();if(store.warning)say(lastMessage);});
    window.addEventListener('popstate',()=>{if(dialog.open)close();categoryFromUrl();visible=PAGE;render();});window.addEventListener('pageshow',()=>{if(dialog.open)close();render();});
    root.querySelector('[data-affirmation-controls]').hidden=false;render();say('');
  }
  document.addEventListener('ocf-private-library-ready',start);start();
})();
