const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const root=process.env.STAGE_URL||'http://127.0.0.1:38479/ocf-website-staging/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome',headless:true,args:['--mute-audio']});
 try{
 for (const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:900},locale:'en-US'});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const titles={'quick-reference':'Referencia rápida','preparation-learning':'Aprendizaje de preparación','about':'Acerca de OCF','downloads':'Descargas'};
  for(const [route,title] of Object.entries(titles)){
    await p.goto(root+'es/'+route+'/');
    assert.equal(await p.locator('h1').innerText(),title);
    assert(await p.locator('[data-share-copy]').count(),route+' shared share action');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' viewport overflow');
  }
  await p.goto(root+'es/preparation-learning/');
  assert(await p.locator('[data-preparation-mark]').count()>0);
  assert(await p.locator('audio[data-session-locale="en-US"]').count()>0);
  await p.goto(root+'es/functions/');
  await p.getByRole('button',{name:'Sorpréndeme',exact:true}).waitFor();
  assert.match(await p.locator('#search').getAttribute('placeholder'),/Buscar/);
  await p.goto(root+'es/functions/OCF-BOD-003/');
  const guide=p.locator('#guion-es');
  assert.match(await guide.innerText(),/Transcripción de la sesión en español/);
  assert.match(await guide.locator('a.transcript-source').getAttribute('href'),/7beb692e.*\/locales\/es\/OCF-BOD-003-Comfort.yaml$/);
  await guide.getByText('Leer la transcripción completa',{exact:true}).click();
  assert(await guide.locator('p[data-prompt-key]:visible').count()>30);
  const plain=await p.request.get(await guide.locator('a[download]').evaluate(a=>a.href));
  assert(plain.ok());
  assert.match(await plain.text(),/Transcripción de la sesión en español/);
  assert(await p.locator('audio[data-session-locale="en-US"]').count()>0);
  assert(await p.getByRole('button',{name:'Reproducir',exact:true}).count()>0);
  assert(await p.getByText('Leer la transcripción en inglés — edición 0.3.0',{exact:true}).count()>0);
  assert.deepEqual(errs,[]);
  console.log(width+'px Spanish menu, help/download/reference layouts, original audio controls, and separate script link');
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
