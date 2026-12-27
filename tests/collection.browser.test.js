// Drives the collection in Chromium: keeping kudos, changing them, finding them, and taking them elsewhere.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { encode, open, sign, toB64url } from '../src/codec.js';
import config from '../src/config.js';
import { clipboard, errors, home, page, preview, shots, stop } from './chromium.js';

const evil = '<img src=x onerror="window.pwned=1">';

try {
  // the collection: save what the editor made, and land on its card
  const c = await page(home, { viewport: { width: 390, height: 844 }, ...clipboard });
  const make = async (title, tier = 'common') => {
    await c.fill('.badge textarea.title', title);
    await c.fill('.badge input.to', 'Me');
    await c.selectOption('.tier-pick select', tier);
    await c.click('.editor .actions .btn');
    await c.waitForSelector(`.viewer .badge.big .title:text-is("${title}")`);
  };
  const shown = (text) => c.waitForSelector(`.count span:text("${text}")`);
  const pick = async (label) => { await c.click('.more > button'); await c.click(`.more-list button:text-is("${label}")`); };
  await c.click('.label.new');
  await c.fill('#new-tag', 'work');
  // a tag still being typed is not lost on save
  await make('Inbox Hiro', 'legendary');
  // the first one earns one from the site
  await c.waitForSelector('dialog .badge .title:text-is("First kudos")');
  if (shots) { await c.waitForTimeout(3000); await c.screenshot({ path: `${shots}/first.png` }); }
  await c.keyboard.press('Escape');
  const labels = (p) => p.locator('.labels > button.label:not(.new)').allTextContents();
  const kind = (p, value) => p.waitForFunction((want) => document.querySelector('.labels select')?.value === want, value);
  assert.deepEqual(await labels(c), ['work×']);
  await kind(c, 'mine');
  // the address is the kudos' own link, so it can be shared as it is
  const old = c.url();
  assert.match(old, /#1\./);
  if (shots) await c.screenshot({ path: `${shots}/entry.png` });

  // the site's one can go like any other, and no later kudos bring it back
  await c.click('nav a.all');
  await c.click('.cards .badge:has-text("First kudos")');
  await kind(c, 'received');
  await pick('Remove from collection');
  await c.goto(old);

  // an edit keeps the entry: its old link opens the new version, and can still be seen as it came
  await pick('Edit');
  await c.fill('.badge textarea.title', 'Inbox Hero');
  await c.selectOption('.tier-pick select', 'epic');
  await c.reload();
  assert.equal(await c.inputValue('.tier-pick select'), 'epic');
  assert.equal(await c.inputValue('.badge textarea.title'), 'Inbox Hero');
  await c.click('.editor .actions .btn');
  await c.waitForSelector('.viewer .title:text-is("Inbox Hero")');
  await c.goto(old);
  await c.waitForSelector('.viewer .title:text-is("Inbox Hero")');
  await c.click('button:text("Show the link as it came")');
  await c.waitForSelector('.viewer .title:text-is("Inbox Hiro")');
  await c.click('button:text("Show my version")');
  await c.waitForSelector('.viewer .title:text-is("Inbox Hero")');

  // the list has it now; a link from someone is added to it, once
  await c.click('nav a.all');
  await shown('Showing 1 of 1');
  const sent = await encode({ t: 'Plant Parent', r: 'epic', to: 'Me', by: 'Lena', on: '2025-03-04' });
  await c.goto(`${home}#${sent}`);
  // the confetti of the first look doesn't come back when the card is added
  await c.waitForSelector('.confetti', { state: 'attached' });
  await c.waitForSelector('.confetti', { state: 'detached' });
  await c.click('button:text("Add to my collection")');
  await kind(c, 'received');
  assert.equal(await c.locator('.confetti').count(), 0);
  await c.reload();
  await c.waitForSelector('.actions .btn:text("Copy link")');
  await c.click('nav a.all');
  await shown('Showing 2 of 2');

  // the filters narrow it, and clear again
  const option = (name) => c.click(`.filters label:has(span:text-is("${name}"))`);
  await c.click('.toggle');
  // all but the first group start folded
  assert.equal(await c.locator('.filters details[open]').count(), 1);
  for (const group of ['Year', 'Tags']) await c.click(`.filters summary:text-is("${group}")`);
  await option('2025');
  await shown('Showing 1 of 2');
  assert.equal(await c.textContent('.cards .title'), 'Plant Parent');
  await option('work');
  await c.waitForSelector('.empty');
  await c.click('.count .label:text("work")');
  // and stay while a card is looked at
  await c.click('.cards .badge');
  await c.click('nav a.all');
  await shown('Showing 1 of 2');
  await c.click('button:text("Clear filters")');
  await shown('Showing 2 of 2');
  // mine, sent or received is always just one of them
  await c.click('.toggle');
  await option('received');
  await shown('Showing 1 of 2');
  await option('mine');
  await shown('Showing 1 of 2');
  assert.equal(await c.textContent('.cards .title'), 'Inbox Hero');
  await option('All');
  await shown('Showing 2 of 2');

  // on a card, its labels change at once
  await c.click('.cards .badge:has-text("Plant Parent")');
  await c.selectOption('.labels select', 'sent');
  await c.click('.label.new');
  await c.click('.label.new:text("+ work")');
  await c.fill('#new-tag', 'home');
  await c.keyboard.press('Enter');
  await c.waitForSelector('.label:text("home")');
  await c.click('.label:text("work")');
  await c.waitForSelector('.label:text("work")', { state: 'detached' });
  await c.reload();
  await kind(c, 'sent');
  assert.deepEqual(await labels(c), ['home×']);
  if (shots) { await c.waitForTimeout(3000); await c.screenshot({ path: `${shots}/labels.png` }); }

  // tags are renamed for every kudos; a deleted one can be brought back
  await c.goto(`${home}#tags`);
  await c.fill('input[aria-label="Rename: work"]', 'office');
  await c.keyboard.press('Enter');
  await c.waitForSelector('input[aria-label="Rename: office"]');
  await c.click('form:has(input[aria-label="Rename: office"]) .danger');
  await c.waitForSelector('input[aria-label="Rename: office"]', { state: 'detached' });
  await c.click('.toast button:text("Undo")');
  await c.waitForSelector('input[aria-label="Rename: office"]');
  if (shots) await c.screenshot({ path: `${shots}/tags.png` });
  // the parts of the profile have addresses of their own
  await c.goto(`${home}#devices`);
  await c.waitForFunction(() => scrollY > 0);
  assert.deepEqual(await c.locator('header nav a').allTextContents(), ['Hall', 'Kudos', 'Profile']);
  await c.click('nav a:text-is("Kudos")');

  // removing asks nothing, and can be undone
  await c.click('.cards .badge:has-text("Plant Parent")');
  await c.waitForSelector('.viewer');
  await c.click('.more > button');
  if (shots) { await c.waitForTimeout(3000); await c.screenshot({ path: `${shots}/menu.png` }); }
  await c.keyboard.press('Escape');
  await c.click('.more > button');
  await c.mouse.click(20, 400);
  assert.ok(await c.isHidden('.more-list'));
  await pick('Remove from collection');
  await shown('Showing 1 of 1');
  await c.click('.toast button:text("Undo")');
  await c.waitForSelector('.viewer .title:text-is("Plant Parent")');

  // a copy starts new kudos with the same text
  await pick('Make a copy');
  await c.waitForSelector('.badge.editing');
  assert.equal(await c.inputValue('.badge textarea.title'), 'Plant Parent');
  if (shots) await c.screenshot({ path: `${shots}/copy.png`, fullPage: true });
  await c.click('nav a.all');

  // a backup file goes out and comes back in another browser
  await c.goto(`${home}#profile`);
  if (shots) await c.screenshot({ path: `${shots}/backup.png` });
  const [file] = await Promise.all([c.waitForEvent('download'), c.click('button:text("Save a backup")')]);
  const other = await page(home);
  await other.click('nav a:text-is("Profile")');
  await other.setInputFiles('input[type="file"]', { name: 'kudos.json', mimeType: 'application/json', buffer: await readFile(await file.path()) });
  await other.waitForSelector('.count span:text("Showing 2 of 2")');

  // a page of the list holds twelve
  await c.goto(`${home}#all`);
  for (let n = 1; n <= 11; n++) { await c.click('.new-card'); await make(`Number ${n}`, n === 1 ? 'epic' : 'common'); await c.click('nav a.all'); }
  await shown('Showing 13 of 13');
  assert.equal(await c.locator('.cards .badge').count(), 12);
  await c.click('.pager button:text("Next")');
  assert.equal(await c.locator('.cards .badge').count(), 1);

  // the visitor's names sign new kudos and tell sent from received, until one is picked by hand
  const e = await page(`${home}#profile`);
  await e.click('nav a:text-is("Kudos")');
  await e.waitForSelector('.editor');
  const n = await page(`${home}#new`, { viewport: { width: 390, height: 844 } });
  const name = async (names) => {
    await n.click('nav a:text-is("Profile")');
    await n.fill('#names', names);
    await n.keyboard.press('Enter');
    await n.waitForSelector('.toast:text("Saved")');
  };
  await n.fill('.badge textarea.title', 'Named');
  await name(' Robin, Rob ,');
  await n.goBack();
  await n.waitForFunction(() => document.querySelector('.badge input.by')?.value === 'Robin');
  assert.equal(await n.inputValue('.badge textarea.title'), 'Named');
  await kind(n, 'mine');
  await n.fill('.badge input.to', 'Juniper');
  await kind(n, 'sent');
  await n.fill('.badge input.by', 'Juniper');
  await n.fill('.badge input.to', 'rob');
  await kind(n, 'received');
  await n.selectOption('.labels select', 'mine');
  await n.fill('.badge textarea.title', 'By hand');
  await n.click('.editor .actions .btn');
  await n.waitForSelector('.viewer .title:text-is("By hand")');
  await n.waitForSelector('dialog .badge');
  await n.keyboard.press('Escape');
  await kind(n, 'mine');
  // for kudos already here too, except the ones corrected by hand
  await n.goto(`${home}#${await encode({ t: 'Later', to: 'Basil', by: 'Marlow' })}`);
  await n.click('button:text("Add to my collection")');
  await kind(n, 'received');
  await name('Marlow');
  await n.goBack();
  await kind(n, 'sent');
  await n.goto(`${home}#all`);
  await n.click('.cards .badge:has-text("By hand")');
  await kind(n, 'mine');

  // signed kudos can be kept, but only the owner can edit them, once their key is in the browser
  // a key of the test's own stands in for the owner's
  const { publicKey, privateKey } = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  const owned = await sign(await encode({ t: 'One of a kind', r: 'unique', to: 'Me', k: config.keys[0].id }), privateKey);
  const s = await page('about:blank');
  await s.route('**/*.js', async (route) => {
    const response = await route.fetch();
    route.fulfill({ response, body: (await response.text()).replace(config.keys[0].publicKey, toB64url(new Uint8Array(await crypto.subtle.exportKey('raw', publicKey)))) });
  });
  await s.goto(`${home}#${owned}`);
  await s.click('button:text("Add to my collection")');
  await s.waitForSelector('.note:text("Editing signed kudos needs the signing key.")');
  assert.equal(await s.locator('button:text("Edit")').count(), 0);
  const id = await s.evaluate(() => JSON.parse(localStorage.getItem('kudos-collection')).items[0].id);
  await s.evaluate((entry) => { location.hash = `edit-${entry}`; }, id);
  await s.waitForSelector('.viewer .badge.signed');
  const pem = async (key) => ({ name: 'key.pem', mimeType: 'text/plain', buffer: Buffer.from(`-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', key)).toString('base64')}\n-----END PRIVATE KEY-----\n`) });
  await s.setInputFiles('input.key', await pem((await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])).privateKey));
  await s.waitForSelector('.toast:text("This isn’t the key")');
  await s.setInputFiles('input.key', { name: 'cat.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('meow!') });
  await s.waitForSelector('.toast:text("This isn’t the key")');
  await s.setInputFiles('input.key', await pem(privateKey));
  await s.waitForSelector('.note', { state: 'detached' });
  // the address is still that of the edit
  await s.reload();
  assert.equal(await s.inputValue('.tier-pick select'), 'unique');
  await s.fill('.badge textarea.title', 'Two of a kind');
  await s.reload();
  assert.equal(await s.inputValue('.badge textarea.title'), 'Two of a kind');
  await s.click('.editor .actions .btn');
  // the new link is signed: it opens as such where nothing is known of it
  await s.waitForSelector('.viewer .badge.signed .title:text-is("Two of a kind")');
  const again = await open(s.url().split('#')[1], [{ ...config.keys[0], publicKey: toB64url(new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))) }]);
  assert.deepEqual([again.badge.t, again.badge.r, again.issuer], ['Two of a kind', 'unique', config.keys[0].owner]);
  // the key can't be read back, and is nowhere near the collection
  const kept = await s.evaluate(() => new Promise((done) => {
    indexedDB.open('kudos').onsuccess = ({ target: { result: db } }) => { db.transaction('keys').objectStore('keys').get('signer').onsuccess = (e) => { db.close(); done([e.target.result.privateKey.extractable, Object.keys(localStorage)]); }; };
  }));
  assert.deepEqual(kept, [false, ['kudos-collection']]);
  await s.click('nav a.profile');
  if (shots) await s.screenshot({ path: `${shots}/signer.png`, fullPage: true });
  await s.click('button:text("Remove the key")');
  // and can come back right there
  if (shots) { await s.waitForSelector('button:text("Use my key")'); await s.screenshot({ path: `${shots}/profile.png`, fullPage: true }); }
  await s.setInputFiles('input.key', await pem(privateKey));
  await s.click('button:text("Remove the key")');
  await s.waitForSelector('button:text("Use my key")');
  await s.goto(`${home}#edit-${id}`);
  await s.waitForSelector('.note:text("Editing signed kudos needs the signing key.")');
  if (shots) { await s.waitForTimeout(3000); await s.screenshot({ path: `${shots}/locked.png` }); }

  // an edit that is left is given up
  await n.click('.more > button');
  await n.click('.more-list button:text-is("Edit")');
  await n.fill('.badge textarea.title', 'Never mind');
  await n.click('nav a.all');
  await n.click('.cards .badge:has-text("By hand")');
  await n.click('.more > button');
  await n.click('.more-list button:text-is("Edit")');
  assert.equal(await n.inputValue('.badge textarea.title'), 'By hand');
  await n.click('a:text-is("Cancel")');

  // a giver taken off while editing stays off
  await n.click('.more > button');
  await n.click('.more-list button:text-is("Edit")');
  await n.fill('.badge input.by', '');
  await n.reload();
  assert.equal(await n.inputValue('.badge input.by'), '');

  // another tab's change shows up by itself
  const tab = await c.context().newPage();
  await tab.goto(`${home}#all`);
  await tab.click('.cards .badge:has-text("Number 11")');
  await tab.click('.more > button');
  await tab.click('button:text("Remove from collection")');
  await shown('Showing 12 of 12');

  // no page is wider than a small phone, in any language
  await c.setViewportSize({ width: 320, height: 640 });
  for (const lang of ['en', 'cs', 'de', 'pl', 'uk']) {
    for (const at of ['', '#all', '#tags', '#profile', '#devices', '#new', `#${sent}`]) {
      await c.goto(`${home}?lang=${lang}${at}`);
      await c.waitForSelector('footer');
      assert.equal(await c.evaluate(() => document.documentElement.scrollWidth), 320, `${lang} ${at || 'home'}`);
      if (shots && at === '') await c.screenshot({ path: `${shots}/small-${lang}.png` });
      if (at !== `#${sent}`) continue;
      await c.click('.more > button');
      assert.equal(await c.evaluate(() => { const { left, right } = document.querySelector('.more-list').getBoundingClientRect(); return left >= 0 && right <= 320 && document.documentElement.scrollWidth === 320; }), true, `${lang} menu`);
      if (shots) await c.screenshot({ path: `${shots}/small-menu-${lang}.png` });
    }
  }

  // hostile tags and names are only ever text
  await c.evaluate((bad) => {
    const data = JSON.parse(localStorage.getItem('kudos-collection'));
    data.items[0].tags = [bad];
    data.items[0].by = bad;
    data.tags.push(bad);
    localStorage.setItem('kudos-collection', JSON.stringify(data));
  }, evil);
  await c.goto(`${home}?lang=en#all`);
  await c.waitForSelector('.cards');
  assert.equal(await c.locator('main img').count(), 0);
  assert.equal(await c.evaluate(() => window.pwned), undefined);

  // the hall is what a visitor with a collection sees first, and it changes when asked: one of the two epics, then commons
  await c.goto(`${home}?lang=en`);
  const hung = () => c.locator('.hall .title').allTextContents();
  const before = await hung();
  assert.equal(before.length, 5);
  await c.click('button:text("Show me others")');
  await c.waitForFunction((title) => document.querySelector('.hall .title')?.textContent !== title, before[0]);
  assert.ok((await hung()).slice(1).every((title) => !before.includes(title)));

  // a preview starts with made-up kudos, once
  const v = await page(preview, { viewport: { width: 1280, height: 900 } });
  await v.waitForSelector('.hall');
  if (shots) { await v.waitForTimeout(1500); await v.screenshot({ path: `${shots}/hall.png`, fullPage: true }); }
  await v.goto(`${preview}#all`);
  await v.waitForSelector('.count span:text("Showing 26 of 26")');
  assert.ok(await v.isVisible('.filters'));
  await v.click('.filters summary:text-is("Rarity")');
  await v.click('.filters label:has(span:text-is("Unique kudos"))');
  await v.click('.cards .badge.signed');
  await v.waitForSelector('.viewer .badge.signed');
  if (shots) { await v.waitForTimeout(3000); await v.screenshot({ path: `${shots}/signed.png` }); }
  await v.click('.more > button');
  await v.click('.more-list button:text("Remove from collection")');
  await v.reload();
  await v.waitForSelector('.count span:text("of 25")');

  assert.deepEqual(errors, []);
  console.log('collection browser tests passed');
} finally {
  await stop();
}
