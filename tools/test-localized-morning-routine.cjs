const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright-core');

const source=path.resolve(process.argv[2]||'.');
const mount='/ocf-website-staging/';
const server=http.createServer((req,res)=>{
 const reqPath=new URL(req.url,'http://127.0.0.1').pathname;
 if(!reqPath.startsWith(mount))return res.writeHead(404).end();
 let file=path.resolve(source,reqPath.slice(mount.length));
 if(file!==source&&!file.startsWith(source+'/'))return res.writeHead(404).end();
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file))return res.writeHead(404).end();
 const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css'};
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});
const copy={
 es:{lang:'es',empty:/No hay comandos guardados/,edit:'Editar rutina',select:'Elegir un comando de función',add:'Añadir comando seleccionado',
  first:/Elige primero un comando/,corrupt:/rutina de la mañana guardada está dañada/,search:'Buscar comandos de funciones',comfort:'Alivio',historic:'Mostrar los comandos originales de Human Plus',
  custom:'Añadir comando personalizado',customNow:'Añadir y guardar comando personalizado',emptyCustom:/Escribe primero un comando personalizado/,cancel:'Cancelar edición',discard:/Descartar el texto/,done:'Listo',
  saveEdit:'Guardar cambio del comando',remove:/Eliminar comando 2/,move:/Subir: comando 2/,verifyRemove:/Eliminar este comando de tu rutina guardada/,reload:'Volver a cargar la rutina guardada',stale:/rutina cambió en otra pestaña/},
 'pt-br':{lang:'pt-BR',empty:/Nenhum comando salvo/,edit:'Editar rotina',select:'Escolher um comando de função',add:'Adicionar comando selecionado',
  first:/Escolha primeiro um comando/,corrupt:/rotina da manhã salva está corrompida/,search:'Pesquisar comandos de funções',comfort:'Conforto',historic:'Mostrar comandos originais do Human Plus',
  custom:'Adicionar comando personalizado',customNow:'Adicionar e salvar comando personalizado',emptyCustom:/Digite primeiro um comando personalizado/,cancel:'Cancelar alteração',discard:/Descartar o texto/,done:'Concluir',
  saveEdit:'Salvar alteração do comando',remove:/Remover comando 2/,move:/Mover para cima: comando 2/,verifyRemove:/Remover este comando da sua rotina salva/,reload:'Recarregar rotina salva',stale:/rotina mudou em outra aba/}
};
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const home='http://127.0.0.1:'+server.address().port+mount;
 let b;
 try{
  b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome'});
  for(const [width,theme] of [[390,'black'],[1280,'light']]) for(const [locale,x] of Object.entries(copy)){
   const ctx=await b.newContext({viewport:{width,height:900},locale:x.lang});
   await ctx.addInitScript(theme=>localStorage.setItem('ocf-theme',theme),theme);
   await ctx.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
   const p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(home+locale+'/');
   const url=new URL(await p.locator('header a[href$="my-morning/"]').first().getAttribute('href'),p.url()).href;
   assert.equal(url,home+locale+'/my-morning/');
   await p.goto(url);
   const getRegion=page=>page.locator('[data-morning-routine]');
   const region=getRegion(p);
   const store=page=>page.evaluate(()=>window.ocfPrivateLibrary.store.readRoutine());
   const saved=async n=>p.waitForFunction(count=>window.ocfPrivateLibrary.store.readRoutine().rows.length===count,n);
   const open=async page=>getRegion(page).getByText(x.edit,{exact:true}).click();
   await region.locator('.routine-reading li').first().waitFor();
   assert.match(await region.locator('.routine-reading').innerText(),x.empty);
   assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
   await open(p);
   await region.getByRole('button',{name:x.add,exact:true}).click();
   assert.match(await region.innerText(),x.first);
   assert.equal((await store(p)).rows.length,0);
   await region.getByRole('searchbox',{name:x.search}).fill(x.comfort);
   const choice=region.getByRole('combobox',{name:x.select});
   await choice.selectOption({label:await choice.locator('option').filter({hasText:/Plus Comfort/}).first().textContent()});
   await region.getByRole('button',{name:x.add,exact:true}).click();
   await saved(1);
   const initial=(await store(p)).rows[0];
   assert.equal(initial.command,'OCF-CMD-BOD-003-PRIMARY');
   assert.equal(initial.guide.locale,'en-US');
   await region.getByRole('checkbox',{name:x.historic}).check();
   await region.getByRole('searchbox',{name:x.search}).fill('Attention');
   const history=choice.locator('option').filter({hasText:/Attention.*Plus Focus/}).first();
   await choice.selectOption({label:await history.textContent()});
   await region.getByRole('button',{name:x.add,exact:true}).click();
   await saved(2);
   const original=(await store(p)).rows[1];
   assert.equal(original.kind,'hplus');
   assert.equal(original.text,'Plus Focus');
   await region.getByRole('button',{name:x.move}).click();
   await p.waitForFunction(()=>window.ocfPrivateLibrary.store.readRoutine().rows[0]?.kind==='hplus');
   const buttons=region.locator('.routine-custom-editor');
   await region.getByRole('button',{name:x.custom,exact:true}).first().click();
   await buttons.getByRole('button',{name:x.customNow,exact:true}).click();
   assert.match(await region.innerText(),x.emptyCustom);
   await buttons.locator('textarea').fill('texto propio a descartar');
   p.once('dialog',d=>{assert.match(d.message(),x.discard);return d.accept();});
   await buttons.getByRole('button',{name:x.cancel,exact:true}).click();
   assert.equal((await store(p)).rows.length,2);
   await region.getByRole('button',{name:x.custom,exact:true}).first().click();
   const customText='Rotina / rutina fócus propia';
   await buttons.locator('textarea').fill(customText);
   await buttons.getByRole('button',{name:x.customNow,exact:true}).click();
   await saved(3);
   assert.equal((await store(p)).rows[2].text,customText);
   await region.getByRole('button',{name:x.done,exact:true}).click();
   await p.reload();
   await region.locator('.routine-reading .routine-cue').first().waitFor();
   assert.deepEqual((await store(p)).rows.filter(r=>r.kind!=='custom'),[original,initial]);
   await open(p);
   await region.getByRole('button',{name:/Editar comando personalizado 3/}).click();
   await buttons.locator('textarea').fill('texto propio editado');
   await buttons.getByRole('button',{name:x.saveEdit,exact:true}).click();
   await p.waitForFunction(()=>window.ocfPrivateLibrary.store.readRoutine().rows[2]?.text==='texto propio editado');

   // A distinct tab writes while the editor is open. A stale tab must reload
   // rather than overwrite the other tab's saved routine or clear local data.
   const second=await ctx.newPage();await second.goto(url);
   await open(second);
   second.once('dialog',d=>{assert.match(d.message(),x.verifyRemove);return d.accept();});
   await getRegion(second).getByRole('button',{name:x.remove}).click();
   await saved(2);
   const reload=region.getByRole('button',{name:x.reload,exact:true});
   await reload.waitFor();
   assert.match(await region.innerText(),x.stale);
   await reload.click();
   assert.equal(await reload.isVisible(),false);
   await region.getByRole('button',{name:x.done,exact:true}).click();
   assert.deepEqual((await store(p)).rows.map(z=>z.kind),['hplus','custom']);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

   // Simulate a corrupt value in this disposable browser only. A routine
   // render must not replace it with an empty or rebuilt record.
   const key=await p.evaluate(()=>Object.keys(localStorage).find(key=>key.includes(':routine:')));
   assert(key);
   await p.evaluate(key=>localStorage.setItem(key,'broken saved routine fixture'),key);
   await p.reload();
   await region.getByText(x.corrupt).first().waitFor();
   assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),'broken saved routine fixture');
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
 }finally{
  if(b)await b.close();
  await new Promise(resolve=>server.close(resolve));
 }
 console.log('Spanish and Brazilian Portuguese My Morning menus, original cue identity, custom editing/cancel, ordering, saved reload, stale recovery and corrupt/reset warning passed at both viewports.');
})().catch(err=>{console.error(err);process.exitCode=1;});
