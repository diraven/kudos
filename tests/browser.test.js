// Drives the real page in Chromium: builder, viewer, embed, and hostile links.
// SHOTS=<folder> saves pictures of it.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { encode } from '../src/codec.js';
import { clipboard, errors, home, page, shots, stop } from './chromium.js';

try {
  // builder
  const pasted = (p) => p.evaluate(() => navigator.clipboard.readText());
  const b = await page(home, { viewport: { width: 1100, height: 900 }, ...clipboard });
  // the card starts as a calm, faded example: nothing is red before anyone has tried
  const red = (sel) => b.waitForSelector(`${sel}[aria-invalid="true"]`);
  const fine = (sel) => b.waitForSelector(`${sel}[aria-invalid="false"]`);
  await fine('.badge textarea.title');
  assert.equal(await b.inputValue('.badge textarea.title'), '');
  assert.equal(await b.inputValue('.tier-pick select'), 'common');
  // a button on an unfinished badge shows what's missing in red and goes to the first of it
  await b.click('.editor .actions .btn');
  await red('.badge textarea.title');
  // and says so; the recipient can stay empty
  await b.waitForSelector('.problem:text("need a title")');
  await fine('.badge input.to');
  assert.equal(await b.$eval('.badge textarea.title', (n) => getComputedStyle(n).borderTopColor), 'rgb(224, 49, 49)');
  assert.equal(await b.evaluate(() => document.activeElement.classList.contains('title')), true);
  // the date is today's, shown as the badge will show it, and not a field
  assert.equal(await b.locator('.badge input.when').count(), 0);
  assert.equal(await b.textContent('.badge .when'), new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()));
  // fixing a field clears its red at once
  await b.fill('.badge textarea.title', 'First steps');
  await fine('.badge textarea.title');
  await b.waitForSelector('.problem', { state: 'detached' });
  await b.fill('.badge input.to', 'DiRaven');
  // an icon longer than one emoji or two letters is wrong, even while the title is empty
  await b.fill('.badge textarea.title', '');
  // the emoji may still be loading, which takes nothing away from someone typing
  await b.route('**/en.js', async (route) => { await new Promise((done) => setTimeout(done, 300)); await route.continue(); });
  await b.click('.badge .emblem');
  await b.focus('.own-icon input');
  await b.waitForSelector('.emoji-grid button');
  assert.equal(await b.evaluate(() => document.activeElement.name), 'i');
  await b.fill('.own-icon input', 'abc');
  await red('.badge .emblem');
  await red('.badge textarea.title');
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
  await b.waitForFunction(() => document.querySelector('.badge .card-icon')?.textContent === '🦋');
  assert.ok(await b.isHidden('.emoji-picker'));
  // unique badges only come signed, so the menu doesn't offer them
  assert.equal(await b.locator('option[value="unique"]').count(), 0);
  // a link can be copied without keeping the kudos
  await b.click('.actions button:text("Copy link")');
  await b.waitForSelector('.toast');
  const link = await pasted(b);
  assert.equal(await b.evaluate(() => localStorage.getItem('kudos-collection')), null);
  assert.match(link, /#1\.[A-Za-z0-9_-]+$/);
  if (shots) await b.screenshot({ path: `${shots}/builder.png`, fullPage: true });
  await b.fill('.badge textarea.title', '');
  await red('.badge textarea.title');

  // viewer
  const v = await page(link, { viewport: { width: 420, height: 800 } });
  await v.waitForSelector('.badge.big.tier-epic');
  assert.equal(await v.textContent('.badge.big .title'), 'Úřad Survivor');
  if (shots) { await v.waitForTimeout(3000); await v.screenshot({ path: `${shots}/viewer.png` }); }

  // the share image is the same card drawn into a 1200×630 PNG
  const [download] = await Promise.all([v.waitForEvent('download'), v.click('.more > button').then(() => v.click('button:text("Download image")'))]);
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

  // who gave it and when, as drawn
  const foot = async (p) => (await p.locator('.badge.big .card-foot text').allTextContents()).join('');
  // the recipient is named, never addressed: no vocative to get wrong
  const named = await page(`${home}#${await encode({ t: 'Present Perfect', to: 'Iva', by: 'diraven', on: '2026-12-08' })}`);
  await named.waitForSelector('.badge.big');
  assert.equal(await named.textContent('.kicker'), 'Kudos unlocked!');
  // the achiever sits in the tier band; the giver signs off beside the date, each spelled out on hover
  assert.equal(await named.textContent('.badge.big .card-to text'), 'Iva');
  assert.equal(await named.textContent('.badge.big .card-to title'), 'Unlocked by Iva');
  assert.equal(await foot(named), '— diraven, 8 Dec 2026');
  assert.equal(await named.textContent('.badge.big .card-by title'), 'From diraven');

  // Czech browsers get Czech, with names left as typed; the picker switches and remembers
  const cs = await page(`${home}#${await encode({ t: 'Present Perfect', r: 'epic', to: 'Iva', by: 'diraven', on: '2026-12-08' })}`, { locale: 'cs-CZ' });
  await cs.waitForSelector('.badge.big');
  assert.equal(await cs.textContent('.kicker'), 'Kudos odemčeno!');
  assert.match(await cs.textContent('.badge.big .tier-label'), /^Epické kudos/);
  assert.equal(await cs.textContent('.badge.big .card-to title'), 'Odemčeno: Iva');
  assert.match(await foot(cs), /^— diraven, 8\. /);
  await cs.goto(`${home}#profile`);
  await cs.selectOption('select.lang', 'uk');
  await cs.goBack();
  await cs.waitForSelector('.kicker:text("Кудос відкрито!")');
  await cs.reload();
  await cs.waitForSelector('.kicker:text("Кудос відкрито!")');
  const csBuilder = await page(home, { locale: 'cs-CZ' });
  await csBuilder.fill('.badge textarea.title', '');
  // a field left empty turns red without any button
  await csBuilder.waitForSelector('.badge textarea.title[aria-invalid="false"][placeholder="První kudos"]');
  await csBuilder.click('.badge textarea.title');
  await csBuilder.click('.hint');
  await csBuilder.waitForSelector('.badge textarea.title[aria-invalid="true"]');
  await csBuilder.click('.badge .emblem');
  await csBuilder.fill('.emoji-picker input[type="search"]', 'motýl');
  await csBuilder.waitForSelector('.emoji-grid button[aria-label="motýl"]');
  await csBuilder.fill('.emoji-picker input[type="search"]', 'cat');
  await csBuilder.waitForSelector('.emoji-grid button[aria-label="kočka"]');
  await csBuilder.keyboard.press('Escape');
  assert.ok(await csBuilder.isHidden('.emoji-picker'));

  const de = await page(`${home}#${await encode({ t: 'Freie Fahrt', r: 'epic', to: 'Lola', by: 'diraven', on: '2026-12-11' })}`, { locale: 'de-DE' });
  await de.waitForSelector('.badge.big');
  assert.equal(await de.textContent('.kicker'), 'Kudos freigeschaltet!');
  assert.match(await de.textContent('.badge.big .tier-label'), /^Episches Kudos/);
  assert.equal(await de.textContent('.badge.big .card-to title'), 'Freigeschaltet von Lola');
  assert.match(await foot(de), /^— diraven, 11\. /);

  const pl = await page(`${home}#${await encode({ t: 'Left 4 Bed', r: 'rare', to: 'kwx17', by: 'diraven', on: '2026-12-04' })}`, { locale: 'pl-PL' });
  await pl.waitForSelector('.badge.big');
  assert.equal(await pl.textContent('.kicker'), 'Kudos odblokowany!');
  assert.match(await pl.textContent('.badge.big .tier-label'), /^Rzadki kudos/);
  assert.equal(await pl.textContent('.badge.big .card-to title'), 'Odblokowano: kwx17');
  assert.equal(await foot(pl), '— diraven, 4 gru 2026');

  // "Why?" opens the story (English until translated) and closes with Escape
  await csBuilder.click('footer button');
  await csBuilder.waitForSelector('dialog[lang="en"] h2:text("Why")');
  assert.ok(await csBuilder.isVisible('dialog .foot[lang="cs"] a[href="https://github.com/diraven/kudos"]'));
  assert.ok(await csBuilder.isVisible('dialog .foot a[href="https://savelife.in.ua/en/donate-en/"]:text("Vrať se živý")'));
  await csBuilder.click('dialog .close');
  await csBuilder.waitForSelector('dialog', { state: 'detached' });
  // the focus is back on what opened it
  assert.equal(await csBuilder.evaluate(() => Boolean(document.activeElement.closest('footer'))), true);

  // the emoji page: the picker shown open, in the asked language; a click copies the emoji and keeps it open
  const em = await page(`${home}emoji/?lang=uk`, { viewport: { width: 1100, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await em.waitForSelector('h1:text("Емодзі")');
  await em.waitForSelector('.emoji-grid button[role="option"]');
  await em.fill('.emoji-picker input[type="search"]', 'метелик');
  await em.click('.emoji-grid button[aria-label="метелик"]');
  await em.waitForSelector('.toast:text("🦋 скопійовано")');
  assert.equal(await em.evaluate(() => navigator.clipboard.readText()), '🦋');
  assert.ok(await em.isVisible('.emoji-picker'));
  assert.equal(await em.getAttribute('.logo', 'href'), `${home}#`);
  // every page ends with the same footer, and starts with the same header
  for (const p of [b, v, em]) {
    assert.equal(await p.locator('header .logo').textContent(), 'Kudos!');
    assert.equal(await p.locator('footer').count(), 1);
    assert.equal(await p.locator('footer button').count(), 1);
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
    return { count, href: card.href, label: card.querySelector('.tier-label').textContent, drawn: card.querySelector('.card-title').textContent, fits: Math.abs(card.querySelector('svg').getBoundingClientRect().width - card.getBoundingClientRect().width) < 0.1 };
  }, [link]);
  assert.equal(drawn.count, 1);
  assert.equal(drawn.href, `https://kudos.diraven.com/#${link.split('#')[1]}`);
  assert.equal(drawn.drawn, 'Úřad Survivor');
  assert.equal(drawn.fits, true);
  assert.match(drawn.label, /^Epické kudos/);

  // and does so on a page that reads from right to left with larger text, and while its stylesheet is still on its way
  const arrived = Promise.withResolvers();
  await sdk.route('**/src/style.css', async (route) => { await arrived.promise; await route.continue(); });
  const shape = () => sdk.evaluate(() => {
    const card = document.body.firstChild.shadowRoot.querySelector('.badge'), box = card.getBoundingClientRect(), label = card.querySelector('.card-label').getBoundingClientRect();
    return { height: card.offsetHeight, inside: label.left > box.left && label.right < box.right };
  });
  await sdk.evaluate(async (good) => {
    document.documentElement.style.fontSize = '24px';
    const host = document.createElement('div');
    host.dir = 'rtl';
    document.body.replaceChildren(host);
    await (await import('/src/sdk.js')).shelf(host, [good], { lang: 'en' });
  }, link);
  const early = await shape();
  await sdk.waitForTimeout(300);
  assert.deepEqual(await shape(), early);
  arrived.resolve();
  await sdk.waitForFunction(() => getComputedStyle(document.body.firstChild.shadowRoot.querySelector('.badge')).borderRadius === '21px');
  assert.equal((await shape()).inside, true);

  // unsigned unique and garbage links get an error page
  for (const bad of [await encode({ t: 'Fake', r: 'unique' }), '1.garbage', '9.abc']) {
    const p = await page(`${home}#${bad}`);
    await p.waitForSelector('.error');
  }

  assert.deepEqual(errors, []);
  console.log('browser tests passed');
} finally {
  await stop();
}
