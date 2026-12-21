const assert = require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium}=require('playwright-core');
const site=path.resolve(process.argv[2]||'.');
const mount='/ocf-website-staging/';
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(!pathname.startsWith(mount)) return res.writeHead(404).end();
 let file=path.resolve(site,pathname.slice(mount.length));
 if(file!==site&&!file.startsWith(site+'/')) return res.writeHead(404).end();
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file))return res.writeHead(404).end();
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain; charset=utf-8'};
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root='http://127.0.0.1:'+server.address().port+mount;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome'});
  for(const [width,theme] of [[390,'black'],[1280,'light']]){
   const ctx=await browser.newContext({viewport:{width,height:900},locale:'es'});
   await ctx.addInitScript(theme=>localStorage.setItem('ocf-theme',theme),theme);
   await ctx.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
   const p=await ctx.newPage(), errors=[];
   p.on('pageerror',error=>errors.push(error.message));
   await p.goto(root+'es/');
   const prep=p.getByRole('link',{name:'Leer el guion del aprendizaje de preparación',exact:true}).first();
   assert.equal(await prep.getAttribute('href'),mount+'es/preparation-learning/#guion-es');
   await prep.click();
   await p.waitForURL(root+'es/preparation-learning/#guion-es');
   assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
   assert.equal(await p.locator('main h1').innerText(),'Aprendizaje de preparación');
   await p.getByText('Leer el guion completo',{exact:true}).click();
   const events=await p.locator('#guion-es .locale-script-text p').allTextContents();
   assert.equal(events.length,52);
   const txt=p.getByRole('link',{name:'Descargar el guion en español (TXT)'});
   const response=await ctx.request.get(new URL(await txt.getAttribute('href'),root).href);
   assert.equal(response.status(),200);
   const bytes=await response.body();
   assert.equal(createHash('sha256').update(bytes).digest('hex'),'9bb005252ea4d4cfb17bc733727c8f7e16451d9712909f075cec47048daa5431');
   assert.equal(events.join('\n\n')+'\n',bytes.toString());
   assert.equal(await p.locator('main audio[data-session-locale=en-US]').count(),3);
   assert.equal(await p.getByText(/Leer la transcripción en inglés — edición/).count(),3);
   const browse=p.locator('main a[href$="/es/functions/"]').first();
   await browse.click();
   await p.waitForURL(root+'es/functions/');
   await p.locator('#search').fill('Activa tu energía');
   await p.locator('main a[href$="OCF-FND-001/"]:visible').first().click();
   await p.waitForURL(root+'es/functions/OCF-FND-001/');
   assert.equal(await p.locator('#OCF-CMD-FND-001-ACCESS-CLOSE').getAttribute('data-command-role'),'access-close');
   assert.match(await p.locator('#OCF-CMD-FND-001-ACCESS-CLOSE').innerText(),/Activa el cierre del canal de acceso/);
   const assets=(page=p)=>page.locator('[data-download-card]').evaluateAll(cards=>cards.map(c=>[
    c.dataset.functionId,c.dataset.edition,c.dataset.formatSession,
    [...c.querySelectorAll('a[href^="https:"]')].map(a=>a.href),
    [...c.querySelectorAll('code')].map(n=>n.textContent)
   ]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
   const en=await browser.newContext({locale:'en-US'});
   const eng=await en.newPage();
   await en.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
   await eng.goto(root+'downloads/');
   assert.equal(await eng.locator('html').getAttribute('lang'),'en-US');
   const expected=await assets(eng);
   await en.close();
   await p.goto(root+'es/');
   const target=await p.locator('header a').filter({hasText:/^Descargas$/}).first().getAttribute('href');
   assert.equal(target,mount+'es/downloads/');
   await p.goto(new URL(target,p.url()).href);
   assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
   assert.equal(await p.locator('[data-download-card]').count(),178);
   assert.deepEqual(await assets(),expected);
   assert.match(await p.locator('#download-count').innerText(),/12 de 60 sesiones · MP3 · Edición 0.3.0/);
   await p.locator('#download-search').fill('activa la circulacion');
   assert.equal(await p.locator('[data-download-card]:visible').first().getAttribute('data-function-id'),'OCF-BOD-002');
   await p.locator('#download-clear').click();
   await p.locator('main [data-preferences-open]').click();
   await p.locator('#edition-filter').selectOption({label:'Edición 0.1.0'});
   await p.locator('#format-filter').selectOption('flac');
   await p.keyboard.press('Escape');
   assert.match(await p.locator('#download-count').innerText(),/12 de 59 sesiones · FLAC · Edición 0.1.0/);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
 console.log('Spanish home → Preparation/Downloads, readable and downloaded exact 52 events, English audio, genuine legacy editions and source-backed access close verified at both viewport widths.');
})().catch(e=>{console.error(e);process.exitCode=1;});
