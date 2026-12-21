const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const source = path.resolve(process.argv[2]);
const preview = path.resolve(process.argv[3]);
const receipt = JSON.parse(fs.readFileSync(path.join(preview,'preview-receipt.json')));
assert.equal(Object.keys(receipt.routes).length,67);
assert.equal(receipt.publicActivation,false);
const prefix = '/ocf-website-staging/';
const mime = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript',
  '.css':'text/css', '.json':'application/json', '.txt':'text/plain; charset=utf-8', '.png':'image/png', '.svg':'image/svg+xml'};
const server = http.createServer((req, res) => {
  const request = new URL(req.url,'http://127.0.0.1').pathname;
  if (!request.startsWith(prefix)) return res.writeHead(404).end();
  const relative = request.slice(prefix.length);
  const root = relative.startsWith('pt-br/') ? preview : source;
  let file = path.resolve(root, relative);
  if (file !== root && !file.startsWith(root + '/')) return res.writeHead(404).end();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file,'index.html');
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const root = 'http://127.0.0.1:'+server.address().port+prefix;
  let browser;
  try {
    browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM || '/usr/bin/google-chrome',args:['--mute-audio']});
    for(const [width,theme] of [[390,'black'],[1280,'light']]){
      const ctx=await browser.newContext({viewport:{width,height:900},locale:'pt-BR'});
      await ctx.addInitScript(theme=>localStorage.setItem('ocf-theme',theme),theme);
      await ctx.route('**/*',route=>route.request().url().startsWith(root) ? route.continue():route.abort());
      const page=await ctx.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(root+'functions/OCF-BOD-003/');
      const originalAssets=await page.locator('audio').evaluateAll(items=>items.map(a=>a.dataset.formatSources));
      assert.ok(originalAssets.length>0);
      await page.goto(root+'pt-br/');
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      assert.equal(await page.locator('header a[href$="/pt-br/affirmations/"]').count(),2);
      await page.goto(root+'pt-br/functions/OCF-BOD-003/');
      assert.equal(await page.locator('html').getAttribute('lang'),'pt-BR');
      assert.match(await page.locator('h1').innerText(),/Alívio|Conforto/);
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      assert.deepEqual(await page.locator('audio').evaluateAll(items=>items.map(a=>a.dataset.formatSources)),originalAssets);
      const box=page.locator('#guia-transcricao-pt-br');
      await box.locator('summary').click();
      const script=await box.locator('[data-prompt-key]').allTextContents();
      assert.ok(script.length>30);
      const href=await box.locator('a[download]').getAttribute('href');
      const download=await ctx.request.get(new URL(href,root).href);
      const text=await download.text();
      assert.ok(download.ok() && script.every(line=>text.includes(line)));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.goto(root+'pt-br/affirmations/');
      assert.equal(await page.locator('h1').innerText(),'Afirmações');
      const pack=await page.evaluate(()=>window.ocfStagedPtBrAffirmations);
      assert.equal(pack.lines.length,783);
      const row=page.locator('.affirmation-card').first();
      await row.waitFor();
      const id=await row.getAttribute('data-affirmation-id');
      const first=pack.lines.find(item=>item.id===id);
      assert.equal(await row.locator('.affirmation-text').innerText(),first.text);
      const heart=row.locator('.affirmation-heart');
      await heart.click();
      await page.waitForFunction(id=>document.querySelector('[data-affirmation-id="'+id+'"] .affirmation-heart').getAttribute('aria-pressed')==='true',id);
      await page.goto(root+'pt-br/my-morning/');
      await page.locator('.morning-affirmation-list').getByText(first.text,{exact:true}).waitFor();
      await page.goto(root+'affirmations/');
      await page.waitForFunction(id=>document.querySelector('[data-affirmation-id="'+id+'"] .affirmation-heart')?.getAttribute('aria-pressed')==='true',id);
      const learn=root+'pt-br/learn/';
      await page.goto(learn);
      await page.locator('main a[href$="/pt-br/learn/glossary/"]').first().click();
      await page.waitForURL(learn+'glossary/');
      assert.equal(await page.locator('h1').innerText(),'Glossário');
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      assert.equal(await page.locator('[data-learn-entry]').count(),154);
      const glossQuery=page.locator('[data-learn-query]');
      await glossQuery.fill('ativacao');
      assert.equal(await page.locator('#activation').isVisible(),true);
      assert.equal(await page.locator('[data-learn-status]').innerText().then(t=>/entradas?/.test(t)),true);
      await glossQuery.fill('zzzz-impossivel');
      await page.locator('[data-learn-empty]').waitFor();
      await page.evaluate(()=>location.hash='access-channel');
      await page.waitForFunction(()=>document.querySelector('#access-channel details').open);
      assert.match(await page.locator('#access-channel > details > summary').innerText(),/Canal de acesso/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

      await page.goto(learn+'faq/');
      assert.equal(await page.locator('h1').innerText(),'Perguntas frequentes sobre as práticas');
      assert.equal(await page.locator('[data-learn-entry]').count(),118);
      await page.locator('[data-learn-query]').fill('estereo');
      assert.ok(await page.locator('.learn-row:visible').count()>0);
      await page.locator('[data-learn-query]').fill('');
      await page.locator('[data-learn-category]').selectOption({label:'Primeiros passos'});
      assert.match(await page.locator('#where-start > details > summary').innerText(),/Primeiros passos/);
      assert.ok(await page.locator('.learn-row:visible').count()<118);
      await page.locator('#where-start > details > summary').click();
      const cross=page.locator('#where-start a[href*="/pt-br/learn/glossary/#"]').first();
      const crossURL=new URL(await cross.getAttribute('href'),root).href;
      await cross.click();
      await page.waitForURL(crossURL);
      await page.waitForFunction(()=>document.getElementById(location.hash.slice(1))?.querySelector('details')?.open);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.goto(learn+'sources/');
      assert.equal(await page.locator('[data-learn-entry]').count(),130);
      assert.match(await page.locator('#W77 > details > summary').innerText(),/Gateway Intermediate Workbook/);
      await page.goto(learn+'history/miranon/');
      assert.equal(await page.locator('[data-learn-entry]').count(),50);
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(width+'px: shared theme, official English audio identity, Portuguese transcript/download, 783 affirmation IDs, same favorite across locales, and full Learn search/filters/links');
    }
    const request=await browser.newContext();
    for(const route of Object.values(receipt.routes)){
      const url=root+route.slice(1);
      const response=await request.request.get(url);
      assert.equal(response.status(),200,url);
      assert.match(await response.text(),/lang="pt-BR"/,url);
    }
    await request.close();
    console.log('All 67 Portuguese route pairs resolve on the staging mount.');
  } finally {
    if(browser)await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
