/* Device-local optional reflection; no requests, personal URLs or automatic actions. */
(() => {
  'use strict';
  const root=document.querySelector('[data-affirmations-view]'); if(!root)return;
  const model=window.ocfAffirmationsState, data=model?.data;
  // Localized display only: never substitute English or rewrite saved IDs.
  const pack=window.ocfStagedPtBrAffirmations;
  let displayLines, categories;
  try {
    if(!data || !pack || document.documentElement.lang!=='pt-BR' || pack.locale!=='pt-BR' ||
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
    root.querySelector('[data-affirmation-status]').textContent='Não foi possível carregar as afirmações em português. Os dados salvos não foram modificados.';
    return;
  }

  const searchKey=value=>{
    const lower=value.toLocaleLowerCase('pt-BR').normalize('NFC');
    const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'');
    return fold(lower);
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
    const more=button('Mostrar mais 50 afirmações',list.parentElement,()=>{const before=visible;visible+=PAGE;render();const next=list.children[before]?.querySelector('.affirmation-text');if(next){next.tabIndex=-1;next.focus({preventScroll:true});}else status.focus();});more.hidden=true;list.after(more);
    const search=root.querySelector('[data-affirmation-search]'), category=root.querySelector('[data-affirmation-category]');
    let collection=null, collectionHelp=null;
    if(!morning && data.lines.some(item=>item.archived)){
      const label=node('label','Coleção',category.parentElement.parentElement);collection=node('select',undefined,label);collection.setAttribute('aria-label','Coleção');
      for(const [value,text] of [['public','Só a biblioteca pública'],['current','Biblioteca atual e minhas afirmações'],['archive','Afirmações arquivadas e iniciais'],['custom','Minhas afirmações'],['all','Todas, inclusive as arquivadas']])node('option',text,collection).value=value;
      collectionHelp=node('p','As afirmações iniciais continuam disponíveis aqui e nos seus favoritos.',root.querySelector('[data-affirmation-controls]'));collectionHelp.className='affirmation-help';collectionHelp.hidden=true;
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
      const manage=button('Gerenciar favoritos',add.parentElement,()=>{managing=!managing;add.hidden=!managing;manage.textContent=managing?'Concluir edição dos favoritos':'Gerenciar favoritos';manage.setAttribute('aria-expanded',String(managing));render();});
      manage.setAttribute('aria-expanded','false');manage.setAttribute('aria-controls',list.id);add.before(manage);
    }

    const dialog=node('dialog',undefined,document.body);dialog.className='affirmation-dialog';dialog.setAttribute('aria-labelledby','affirmation-editor-title');
    const form=node('form',undefined,dialog), title=node('h2','Adicionar minha afirmação',form);title.id='affirmation-editor-title';
    const label=node('label','Minha afirmação (até 500 caracteres)',form), text=node('textarea',undefined,label);text.maxLength=500;text.required=true;
    const catLabel=node('label','Categoria',form), cat=node('select',undefined,catLabel);cat.setAttribute('aria-label','Categoria');
    for(const [id,label] of Object.entries(categories)){node('option',label,cat).value=id;if(category)node('option',label,category).value=id;}
    categoryFromUrl();
    const favoriteLabel=node('label',undefined,form);favoriteLabel.className='affirmation-check';const favorite=node('input',undefined,favoriteLabel);favorite.type='checkbox';node('span','Salvar diretamente em Minha manhã',favoriteLabel);
    node('p','Fica salva apenas neste navegador. Backups privados podem incluir este texto pessoal. Você decide se quer adicioná-lo a Minha manhã.',form);
    const editorStatus=node('p','',form);editorStatus.setAttribute('role','status');
    const actions=node('div',undefined,form);actions.className='affirmation-actions';
    let original=null, epoch=null, opener=null, originalFavorite=false;
    function close(){dialog.close();if(opener?.isConnected)opener.focus();else status.focus();}
    button('Cancelar',actions,close);const save=node('button','Salvar afirmação',actions);save.type='submit';
    function edit(item,trigger){
      original=item?{...item}:null;epoch=store.affirmationConfig()?.epoch??null;opener=trigger;
      title.textContent=item?'Editar minha afirmação':'Adicionar minha afirmação';text.value=item?.text||'';cat.value=item?.category||Object.keys(data.categories)[0];
      favorite.checked=item?store.readAffirmations().favorites.includes(item.id):morning;originalFavorite=favorite.checked;editorStatus.textContent='Nada muda até você salvar.';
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
        if((store.affirmationConfig()?.epoch??null)!==epoch)throw Error('Os dados locais mudaram em outra aba. Abra o editor novamente antes de salvar.');
        if(!epoch)epoch=store.enableAffirmations().epoch;
        store.saveCustom(item,original,epoch);if(!original||favorite.checked!==originalFavorite)store.favoriteAffirmation(item.id,favorite.checked,epoch);
        if(collection&&!original)collection.value='custom';
        close();say(store.storage?'Sua afirmação foi salva. '+(store.readAffirmations().favorites.includes(item.id)?'Ela está em Minha manhã.':'Ela está na sua biblioteca.'):'Sua afirmação só está disponível nesta página; ela não foi salva neste navegador.');render();refreshPrivate();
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
      count.textContent=morning?`${items.length} ${items.length===1?'afirmação salva':'afirmações salvas'} neste dispositivo`:`${items.length} ${items.length===1?'afirmação encontrada':'afirmações encontradas'}`;
      if(!items.length)node('li',morning?'Sua lista de afirmações da manhã está vazia. Marque os corações na biblioteca ou adicione uma afirmação sua.':'Nenhuma afirmação encontrada. Tente outra palavra ou limpe os filtros.',list);
      more.hidden=items.length<=visible;
      if(!more.hidden)more.textContent=`Mostrar mais ${Math.min(PAGE,items.length-visible)} afirmações`;
      if(items.length>visible)count.textContent+=` · Mostrando ${visible}`;
      items.slice(0,visible).forEach(item=>{
        if(morning&&!managing){const row=node('li',undefined,list);row.className='morning-affirmation';node('p',item.text,row).className='affirmation-text';return;}
        const card=node('li',undefined,list);card.className='affirmation-card';card.dataset.affirmationId=item.id;
        node('p',item.text,card).className='affirmation-text';
        const categoryRow=node('p',undefined,card);categoryRow.className='affirmation-category';
        if(category){const choose=button(categories[item.category],categoryRow,()=>{category.value=item.category;visible=PAGE;render();count.focus();});choose.className='affirmation-category-filter';choose.setAttribute('aria-label',`Filtrar por categoria: ${categories[item.category]}`);}
        else node('span',categories[item.category],categoryRow);
        node('span',`${item.subtopic?' · '+item.subtopic:''}${item.archived?(item.id.startsWith('starter:')?' · Afirmação inicial arquivada':' · Afirmação arquivada'):''}${model.customId(item.id)?' · Minha afirmação':''}`,categoryRow);
        const actions=node('div',undefined,card);actions.className='affirmation-actions';const on=favoriteIds.has(item.id);
        const heart=button(on?'♥':'♡',actions,()=>{
          act(()=>{const state=store.readAffirmations();const selected=!state.favorites.includes(item.id);store.chooseAffirmationFavorite(item.id,selected);return store.storage?(selected?'Salva em Minha manhã neste navegador.':'Removida de Minha manhã.'):(selected?'Selecionada só nesta página; não foi salva neste navegador.':'Removida só nesta página; a cópia no navegador pode continuar salva.');});
        });heart.className='affirmation-heart';heart.setAttribute('aria-pressed',String(on));heart.setAttribute('aria-label',`Favorita: ${item.text}`);heart.title=on?'Remover de Minha manhã':'Salvar em Minha manhã';heart.dataset.affirmationId=item.id;heart.dataset.action='favorite';
        if(model.customId(item.id)){
          const editButton=button('Editar',actions,()=>edit(item,editButton));editButton.setAttribute('aria-label',`Editar: ${item.text}`);editButton.dataset.affirmationId=item.id;editButton.dataset.action='edit';
          const remove=button('Remover',actions,()=>act(()=>{const currentEpoch=store.affirmationConfig()?.epoch;if(!confirm('Excluir esta afirmação e removê-la dos favoritos de Minha manhã? Exporte antes um backup privado se quiser guardar uma cópia.'))return '';store.removeCustom(item,currentEpoch);return 'Afirmação pessoal removida.';}));remove.setAttribute('aria-label',`Remover: ${item.text}`);remove.dataset.affirmationId=item.id;remove.dataset.action='remove';
        }
      });
      if(focusId&&focused&&!focused.isConnected){const replacement=[...list.querySelectorAll('button')].find(b=>b.dataset.affirmationId===focusId&&b.dataset.action===focusAction);(replacement||status).focus({preventScroll:true});}
      if(dialog.open&&(store.affirmationConfig()?.epoch??null)!==epoch){close();say('Os dados locais mudaram em outra aba. O editor foi fechado sem salvar.');}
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
