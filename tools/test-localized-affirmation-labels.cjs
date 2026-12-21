const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright-core');

const source=path.resolve(process.argv[2]||'.');
const official=process.env.OFFICIAL;
const mount=official?'/':'/ocf-website-staging/';
const copy=JSON.parse(fs.readFileSync(path.join(source,'tools/locales/affirmation-display.json'),'utf8'));
const canonical=require(path.join(source,'assets/js/affirmations-data.js')).categories;
const server=http.createServer((req,res)=>{
 const request=new URL(req.url,'http://127.0.0.1').pathname;
 if (!request.startsWith(mount)) return res.writeHead(404).end();
 let file=path.resolve(source,request.slice(mount.length));
 if(file!==source&&!file.startsWith(source+'/'))return res.writeHead(404).end();
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file))return res.writeHead(404).end();
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.mjs':'application/javascript'};
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 if(!official)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root=official||('http://127.0.0.1:'+server.address().port+mount);
 let browser;
 try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome'});
  for(const [width,theme] of [[390,'black'],[1280,'light']]){
   const ctx=await browser.newContext({viewport:{width,height:900},locale:'en-US'});
   await ctx.addInitScript(theme=>localStorage.setItem('ocf-theme',theme),theme);
   await ctx.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
   const p=await ctx.newPage(),errors=[];
   p.on('pageerror',err=>errors.push(err.message));
   let favoriteId, firstLocaleText;
   for(const language of ['en-US','es','pt-br']){
    const href=language==='en-US'?'':language+'/';
    const chosen=language==='pt-br'?'pt-BR':language;
    await p.evaluate(({chosen})=>localStorage.setItem('ocf-site-language',chosen),{chosen}).catch(()=>{});
    await p.goto(root+href);
    await p.waitForURL(root+href);
    const aff=p.locator('header a[href$="affirmations/"]');
    const route=new URL(await aff.first().getAttribute('href'),p.url()).href;
    assert.equal(route,root+href+'affirmations/');
    await p.goto(route+(language==='en-US'?'':'?category=gratitude'));
    const select=p.locator('[data-affirmation-category]');
    await select.locator('option[value=gratitude]').waitFor({state:'attached'});
    const options=await select.locator('option').evaluateAll(list=>Object.fromEntries(list.filter(x=>x.value).map(x=>[x.value,x.textContent])));
    const baseline=official==='https://ocfproject.org/';
    assert.deepEqual(options,(language==='en-US'||baseline)?canonical:copy[language].categories);
    assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
    if(language==='en-US'||baseline){
     assert.equal(await p.title(),'Affirmations — OCF');
     assert.equal(await select.inputValue(),'');
     await select.selectOption('gratitude');
     assert.match(await p.locator('.affirmation-category-filter').first().getAttribute('aria-label'),/^Filter category: Gratitude & opportunity$/);
     continue;
    }
    assert.equal(await p.title(),copy[language].titles[0]);
    assert.equal(await p.locator('meta[property="og:title"]').getAttribute('content'),copy[language].titles[0]);
    assert.equal(await p.locator('meta[name=description]').getAttribute('content'),copy[language].descriptions[0]);
    assert.equal(await select.inputValue(),'gratitude');
    assert.equal(await select.getAttribute('aria-label'),language==='es'?'Filtrar por categoría':'Filtrar por categoria');
    const firstCard=p.locator('[data-affirmation-list] li[data-affirmation-id]').first();
    assert.match(await firstCard.locator('.affirmation-category-filter').getAttribute('aria-label'),language==='es'?/^Filtrar por categoría: Gratitud y oportunidades$/:/^Filtrar por categoria: Gratidão e oportunidades$/);
    assert.match(await firstCard.locator('.affirmation-heart').getAttribute('aria-label'),/^Favorita: /);
    if(language==='es'){
     favoriteId=await firstCard.getAttribute('data-affirmation-id');
     firstLocaleText=await firstCard.locator('.affirmation-text').innerText();
     await firstCard.locator('.affirmation-heart').click();
     assert.equal(await firstCard.locator('.affirmation-heart').getAttribute('aria-pressed'),'true');
    }else{
     const saved=p.locator('[data-affirmation-list] li[data-affirmation-id="'+favoriteId+'"]');
     assert.equal(await saved.locator('.affirmation-heart').getAttribute('aria-pressed'),'true');
     assert.notEqual(await saved.locator('.affirmation-text').innerText(),firstLocaleText);
    }
    await select.selectOption('calm');
    assert.equal(new URL(p.url()).searchParams.get('category'),'gratitude');
    await p.goto(route+'?category=not-a-public-category');
    await p.locator('[data-affirmation-category] option[value=gratitude]').waitFor({state:'attached'});
    assert.equal(await p.locator('[data-affirmation-category]').inputValue(),'');
    await p.goto(root+href+'my-morning/');
    assert.equal(await p.title(),copy[language].titles[1]);
    assert.equal(await p.locator('meta[property="og:description"]').getAttribute('content'),copy[language].descriptions[1]);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
 }finally{
  if(browser)await browser.close();
  if(!official)await new Promise(resolve=>server.close(resolve));
 }
 console.log(official?'Verified actual official EN/ES/PT-BR metadata/category fallback on both viewports.':'Verified all 12 localized category labels, public query, accessible buttons, localized titles/meta, and unchanged favorites/English on both viewports.');
})().catch(err=>{console.error(err);process.exitCode=1;});
