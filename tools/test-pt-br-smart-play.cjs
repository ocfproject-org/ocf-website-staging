const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright-core');

const source = path.resolve(process.argv[2]), preview = path.resolve(process.argv[3]);
const prefix = '/ocf-website-staging/';
const releaseFiles = [
  'catalog.json','documentation-index.json','source.json','assets/data/smart-play/registry.json',
  'ocf-smart-worker.mjs','assets/js/smart-play/bootstrap.js','assets/js/smart-play/player.js',
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const expected = Object.fromEntries(releaseFiles.map(f=>[f,digest(fs.readFileSync(path.join(source,f)))]));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const address=new URL(req.url,'http://127.0.0.1').pathname;
 if(!address.startsWith(prefix))return res.writeHead(404).end();
 const relative=address.slice(prefix.length), mount=relative.startsWith('pt-br/')?preview:source;
 let item=path.resolve(mount,relative);
 if(!item.startsWith(mount+'/')&&item!==mount)return res.writeHead(404).end();
 if(fs.existsSync(item)&&fs.statSync(item).isDirectory())item=path.join(item,'index.html');
 if(!fs.existsSync(item))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':mime[path.extname(item)]||'application/octet-stream'});
 fs.createReadStream(item).pipe(res);
});

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+prefix;
 let b;
 try{
  b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/google-chrome',args:['--mute-audio']});
  for(const [width,theme] of [[390,'black'],[1280,'light']]){
   const c=await b.newContext({locale:'pt-BR',viewport:{width,height:900}});
   await c.addInitScript(theme=>localStorage.setItem('ocf-theme',theme),theme);
   const p=await c.newPage(); p.setDefaultTimeout(20000);
   await p.goto(base+'pt-br/listening/');
   await p.locator('[data-preferences-open]').click();
   const preferences=p.locator('[data-local-smart-preferences]');
   await preferences.getByText('Configurações do Smart Play',{exact:true}).click();
   await preferences.getByLabel('Orientação padrão',{exact:true}).selectOption('advanced');
   await preferences.getByLabel('Relaxamento',{exact:true}).selectOption('short');
   await preferences.getByRole('button',{name:'Salvar padrão do Smart Play'}).click();
   await preferences.getByText(/Padrão salvo/).waitFor();
   const persisted=await p.evaluate(()=>JSON.parse(localStorage.getItem('ocf.smart-play.preferences.v1')));
   assert.deepEqual(persisted,{mode:'advanced',choices:{relaxation:'short'}});
   await p.goto(base+'pt-br/functions/OCF-BOD-003/');
   const marker=p.locator('script[data-ocf-smart-play]');
   const worker=await marker.getAttribute('data-service-worker');
   assert.ok(worker.startsWith(prefix+'ocf-smart-worker.mjs'));
   const audio=p.locator('audio[data-local-smart="OCF-BOD-003"]');
   const formats=await audio.getAttribute('data-format-sources');
   const gear=p.getByRole('button',{name:'Configurações do Smart Play',exact:true});
   await gear.click();
   const dialog=p.getByRole('dialog',{name:'Smart Play',exact:true});
   assert.equal(await dialog.getByLabel('Relaxamento',{exact:true}).inputValue(),'short');
   await dialog.getByRole('button',{name:'Aplicar',exact:true}).click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(await audio.evaluate(a=>a.paused),true);
   const edited=await audio.evaluate(a=>a.currentSrc||a.src);
   assert.match(edited,/\/ocf-website-staging\/__ocf-smart\/audio\/OCF-BOD-003.flac\?relaxation=short/);
   const range=await p.evaluate(async url=>{
    const response=await fetch(url,{headers:{Range:'bytes=0-4095'}});
    return [response.status,(await response.arrayBuffer()).byteLength];
   },edited);
   assert.deepEqual(range,[206,4096]);
   await p.locator('.ocf-local-player--smart').getByRole('button',{name:'Reproduzir',exact:true}).click();
   await p.waitForFunction(()=>{const a=document.querySelector('audio[data-local-smart="OCF-BOD-003"]');return !a.paused&&a.currentTime>.05;});
   const bookmarks=p.getByText('Marcadores do Smart Play',{exact:true});
   await bookmarks.click();
   assert.ok(await p.getByRole('button',{name:/Relaxamento ·/}).count()>0);
   await p.goto(base+'functions/OCF-BOD-003/?ocf-lang=en-US');
   assert.equal(await p.locator('script[data-ocf-smart-play]').getAttribute('data-service-worker'),worker);
   assert.equal(await p.locator('audio[data-local-smart="OCF-BOD-003"]').getAttribute('data-format-sources'),formats);
   await p.getByRole('button',{name:'Smart Play settings',exact:true}).click();
   const en=p.getByRole('dialog',{name:'Smart Play',exact:true});
   assert.equal(await en.getByLabel('Relaxation',{exact:true}).inputValue(),'short');
   assert.equal(await p.locator('html').getAttribute('lang'),'en-US');
   assert.equal(await p.locator('script[src*="/pt-br/assets/smart-play-ui.js"]').count(),0);
   for(const [file,sha] of Object.entries(expected)){
    const response=await c.request.get(base+file);
    assert.equal(response.status(),200,file);
    assert.equal(digest(await response.body()),sha,file);
   }
   console.log(width+'px '+theme+': localized settings, real range 206 and playback, same English setting, same worker/recordings/app inputs.');
   await c.close();
  }
 }finally{ if(b)await b.close(); server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
})().catch(e=>{console.error(e);process.exitCode=1;});
