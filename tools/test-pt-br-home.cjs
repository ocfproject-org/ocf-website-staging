const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const source = path.resolve(process.argv[2]);
const preview = path.resolve(process.argv[3], 'pt-br/index.html');
const prefix = '/ocf-website-staging/';
const mime = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript',
  '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml'};
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (!pathname.startsWith(prefix)) return res.writeHead(404).end();
  let file = path.resolve(source, pathname.slice(prefix.length));
  if (file !== source && !file.startsWith(source + '/')) return res.writeHead(404).end();
  if (pathname === prefix + 'pt-br/') file = preview;
  else if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const root = 'http://127.0.0.1:' + server.address().port + prefix;
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/google-chrome',
      headless:true,args:['--mute-audio']});
    for (const [width, theme] of [[390, 'black'], [1280, 'light']]) {
      const ctx = await browser.newContext({viewport:{width,height:900},locale:'pt-BR'});
      await ctx.addInitScript(theme => localStorage.setItem('ocf-theme',theme), theme);
      await ctx.route('**/*', route => route.request().url().startsWith(root) ?
        route.continue() : route.abort());
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(root);
      const english = await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor);
      const englishStyles = await page.locator('link[rel=stylesheet]').evaluateAll(
        links => links.map(link => link.href));
      const response = await page.goto(root + 'pt-br/');
      assert.equal(response.status(),200);
      assert.equal(await page.locator('html').getAttribute('lang'),'pt-BR');
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      assert.equal(await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor),english);
      assert.deepEqual(await page.locator('link[rel=stylesheet]').evaluateAll(
        links => links.map(link => link.href)),englishStyles);
      assert.match(await page.locator('h1').innerText(), /Áudios guiados para foco,\s+relaxamento e descanso/);
      assert.equal(await page.locator('main strong').getByText('Ative o relaxamento').count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.getByRole('button',{name:'Preferências',exact:true}).click();
      const prefs = page.getByRole('dialog');
      assert.match(await prefs.innerText(), /Edição do áudio/);
      await prefs.getByRole('button',{name:'Fechar preferências'}).click();
      const start = page.locator('main a').filter({hasText:'Comece aqui'}).first();
      assert.equal(await start.getAttribute('hreflang'),'en-US');
      await start.click();
      await page.waitForURL(root + 'start/');
      assert.equal(await page.locator('html').getAttribute('lang'),'en-US');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(width +'px: shared theme, Portuguese home and cue, Preferences, and live English route parity passed');
    }
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {console.error(error);process.exitCode=1;});
