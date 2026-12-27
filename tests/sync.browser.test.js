// Drives sync in Chromium: two devices, the site and its server as Cloudflare runs them.
import assert from 'node:assert/strict';
import { clipboard, errors, page, shots, stop } from './chromium.js';
import { serve } from './server.js';

const site = await serve();
const home = site.url.href;
const phoneSize = { viewport: { width: 390, height: 844 }, ...clipboard };
const shot = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

// first: on a device with nothing yet, which earns the site's own card too
const make = async (p, title, first = false) => {
  await p.goto(`${home}#new`);
  await p.fill('.badge textarea.title', title);
  await p.fill('.badge input.to', 'Me');
  await p.click('.editor .actions .btn');
  await p.waitForSelector(`.viewer .badge.big .title:text-is("${title}")`);
  if (first) { await p.waitForSelector('dialog .badge'); await p.keyboard.press('Escape'); }
  await p.click('nav a.all');
  await p.waitForSelector('.count');
};
const total = async (p, n) => {
  // pairing ends on the list by itself
  await p.waitForSelector('dialog', { state: 'detached' });
  await p.evaluate(() => { location.hash = 'all'; });
  await p.waitForSelector(`.count span:text("of ${n}")`);
};
const mood = (p, label) => p.waitForSelector(`.profile[title="${label}"]`, { state: 'attached' });
const openSync = async (p) => { await p.click('.profile'); };
const syncNow = async (p) => { await openSync(p); await p.click('button:text("Sync now")'); await p.waitForSelector('#sync-line:text("Up to date")'); };
const secretOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kudos-sync')).secret);

try {
  const phone = await page(home, phoneSize);
  await make(phone, 'From the phone', true);

  // on, with a code to save
  await mood(phone, 'Sync off');
  await openSync(phone);
  await shot(phone, 'sync-off');
  // the server is slow, and then fails: a page drawn anew meanwhile, in another language, still says so
  let refuse;
  const asked = new Promise((ask) => { phone.route('**/api/**', (route) => { refuse = () => route.abort(); ask(); }); });
  await phone.click('button:text("Turn on sync")');
  await asked;
  await phone.selectOption('select.lang', 'de');
  await phone.waitForSelector('#devices button.primary[disabled]');
  assert.equal(await phone.locator('#sync-line').count(), 0);
  refuse();
  await phone.waitForSelector('#devices .notice[role="alert"]');
  await phone.unroute('**/api/**');
  await phone.selectOption('select.lang', 'en');
  errors.splice(0); // the refused request
  await phone.click('button:text("Turn on sync")');
  await phone.waitForSelector('#sync-line:text("Up to date")');
  // the code is a secret, so it shows only when asked for
  assert.equal(await phone.locator('svg path').count(), 0);
  await phone.click('summary');
  await phone.waitForSelector('svg path');
  await shot(phone, 'sync-on');
  await phone.click('button:text("I’ve saved it")');
  await phone.click('button:text("Show as words")');
  await phone.waitForSelector('.words li:nth-child(24)');
  const words = (await phone.locator('.words li').allTextContents()).join(' ');
  await phone.locator('.words').scrollIntoViewIfNeeded();
  if (shots) await phone.screenshot({ path: `${shots}/sync-words.png` });
  await phone.click('button:text("Copy pairing link")');
  const link = await phone.evaluate(() => navigator.clipboard.readText());
  assert.ok(link.startsWith(`${home}#pair.`), link);
  await mood(phone, 'Synced');

  // a computer that already has kudos opens the link; the secret leaves its address bar
  const laptop = await page(home, { viewport: { width: 1100, height: 800 }, ...clipboard });
  await make(laptop, 'From the laptop', true);
  await laptop.goto(link);
  await laptop.waitForSelector('dialog h2:text("Pair this device")');
  assert.equal(laptop.url(), home);
  await shot(laptop, 'pair');
  await laptop.click('dialog .btn:text-is("Pair")');
  // both had the site's card, which is one now
  await total(laptop, 3);
  await mood(laptop, 'Synced');
  await syncNow(phone);
  await total(phone, 3);

  // a change goes up by itself, and shows on the other device when it is looked at again
  await make(phone, 'Later');
  await mood(phone, 'Synced');
  await laptop.evaluate(() => {
    const sync = JSON.parse(localStorage.getItem('kudos-sync'));
    localStorage.setItem('kudos-sync', JSON.stringify({ ...sync, at: 0 }));
    dispatchEvent(new Event('focus'));
  });
  await total(laptop, 4);
  await shot(phone, 'list-synced');

  // offline, changes wait
  await phone.context().setOffline(true);
  await phone.click('.cards .badge:has-text("Later")');
  await phone.click('.more > button');
  await phone.click('button:text("Remove from collection")');
  await mood(phone, 'Offline');
  errors.splice(0); // the browser logs the failed request
  await phone.context().setOffline(false);
  await mood(phone, 'Synced');
  await syncNow(laptop);
  await total(laptop, 3);

  // words work too, on a device with nothing yet; wrong ones are told apart
  const tablet = await page(home, clipboard);
  await openSync(tablet);
  await tablet.click('button:text("I have a code")');
  await tablet.fill('dialog textarea', 'abandon '.repeat(24));
  await tablet.click('dialog .btn:text-is("Pair")');
  await tablet.waitForSelector('.problem:text("doesn’t look right")');
  await tablet.fill('dialog textarea', `${'abandon '.repeat(23)}art`);
  await tablet.click('dialog .btn:text-is("Pair")');
  await tablet.waitForSelector('.problem:text("Nothing is synced under this code")');
  errors.splice(0); // and the 404
  await tablet.fill('dialog textarea', words);
  await tablet.click('dialog .btn:text-is("Pair")');
  await total(tablet, 3);

  // unpairing gives the phone a new code and stops the others, which keep their kudos
  const before = await secretOf(phone);
  await openSync(phone);
  await phone.click('button:text("Unpair all devices")');
  await phone.click('dialog .btn.danger');
  await phone.waitForSelector('.toast:text("Other devices are unpaired")');
  assert.notEqual(await secretOf(phone), before);
  await phone.waitForSelector('b:text("Save your code somewhere safe.")');
  await openSync(laptop);
  await laptop.click('button:text("Sync now")');
  await laptop.waitForSelector('.toast:text("This device was unpaired")');
  await mood(laptop, 'Unpaired');
  assert.equal(await laptop.getAttribute('.profile', 'data-mood'), 'warn');
  await openSync(laptop);
  await laptop.waitForSelector('.notice:text("Another device unpaired all the others")');
  await shot(laptop, 'unpaired');
  await total(laptop, 3);

  // when the site is at its limit: turning on says so and stays off, and changes on a synced device wait
  await site.db.prepare('UPDATE days SET created = 500').run();
  await openSync(laptop);
  await laptop.click('button:text("Turn on sync")');
  await laptop.waitForSelector('.notice:text("Sync has reached its limit for today")');
  await site.db.prepare('UPDATE days SET saves = 20000').run();
  await make(phone, 'At the limit');
  await mood(phone, 'Sync paused');
  await openSync(phone);
  await phone.waitForSelector('#sync-line.notice');
  await shot(phone, 'paused');
  await site.db.prepare('UPDATE days SET saves = 0, created = 0').run();
  await phone.click('button:text("Sync now")');
  await phone.waitForSelector('#sync-line:text("Up to date")');
  // turned off, the kudos stay
  await phone.click('button:text("Turn off here")');
  await mood(phone, 'Sync off');
  await total(phone, 4);
  errors.splice(0); // the refused saves

  // the page about it fits a small phone, in any language
  const small = await page(`${home}?lang=en`, { viewport: { width: 320, height: 640 } });
  await make(small, 'Small', true);
  await openSync(small);
  await small.click('button:text("Turn on sync")');
  await small.click('summary');
  await small.waitForSelector('svg path');
  errors.splice(0); // nothing was there yet: a 404
  for (const lang of ['en', 'cs', 'de', 'pl', 'uk']) {
    await small.goto(`${home}?lang=${lang}`);
    await small.waitForSelector('.profile[data-mood="ok"]', { state: 'attached' });
    if (shots) await small.screenshot({ path: `${shots}/small-${lang}.png` });
    await openSync(small);
    await small.click('summary');
    await small.waitForSelector('svg path');
    assert.deepEqual(await small.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, lang);
    if (shots) { await small.setViewportSize({ width: 320, height: 1700 }); await small.screenshot({ path: `${shots}/small-sync-${lang}.png` }); await small.setViewportSize({ width: 320, height: 640 }); }
  }

  assert.deepEqual(errors, []);
  console.log('sync browser tests passed');
} finally {
  await stop();
  await site.close();
}
