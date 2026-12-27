// Drives the collection in Chromium: keeping kudos, changing them, finding them, and taking them elsewhere.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { encode, sign, toB64url } from '../src/codec.js';
import config from '../src/config.js';
import { clipboard, errors, home, page, shots, stop } from './chromium.js';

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
  const shown = (text) => c.waitForSelector(`.count:text("${text}")`);
  const pick = async (label) => { await c.click('.menu-button'); await c.click(`.menu-list button:text-is("${label}")`); };
  await c.click('.chip.new');
  await c.fill('#new-tag', 'work');
  // a tag still being typed is not lost on save
  await make('Inbox Hiro', 'legendary');
  assert.equal(await c.textContent('.viewer .note'), 'Tags: mine, work');
  // the address is the kudos' own link, so it can be shared as it is
  const old = c.url();
  assert.match(old, /#1\./);
  if (shots) await c.screenshot({ path: `${shots}/entry.png` });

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

  // home is the list now; a link from someone is added to it, once
  await c.click('.back');
  await shown('Showing 1 of 1');
  const sent = await encode({ t: 'Plant Parent', r: 'epic', to: 'Me', by: 'Lena', on: '2025-03-04' });
  await c.goto(`${home}#${sent}`);
  // the confetti of the first look doesn't come back when the card is added
  await c.waitForSelector('.confetti', { state: 'attached' });
  await c.waitForSelector('.confetti', { state: 'detached' });
  await c.click('button:text("Add to my collection")');
  await c.waitForSelector('.actions .btn:text("Copy link")');
  assert.equal(await c.locator('.confetti').count(), 0);
  await c.waitForSelector('.note:text("Tags: received")');
  await c.reload();
  await c.waitForSelector('.actions .btn:text("Copy link")');
  await c.click('.back');
  await shown('Showing 2 of 2');

  // filters and tags narrow it, and clear again
  await c.click('.filters summary');
  await c.selectOption('#filter-year', '2025');
  await shown('Showing 1 of 2');
  assert.equal(await c.textContent('.cards .title'), 'Plant Parent');
  await c.click('#tag-work');
  await c.waitForSelector('.empty');
  // and stay while a card is looked at
  await c.click('#tag-work');
  await c.click('.cards .badge');
  await c.click('.back');
  await shown('Showing 1 of 2');
  await c.click('button:text("Clear filters")');
  await shown('Showing 2 of 2');
  if (shots) await c.screenshot({ path: `${shots}/list.png`, fullPage: true });

  // tags are renamed for every kudos; a deleted one can be brought back
  await pick('Edit tags');
  await c.fill('input[aria-label="Rename: work"]', 'office');
  await c.keyboard.press('Enter');
  await c.waitForSelector('input[aria-label="Rename: office"]');
  await c.click('form:has(input[aria-label="Rename: office"]) .danger');
  await c.waitForSelector('input[aria-label="Rename: office"]', { state: 'detached' });
  await c.click('.toast button:text("Undo")');
  await c.waitForSelector('input[aria-label="Rename: office"]');
  if (shots) await c.screenshot({ path: `${shots}/tags.png` });
  await c.keyboard.press('Escape');

  // removing asks nothing, and can be undone
  await c.click('.cards .badge:has-text("Plant Parent")');
  await c.waitForSelector('.viewer');
  await c.click('.menu-button');
  if (shots) { await c.waitForTimeout(3000); await c.screenshot({ path: `${shots}/menu.png` }); }
  await c.keyboard.press('Escape');
  await c.click('.menu-button');
  await c.mouse.click(20, 400);
  assert.ok(await c.isHidden('.menu-list'));
  await pick('Remove from collection');
  await shown('Showing 1 of 1');
  await c.click('.toast button:text("Undo")');
  await c.waitForSelector('.viewer .title:text-is("Plant Parent")');

  // a copy starts new kudos with the same text
  await pick('Make a copy');
  await c.waitForSelector('.badge.editing');
  assert.equal(await c.inputValue('.badge textarea.title'), 'Plant Parent');
  if (shots) await c.screenshot({ path: `${shots}/copy.png`, fullPage: true });
  await c.click('.back');

  // a backup file goes out and comes back in another browser
  await pick('Backup');
  if (shots) await c.screenshot({ path: `${shots}/backup.png` });
  const [file] = await Promise.all([c.waitForEvent('download'), c.click('button:text("Save a backup")')]);
  const other = await page(home);
  await other.click('.menu-button');
  await other.click('.menu-list button:text("Backup")');
  await other.setInputFiles('dialog input[type="file"]', { name: 'kudos.json', mimeType: 'application/json', buffer: await readFile(await file.path()) });
  await other.waitForSelector('.count:text("Showing 2 of 2")');

  // a page of the list holds twelve
  await c.keyboard.press('Escape');
  for (let n = 1; n <= 11; n++) { await c.click('.new-card'); await make(`Number ${n}`); await c.click('.back'); }
  await shown('Showing 13 of 13');
  assert.equal(await c.locator('.cards .badge').count(), 12);
  await c.click('.pager button:text("Next")');
  assert.equal(await c.locator('.cards .badge').count(), 1);

  // the visitor's names sign new kudos and tell sent from received, until tags are picked by hand
  const n = await page(home, { viewport: { width: 390, height: 844 } });
  await n.click('.menu-button');
  await n.click('.menu-list button:text("Your names")');
  await n.fill('#names', ' Robin, Rob ,');
  if (shots) await n.screenshot({ path: `${shots}/names.png` });
  await n.keyboard.press('Enter');
  await n.waitForFunction(() => document.querySelector('.badge input.by')?.value === 'Robin');
  const tagged = (tag) => n.waitForSelector(`.chip[aria-pressed="true"]:text-is("${tag}")`);
  await tagged('mine');
  await n.fill('.badge input.to', 'Lena');
  await tagged('sent');
  await n.fill('.badge input.by', 'Lena');
  await n.fill('.badge input.to', 'rob');
  await tagged('received');
  // no recipient: made by the visitor for nobody in particular
  await n.fill('.badge input.to', '');
  await n.fill('.badge input.by', 'Rob');
  await tagged('mine');
  await n.fill('.badge input.by', 'Lena');
  await n.fill('.badge input.to', 'rob');
  await tagged('received');
  await n.click('.chip:text-is("mine")');
  await n.fill('.badge input.by', 'Robin');
  assert.deepEqual(await n.locator('.chip[aria-pressed="true"]').allTextContents(), ['mine', 'received']);

  // signed kudos can be kept, but not edited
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
  await s.waitForSelector('.note:text("Signed kudos can’t be edited.")');
  assert.equal(await s.locator('button:text("Edit")').count(), 0);
  const id = await s.evaluate(() => JSON.parse(localStorage.getItem('kudos-collection')).items[0].id);
  await s.evaluate((entry) => { location.hash = `edit-${entry}`; }, id);
  await s.waitForSelector('.cards .badge.signed');

  // a giver taken off while editing stays off
  await n.fill('.badge textarea.title', 'Edited');
  await n.click('.editor .actions .btn');
  await n.waitForSelector('.viewer');
  await n.click('.menu-button');
  await n.click('.menu-list button:text-is("Edit")');
  await n.fill('.badge input.by', '');
  await n.reload();
  assert.equal(await n.inputValue('.badge input.by'), '');

  // another tab's change shows up by itself, under an open menu too
  await c.click('.menu-button');
  const tab = await c.context().newPage();
  await tab.goto(home);
  await tab.click('.cards .badge:has-text("Number 11")');
  await tab.click('.menu-button');
  await tab.click('button:text("Remove from collection")');
  await shown('Showing 12 of 12');
  assert.ok(await c.isVisible('.menu-list'));

  // no page is wider than a small phone, in any language
  await c.setViewportSize({ width: 320, height: 640 });
  for (const lang of ['en', 'cs', 'de', 'pl', 'uk']) {
    for (const at of ['', '#new', `#${sent}`]) {
      await c.goto(`${home}?lang=${lang}${at}`);
      await c.waitForSelector('footer');
      assert.equal(await c.evaluate(() => document.documentElement.scrollWidth), 320, `${lang} ${at || 'home'}`);
      await c.click('.menu-button');
      assert.equal(await c.evaluate(() => { const { left, right } = document.querySelector('.menu-list').getBoundingClientRect(); return left >= 0 && right <= 320 && document.documentElement.scrollWidth === 320; }), true, `${lang} menu`);
      if (shots && at === '#new') await c.screenshot({ path: `${shots}/small-menu-${lang}.png` });
      await c.keyboard.press('Escape');
      if (shots && at === '') await c.screenshot({ path: `${shots}/small-${lang}.png` });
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
  await c.goto(`${home}?lang=en`);
  await c.waitForSelector('.cards');
  assert.equal(await c.locator('main img').count(), 0);
  assert.equal(await c.evaluate(() => window.pwned), undefined);

  assert.deepEqual(errors, []);
  console.log('collection browser tests passed');
} finally {
  await stop();
}
