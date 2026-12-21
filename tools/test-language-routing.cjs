const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const root=process.env.STAGE_URL||'http://127.0.0.1:38478/ocf-website-staging/';
const picker='[data-ocf-language-picker]';
const choose=async(p,id)=>{
 await p.locator(picker+' select').selectOption(id);
 await p.locator(picker+' button').click();
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome',headless:true,args:['--disable-background-networking']});
 try{
 const ctx=await b.newContext({locale:'es-MX',viewport:{width:390,height:900},colorScheme:'dark'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(root,{waitUntil:'commit'}).catch(e=>{if(!String(e).includes('ERR_ABORTED'))throw e;});
 await p.waitForURL(root+'es/');
 assert.match(await p.locator('h1').innerText(),/Audio guiado/);
 assert(await p.locator('.home-content .hero').count());
 assert.equal(await p.locator(picker+' select').inputValue(),'auto');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(root+'es/functions/OCF-BOD-003/?edition=0.3.0#listening');
 await choose(p,'en-US');
 await p.waitForURL(root+'functions/OCF-BOD-003/?edition=0.3.0#listening');
 assert.match(await p.locator('h1').innerText(),/Comfort/);
 assert.equal(await p.evaluate(()=>localStorage.getItem('ocf-site-language')),'en-US');
 await p.goto(root);
 assert.equal(p.url(),root);
 await p.reload();
 assert.equal(p.url(),root);
 await choose(p,'auto');
 await p.waitForURL(root+'es/');
 await p.goto(root+'quick-reference/');
 assert.equal(p.url(),root+'quick-reference/');
 await choose(p,'es');
 await p.waitForURL(root+'es/');
 assert.deepEqual(errors,[]);
 await ctx.close();
 console.log('390px es-MX: matching home, manual English, query/hash parity, reload, Auto reset, and untranslated-route fallback');
 for(const locale of ['pt-PT','fr-FR','en-US']){
  const context=await b.newContext({locale,viewport:{width:1280,height:900}});
  const page=await context.newPage();
  await page.goto(root);assert.equal(page.url(),root);
  await page.goto(root+'es/functions/');
  assert.equal(page.url(),root+'es/functions/');
  assert.equal(await page.locator('h1').innerText(),'Explorar y escuchar');
  await context.close();
 }
 console.log('1280px unsupported/English browser locales stay in English; explicit Spanish deep links stay Spanish');
 const blocked=await b.newContext({locale:'es-ES'});
 await blocked.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Unavailable','SecurityError')}})});
 const q=await blocked.newPage();
 await q.goto(root+'es/functions/');
 await choose(q,'en-US');
 await q.waitForURL(root+'functions/?ocf-lang=en-US');
 assert.equal(await q.locator('h1').innerText(),'Browse & Listen');
 await blocked.close();
 console.log('Storage disabled: explicit language choice works without redirect loop');
 const nojs=await b.newContext({javaScriptEnabled:false,locale:'es-ES'});
 const f=await nojs.newPage();
 await f.goto(root);
 assert.equal(f.url(),root);
 await f.locator('#ocf-staging-language noscript').getByRole('link',{name:'Español'}).click();
 await f.waitForURL(root+'es/');
 await nojs.close();
 console.log('No JavaScript: accessible direct language links still work');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
