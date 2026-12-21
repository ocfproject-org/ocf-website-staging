/* Run against the staging projection with PLAYWRIGHT set to the installed package. */
const assert = require('node:assert/strict');
const { chromium, firefox } = require(process.env.PLAYWRIGHT || 'playwright');

const base = process.env.STAGE_URL || 'http://127.0.0.1:8000/ocf-website-staging/';
const prep = locale => new URL((locale ? locale + '/' : '') + 'preparation-learning/', base);
const picker = 'form[data-ocf-language-picker]';
const waitFor = async (page, source, target, fragment, targetLocale, { lateHash = false } = {}) => {
  const sourceURL = prep(source);
  sourceURL.search = '?section-test=1';
  if (!lateHash) sourceURL.hash = fragment;
  await page.goto(sourceURL.href);
  if (lateHash) {
    await page.evaluate(value => { location.hash = value; }, fragment);
    assert.equal(new URL(page.url()).hash.slice(1), fragment);
  }
  const summary = page.locator('#ocf-staging-language summary');
  if (await summary.count()) await summary.click();
  const form = page.locator(picker);
  await form.locator('select').selectOption(targetLocale);
  await Promise.all([
    page.waitForURL(url => url.pathname === prep(target).pathname),
    form.locator('button').click(),
  ]);
  const url = new URL(page.url());
  assert.equal(url.search, '?section-test=1');
  return url.hash.slice(1);
};

async function check(browser, id) {
  for (const [source, target, from, to, locale, heading, lateHash] of [
    ['es', 'pt-br', 'guion-es', 'preparacao-roteiro-pt-br', 'pt-BR', /roteiro/i],
    ['pt-br', 'es', 'preparacao-roteiro-pt-br', 'guion-es', 'es', /guion/i],
    ['es', '', 'guion-es', 'listen', 'en-US', /listen/i],
    ['pt-br', '', 'preparacao-roteiro-pt-br', 'listen', 'en-US', /listen/i],
    ['es', 'pt-br', 'listen', 'listen', 'pt-BR', /ouça/i],
    ['es', 'pt-br', 'guion-es', 'preparacao-roteiro-pt-br', 'pt-BR', /roteiro/i, true],
    ['es', 'pt-br', 'unregistered-fragment', 'unregistered-fragment', 'pt-BR', null],
  ]) {
    const page = await browser.newPage({locale: 'en-US', viewport: {width: 390, height: 820}});
    try {
      assert.equal(await waitFor(page, source, target, from, locale, { lateHash }), to);
      if (heading) {
        const section = page.locator('#' + to);
        assert.equal(await section.count(), 1);
        assert(await section.isVisible());
        assert.match(await section.locator('h1,h2,h3').first().innerText(), heading);
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('ocf-site-language')), locale);
    } finally {
      await page.close();
    }
  }
  console.log(id + ': seven real language selections passed');
}

(async () => {
  for (const [id, engine, executablePath] of [
    ['Chromium', chromium, process.env.OCF_CHROME],
    ['Firefox', firefox, process.env.OCF_FIREFOX],
  ]) {
    const browser = await engine.launch({headless: true, executablePath});
    try { await check(browser, id); } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
