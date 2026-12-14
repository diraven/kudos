// Drives the real page in Chromium: builder, viewer, embed, and hostile links.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { encode } from '../src/codec.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const shots = process.env.SHOTS;

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, path.endsWith('/') ? `${path}index.html` : path));
    res.writeHead(200, { 'content-type': types[extname(path) || '.html'] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const home = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
const errors = [];
async function page(url, options = {}) {
  const p = await browser.newPage({ deviceScaleFactor: 2, ...options });
  p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${url}: ${m.text()}`));
  await p.goto(url);
  return p;
}

try {
  // builder
  const b = await page(home, { viewport: { width: 1100, height: 900 } });
  // the card starts as a calm, faded example: nothing is red before anyone has tried
  const red = (sel) => b.waitForSelector(`${sel}[aria-invalid="true"]`);
  const fine = (sel) => b.waitForSelector(`${sel}[aria-invalid="false"]`);
  await fine('.badge textarea.title');
  assert.equal(await b.inputValue('.badge textarea.title'), '');
  assert.equal(await b.inputValue('.tier-pick select'), 'common');
  assert.equal(await b.inputValue('.output input'), '');
  assert.equal(await b.locator('.problem').count(), 0);
  // a button on an unfinished badge shows what's missing in red and goes to the first of it
  await b.click('.actions button.primary');
  await red('.badge textarea.title');
  await red('.badge input.to');
  assert.equal(await b.$eval('.badge textarea.title', (n) => getComputedStyle(n).borderTopColor), 'rgb(224, 49, 49)');
  assert.equal(await b.evaluate(() => document.activeElement.classList.contains('title')), true);
  // the date is today's, shown as the badge will show it, and not a field
  assert.equal(await b.locator('.badge input.when').count(), 0);
  assert.equal(await b.textContent('.badge .foot .when'), new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()));
  // fixing a field clears its red at once
  await b.fill('.badge textarea.title', 'First steps');
  await fine('.badge textarea.title');
  await b.fill('.badge input.to', 'DiRaven');
  await fine('.badge input.to');
  await b.waitForFunction(() => document.querySelector('.output input').value.includes('#1.'));
  // an icon longer than one emoji or two letters is wrong, even while the title is empty
  await b.fill('.badge textarea.title', '');
  await b.click('.badge .emblem');
  await b.fill('.own-icon input', 'abc');
  await red('.badge .emblem');
  await red('.badge textarea.title');
  assert.equal(await b.inputValue('.output input'), '');
  await b.fill('.own-icon input', 'DR');
  await fine('.badge .emblem');
  await b.click('.badge .emblem');
  await b.fill('.badge textarea.title', 'Úřad Survivor');
  await b.selectOption('.tier-pick select', 'epic');
  await b.waitForFunction(() => document.querySelector('.badge.editing.tier-epic'));
  // the card is the editor: no second copy of it
  assert.equal(await b.locator('.badge').count(), 1);

  // the emoji picker opens on the card's emblem, searches in the page's language and in English, and fills the icon
  await b.click('.badge .emblem');
  await b.fill('.emoji-picker input[type="search"]', 'butterfly');
  await b.click('.emoji-grid button[aria-label="butterfly"]');
  await b.waitForFunction(() => document.querySelector('.badge .icon')?.textContent === '🦋');
  assert.ok(await b.isHidden('.emoji-picker'));
  // unique badges only come signed, so the menu doesn't offer them
  assert.equal(await b.locator('option[value="unique"]').count(), 0);
  const link = await b.inputValue('.output input');
  assert.match(link, /#1\.[A-Za-z0-9_-]+$/);
  if (shots) await b.screenshot({ path: `${shots}/builder.png`, fullPage: true });
  await b.fill('.badge textarea.title', '');
  await red('.badge textarea.title');
  assert.equal(await b.inputValue('.output input'), '');

  // viewer
  const v = await page(link, { viewport: { width: 420, height: 800 } });
  await v.waitForSelector('.badge.big.tier-epic');
  assert.equal(await v.textContent('.badge.big .title'), 'Úřad Survivor');
  if (shots) { await v.waitForTimeout(3000); await v.screenshot({ path: `${shots}/viewer.png` }); }

  // the share image is the same card drawn into a 1200×630 PNG
  const [download] = await Promise.all([v.waitForEvent('download'), v.click('button:text("Download image")')]);
  const png = await readFile(await download.path());
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length > 20000, `the image has content (${png.length} bytes)`);
  if (shots) await writeFile(`${shots}/share.png`, png);

  // embed
  const e = await page(link.replace('#', '?embed#'), { viewport: { width: 440, height: 176 } });
  await e.waitForSelector('a.badge[target="_blank"]');
  if (shots) await e.screenshot({ path: `${shots}/embed.png` });

  // hostile content renders as text
  const evil = '<img src=x onerror="window.pwned=1">';
  const x = await page(`${home}#${await encode({ t: evil, d: evil, to: evil })}`);
  await x.waitForSelector('.badge.big');
  assert.equal(await x.textContent('.badge.big .title'), evil);
  assert.equal(await x.evaluate(() => window.pwned), undefined);
  assert.equal(await x.locator('.badge img').count(), 0);

  // the recipient is named, never addressed: no vocative to get wrong
  const named = await page(`${home}#${await encode({ t: 'Present Perfect', to: 'Iva', by: 'diraven', on: '2026-12-08' })}`);
  await named.waitForSelector('.badge.big');
  assert.equal(await named.textContent('.kicker'), 'Achievement unlocked!');
  // the achiever sits in the tier band; the giver signs off beside the date, each spelled out on hover
  assert.equal(await named.textContent('.badge.big .band .to'), 'Iva');
  assert.equal(await named.getAttribute('.badge.big .band .to', 'title'), 'Unlocked by Iva');
  assert.equal(await named.textContent('.badge.big .foot'), '— diraven, 8 Dec 2026');
  assert.equal(await named.getAttribute('.badge.big .foot .by', 'title'), 'From diraven');

  // Czech browsers get Czech, with names left as typed; the picker switches and remembers
  const cs = await page(`${home}#${await encode({ t: 'Present Perfect', r: 'epic', to: 'Iva', by: 'diraven', on: '2026-12-08' })}`, { locale: 'cs-CZ' });
  await cs.waitForSelector('.badge.big');
  assert.equal(await cs.textContent('.kicker'), 'Úspěch odemčen!');
  assert.match(await cs.textContent('.badge.big .tier-label'), /^Epický úspěch/);
  assert.equal(await cs.getAttribute('.badge.big .band .to', 'title'), 'Odemčeno: Iva');
  assert.match(await cs.textContent('.badge.big .foot'), /^— diraven, 8\. /);
  await cs.selectOption('select.lang', 'uk');
  await cs.waitForSelector('.kicker:text("Досягнення відкрито!")');
  await cs.reload();
  await cs.waitForSelector('.kicker:text("Досягнення відкрито!")');
  const csBuilder = await page(home, { locale: 'cs-CZ' });
  await csBuilder.fill('.badge textarea.title', '');
  // a field left empty turns red without any button
  await csBuilder.waitForSelector('.badge textarea.title[aria-invalid="false"][placeholder="První krůčky"]');
  await csBuilder.focus('.badge input.to');
  await csBuilder.click('.badge textarea.title');
  await csBuilder.click('.edit-hint');
  await csBuilder.waitForSelector('.badge textarea.title[aria-invalid="true"]');
  await csBuilder.waitForSelector('.badge input.to[aria-invalid="true"]');
  await csBuilder.click('.badge .emblem');
  await csBuilder.fill('.emoji-picker input[type="search"]', 'motýl');
  await csBuilder.waitForSelector('.emoji-grid button[aria-label="motýl"]');
  await csBuilder.fill('.emoji-picker input[type="search"]', 'cat');
  await csBuilder.waitForSelector('.emoji-grid button[aria-label="kočka"]');
  await csBuilder.keyboard.press('Escape');
  assert.ok(await csBuilder.isHidden('.emoji-picker'));

  const de = await page(`${home}#${await encode({ t: 'Freie Fahrt', r: 'epic', to: 'Lola', by: 'diraven', on: '2026-12-11' })}`, { locale: 'de-DE' });
  await de.waitForSelector('.badge.big');
  assert.equal(await de.textContent('.kicker'), 'Erfolg freigeschaltet!');
  assert.match(await de.textContent('.badge.big .tier-label'), /^Epischer Erfolg/);
  assert.equal(await de.getAttribute('.badge.big .band .to', 'title'), 'Freigeschaltet von Lola');
  assert.match(await de.textContent('.badge.big .foot'), /^— diraven, 11\. /);

  const pl = await page(`${home}#${await encode({ t: 'Left 4 Bed', r: 'rare', to: 'kwx17', by: 'diraven', on: '2026-12-04' })}`, { locale: 'pl-PL' });
  await pl.waitForSelector('.badge.big');
  assert.equal(await pl.textContent('.kicker'), 'Osiągnięcie odblokowane!');
  assert.match(await pl.textContent('.badge.big .tier-label'), /^Rzadkie osiągnięcie/);
  assert.equal(await pl.getAttribute('.badge.big .band .to', 'title'), 'Odblokowano: kwx17');
  assert.equal(await pl.textContent('.badge.big .foot'), '— diraven, 4 gru 2026');

  // "Why?" opens the story (English until translated) and closes with Escape
  await csBuilder.click('button.why-link');
  await csBuilder.waitForSelector('dialog.why[lang="en"] h2:text("Why")');
  assert.ok(await csBuilder.isVisible('dialog.why .why-foot[lang="cs"] a[href="https://github.com/diraven/kudos"]'));
  assert.ok(await csBuilder.isVisible('dialog.why .why-foot a[href="https://savelife.in.ua/en/donate-en/"]:text("Vrať se živý")'));
  await csBuilder.keyboard.press('Escape');
  await csBuilder.waitForSelector('dialog.why', { state: 'detached' });

  // the emoji page: the picker shown open, in the asked language; a click copies the emoji and keeps it open
  const em = await page(`${home}emoji/?lang=uk`, { viewport: { width: 1100, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await em.waitForSelector('h1:text("Емодзі")');
  await em.waitForSelector('.emoji-grid button[role="option"]');
  await em.fill('.emoji-picker input[type="search"]', 'метелик');
  await em.click('.emoji-grid button[aria-label="метелик"]');
  await em.waitForSelector('.toast:text("🦋 скопійовано")');
  assert.equal(await em.evaluate(() => navigator.clipboard.readText()), '🦋');
  assert.ok(await em.isVisible('.emoji-picker'));
  assert.equal(await em.getAttribute('footer a', 'href'), home);
  // every page ends with the same footer: the pages, why, the source, the donation, and the language
  for (const [p, current] of [[b, 'Kudos'], [v, null], [em, 'Емодзі']]) {
    assert.equal(await p.locator('footer.site-foot').count(), 1);
    assert.equal(await p.locator('footer.site-foot select.lang').count(), 1);
    assert.equal(await p.locator('footer.site-foot button.why-link').count(), 1);
    assert.equal(await p.locator('select.lang').count(), 1);
    const here = await p.locator('footer.site-foot a[aria-current="page"]').allTextContents();
    assert.deepEqual(here, current ? [current] : []);
  }
  if (shots) await em.screenshot({ path: `${shots}/emoji.png` });
  // a one-letter search matches thousands: the grid draws a page and adds more as it scrolls
  await em.fill('.emoji-picker input[type="search"]', 's');
  await em.waitForFunction(() => document.querySelectorAll('.emoji-grid button').length >= 120);
  const count = () => em.evaluate(() => document.querySelectorAll('.emoji-grid button').length);
  const first = await count();
  assert.ok(first < 1000, `drew ${first} at once`);
  await em.evaluate(() => { const grid = document.querySelector('.emoji-grid'); grid.scrollTop = grid.scrollHeight; });
  await em.waitForFunction((n) => document.querySelectorAll('.emoji-grid button').length > n, first);

  // sdk: another page draws embed cards from links, in a shadow root, skipping broken ones
  const sdk = await page(`${home}?lang=en`, { viewport: { width: 700, height: 400 } });
  const drawn = await sdk.evaluate(async ([good]) => {
    const kudos = await import('/src/sdk.js');
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const count = await kudos.shelf(host, [good, '1.garbage'], { lang: 'cs' });
    const card = host.shadowRoot.querySelector('a.badge');
    await new Promise((done) => setTimeout(done, 200));
    return { count, href: card.href, label: card.querySelector('.tier-label').textContent, border: getComputedStyle(card).borderLeftWidth };
  }, [link]);
  assert.equal(drawn.count, 1);
  assert.equal(drawn.href, `https://kudos.diraven.com/#${link.split('#')[1]}`);
  assert.equal(drawn.border, '4px');
  assert.match(drawn.label, /úspěch|Úspěch/i);

  // unsigned unique and garbage links get an error page
  for (const bad of [await encode({ t: 'Fake', r: 'unique' }), '1.garbage', '9.abc']) {
    const p = await page(`${home}#${bad}`);
    await p.waitForSelector('.error');
  }

  assert.deepEqual(errors, []);
  console.log('browser tests passed');
} finally {
  await browser.close();
  server.close();
}
