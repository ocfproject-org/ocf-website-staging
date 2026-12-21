const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const root=process.env.STAGE_URL||'http://127.0.0.1:38480/ocf-website-staging/';
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome'});
 try {
 for(const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:900},locale:'en-US',colorScheme:'dark'});
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copiedTest=value}}});
  });
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  for(const [route,n,q] of [['learn/glossary',154,'transmutación'],['learn/faq',118,'auriculares'],['learn/sources',130,'monroe']]){
    await p.goto(root+'es/'+route+'/?test-no-share=1');
    assert.equal(await p.locator('article.docs-content [data-learn-entry]').count(),n);
    const search=p.locator('[data-learn-query]');
    assert.equal(await search.isVisible(),true);
    await search.fill(q);
    await p.waitForFunction(n=>document.querySelectorAll('.learn-row:not([hidden])').length<n,n);
    const visible=p.locator('[data-learn-entry]:visible');
    assert(await visible.count()>0);
    await visible.first().locator(':scope > summary').click();
    assert(await visible.first().evaluate(e=>e.open));
    const id=await visible.first().evaluate(node=>node.closest('.learn-row').id);
    assert(id);
    await p.goto(root+'es/'+route+'/#'+id);
    await p.waitForFunction(id=>document.getElementById(id)?.querySelector('[data-learn-entry]')?.open,id);
    await p.locator('[data-share-copy]').click();
    assert.equal(await p.evaluate(()=>window.copiedTest),root+'es/'+route+'/');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.goto(root+'es/start/');
  assert.match(await p.locator('h1').innerText(),/Empieza aquí/i);
  const learn=p.locator('[data-preparation-mark="ocf"]:visible').first();
  await learn.waitFor({timeout:10000});
  await learn.click();
  await p.locator('#mark-learned-dialog[open]').getByRole('button',{name:'Guardar versión aprendida'}).click();
  await p.locator('[data-preparation-learned]:visible').first().waitFor();
  await p.reload();
  await p.locator('[data-preparation-learned]:visible').first().waitFor();
  await p.goto(root+'start/');
  await p.locator('[data-preparation-learned]:visible').first().waitFor();
  for(const route of ['learn','learn/history/miranon','how-it-works','get-involved','privacy','native-apps','listening/android','listening/ios','listening/linux','listening/macos','listening/windows']){
    await p.goto(root+'es/'+route+'/');
    assert.equal(await p.locator('html').getAttribute('lang'),'es');
    assert.equal(await p.locator('article.docs-content h1').count(),1);
    assert(await p.locator('[data-share-copy]').isVisible());
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route);
  }
  await p.goto(root+"es/native-apps/");
  assert.equal(await p.locator('a[href*="/download/v0.1.0-alpha.238/"]').count(),9);
  await p.goto(root+'es/listening/#stereo-test');
  assert(await p.locator('[data-preparation-learned]:visible').count()>0);
  for(const c of ['0','1']){
    const channel=p.locator('[data-test-channel="'+c+'"]');
    await channel.click();
    await p.waitForFunction(()=>document.querySelector('[data-test-stop]').disabled);
  }
  assert.match(await p.locator('[data-test-status]').innerText(),/ambos tonos/);
  await p.reload();
  assert(await p.locator('[data-stereo-first-visit]').isHidden());

  assert.deepEqual(errors,[]);
  console.log(width+'px: glossary/FAQ/sources search and expansion, localized share, preparation saved across languages, help shell and installers');
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
