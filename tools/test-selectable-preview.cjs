const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const mount = '/ocf-website-staging/';
const stage = path.resolve(process.argv[2]);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const route = new URL(req.url, 'http://127.0.0.1').pathname;
  if (!route.startsWith(mount)) return res.writeHead(404).end();
  let file = path.resolve(stage, route.slice(mount.length));
  if (file !== stage && !file.startsWith(stage + '/')) return res.writeHead(404).end();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const root = 'http://127.0.0.1:' + server.address().port + mount;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome',
    headless: true, args: ['--mute-audio', '--disable-background-networking']});
  const go = async (page, route) => {
    await page.goto(root + route, {waitUntil: 'commit'}).catch(e => {if (!String(e).includes('ERR_ABORTED')) throw e;});
  };
  const picker = 'header.site-header > #ocf-staging-language';
  const open = async page => {
    const detail = page.locator(picker + ' details');
    if (await detail.getAttribute('open') === null) await detail.locator('summary').click();
  };
  const fits = async (page, target) => {
    const rect = await page.locator(target).boundingBox();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= page.viewportSize().width + 1, JSON.stringify(rect));
  };
  const choose = async (page, id) => {
    await open(page);
    await page.locator(picker + ' select').selectOption(id);
    await page.locator(picker + ' button').click();
  };
  try {
    for (const [width, theme] of [[360,'black'],[390,'dark'],[1280,'light']]) {
      const ctx = await browser.newContext({locale:'pt-BR', viewport:{width,height:900}});
      await ctx.route('**/*', r => r.request().url().startsWith(root) ? r.continue() : r.abort());
      await ctx.addInitScript(theme => {
        if (!sessionStorage.getItem('setup')) {
          localStorage.setItem('ocf-theme', theme);
          sessionStorage.setItem('setup', 'yes');
        }
      }, theme);
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const route = 'functions/OCF-BOD-003/?edition=0.3.0#listening';
      await go(page, route);
      await page.waitForURL(root + 'pt-br/' + route);
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');
      assert.match(await page.locator('meta[name="robots"]').first().getAttribute('content'), /noindex/);
      await fits(page, picker);
      await open(page);
      await fits(page, picker + ' .ocf-language-panel');
      assert.equal(await page.locator(picker + ' select').inputValue(), 'auto');
      await choose(page, 'es');
      await page.waitForURL(root + 'es/' + route);
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      await go(page, 'functions/');
      await page.waitForURL(root + 'es/functions/');
      await choose(page, 'en-US');
      await page.waitForURL(root + 'functions/');
      await page.reload();
      assert.equal(page.url(),root + 'functions/');
      await choose(page, 'auto');
      await page.waitForURL(root + 'pt-br/functions/');
      assert.equal(await page.evaluate(() => localStorage.getItem('ocf-site-language')), null);
      await go(page, 'pt-br/preparation-learning/');
      await page.waitForURL(root + 'pt-br/preparation-learning/');
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      await go(page, 'experiments/shared-clips-test/');
      await page.waitForURL(root + 'experiments/shared-clips-test/');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(width + 'px ' + theme + ': same guide in BR/ES/EN, no overflow, persistence, Browser default, untranslated fallback');
    }
    for (const locale of ['en-US','pt-PT','pt','fr-FR','es-MX']) {
      const ctx = await browser.newContext({locale});
      const p = await ctx.newPage();
      await go(p, '');
      await p.waitForURL(root + (locale === 'es-MX' ? 'es/' : ''));
      await go(p, 'pt-br/');
      await p.waitForURL(root+'pt-br/');
      await ctx.close();
    }
    const ctx = await browser.newContext({locale:'pt-BR',javaScriptEnabled:false});
    const p = await ctx.newPage();
    await go(p, '');
    await p.waitForURL(root);
    await open(p);
    await p.locator(picker + ' noscript a[lang="pt-BR"]').click();
    await p.waitForURL(root+'pt-br/');
    await ctx.close();
    console.log('Exact pt-BR auto-match; no generic Portuguese or pt-PT redirect; direct PT links and JS-off access work');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => {console.error(e);process.exitCode=1});
