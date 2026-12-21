const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const root=process.env.STAGE_URL||'http://127.0.0.1:38477/ocf-website-staging/';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/google-chrome',headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
 try{
 for (const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},colorScheme:'dark'});
  const p=await context.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(root+'functions/');
  await p.locator('#catalog-results .session-card').first().waitFor({timeout:10000});
  const enVars=await p.evaluate(()=>[getComputedStyle(document.body).backgroundColor,getComputedStyle(document.querySelector('.page-intro h1')).fontSize]);
  await p.locator('[data-ocf-language-picker] select').selectOption('es'); await p.locator('[data-ocf-language-picker] button').click();
  assert.equal(p.url(),root+'es/functions/');
  await p.locator('#catalog-results .session-card').first().waitFor({timeout:10000});
  assert.equal(await p.locator('h1').innerText(),'Explorar y escuchar');
  assert.deepEqual(await p.evaluate(()=>[getComputedStyle(document.body).backgroundColor,getComputedStyle(document.querySelector('.page-intro h1')).fontSize]),enVars);
  for(const sel of ['#search','#category-filter','[data-preparation-prominent]','.session-card-heading','.browse-artwork','[data-preferences-open]']) assert(await p.locator(sel).count(),sel);
  await p.locator('#search').fill('Activa el alivio');
  const row=p.locator('.session-card[data-function-id="OCF-BOD-003"]:visible').first();
  await row.waitFor();
  assert.match(await row.innerText(),/Alivio/);
  assert.match(await row.innerText(),/Grabación original en inglés/);
  await row.locator('h3 a').click();
  assert.equal(p.url(),root+'es/functions/OCF-BOD-003/');
  assert.equal(await p.locator('h1').innerText(),'Alivio');
  assert.match(await p.locator('.spoken-cue').first().innerText(),/Activa el alivio/i);
  assert(await p.locator('#listening').isVisible());
  assert(await p.locator('.edition-card audio').count());
  if(width===390){
    const duration=await p.locator('.edition-card audio').first().evaluate(async a=>{
      await Promise.race([a.play(),new Promise((_,r)=>setTimeout(()=>r(Error('audio timed out')),15000))]);
      await new Promise(r=>setTimeout(r,800));const t=a.currentTime;a.pause();return t;
    });
    assert(duration>.4);console.log('Original English recording plays from the Spanish detail',duration.toFixed(2));
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('[data-ocf-language-picker] select').selectOption('en-US'); await p.locator('[data-ocf-language-picker] button').click();
  assert.equal(p.url(),root+'functions/OCF-BOD-003/');
  assert.match(await p.locator('h1').innerText(),/Comfort/);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(width+'px: matching Browse layout, real Spanish cue search, detail, and English return');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
