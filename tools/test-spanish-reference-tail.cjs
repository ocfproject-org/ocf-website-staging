const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const root=process.env.STAGE_URL||'http://127.0.0.1:38482/ocf-website-staging/';
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome'});
 try{
 for(const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:900},locale:'en-US'});
  const p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.goto(root+'es/relationships/');
  assert.equal(await p.locator('.relationship-card').count(),34);
  assert.match(await p.locator('h1').innerText(),/prácticas relacionadas/);
  await p.locator('.relationship-card a[href$="/OCF-BOD-003/"]').first().click();
  assert.equal(p.url(),root+'es/functions/OCF-BOD-003/');
  await p.goto(root+'es/historical-names/');
  const name=p.locator('[data-function-id="OCF-AUT-001"]');
  assert.equal(await name.locator('.historical-name-text').innerText(),'See-Be');
  assert.match(await name.locator('h2').innerText(),/Acción automática/i);
  await p.goto(root+'es/changelog/#december-20-2026-updated-direct-app-downloads');
  assert.match(await p.locator('h1').innerText(),/Registro de cambios/);
  assert(await p.getByRole('heading',{name:'20 de diciembre de 2026: actualización de las descargas directas'}).isVisible());
  assert.equal(await p.locator('main a[href$="/es/native-apps/"]').count(),3);
  const affirmation='¡Soy feliz, tengo salud y riqueza, y vivo en abundancia en todas las cosas, de todas las maneras!!';
  assert.match(await p.locator('main').innerText(),new RegExp(affirmation));
  await p.locator('[data-ocf-language-picker] select').selectOption('en-US');
  await p.locator('[data-ocf-language-picker] button').click();
  await p.waitForURL(root+'changelog/#december-20-2026-updated-direct-app-downloads');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(width+'px: 34 directional links, unmodified historical titles, shared changelog anchors and unchanged affirmation wording');
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
