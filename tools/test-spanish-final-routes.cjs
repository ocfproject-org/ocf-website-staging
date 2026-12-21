const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const root=process.env.STAGE_URL||'http://127.0.0.1:38483/ocf-website-staging/';
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome'});
 try {
 for(const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:900},locale:'en-US'});
  const p=await ctx.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(root+'es/function-chains/');
  assert.equal(await p.locator('[data-chain-card]').count(),17);
  assert.equal(await p.locator('.chain-original > ol > li').count(),69);
  assert.equal(await p.locator('.chain-spoken-cue').count(),70);
  await p.locator('#chain-search').fill('control del peso');
  assert.equal(await p.locator('[data-chain-card]:visible').count(),1);
  await p.locator('[data-chain-card]:visible').getByRole('link',{name:'Ver los pasos: Control del peso'}).click();
  await p.waitForURL(root+'es/function-chains/#weight-management');
  const food=p.locator('#weight-management + p + ol li').first();
  assert.match(await food.innerText(),/Nutricia/);
  assert.match(await food.locator('.chain-spoken-cue').innerText(),/Activa el modo de menor retención/);
  await p.locator('#chain-clear').click();
  assert.equal(await p.locator('[data-chain-card]:visible').count(),17);
  await p.goto(root+'es/practice-chains/#weight-management');
  await p.waitForURL(root+'es/function-chains/#weight-management');
  await p.goto(root+'es/glossary/');
  assert.match(await p.locator('h1').innerText(),/Glosario y preguntas frecuentes/);
  await p.getByRole('link',{name:'Abrir todas las preguntas frecuentes',exact:true}).click();
  assert.equal(p.url(),root+'es/learn/faq/');
  assert.equal(await p.locator('[data-learn-entry]').count(),118);
  await p.goto(root+'es/listening/#stereo-test');
  assert(await p.locator('[data-test-channel="0"]').isVisible());
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(width+'px: 17 full chains, 69 steps, 70 localized cues, Nutricia mode, redirect anchor and full Spanish FAQ');
  await ctx.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
