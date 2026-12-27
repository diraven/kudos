// Drives sync in Chromium: two devices, the site and its server as Cloudflare runs them.
import assert from 'node:assert/strict';
import { clipboard, errors, page, shots, stop } from './chromium.js';
import { serve } from './server.js';

const site = await serve();
const home = site.url.href;
const phoneSize = { viewport: { width: 390, height: 844 }, ...clipboard };
const shot = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

const make = async (p, title) => {
  await p.goto(`${home}#new`);
  await p.fill('.badge textarea.title', title);
  await p.fill('.badge input.to', 'Me');
  await p.click('.editor .actions .btn');
  await p.waitForSelector(`.viewer .badge.big .title:text-is("${title}")`);
  await p.click('.back');
  await p.waitForSelector('.count');
};
const total = (p, n) => p.waitForSelector(`.count:text("of ${n}")`);
const mood = (p, label) => p.waitForSelector(`.sync-item small:text-is("${label}")`, { state: 'attached' });
const openSync = async (p) => { await p.click('.menu-button'); await p.click('.sync-item'); };
const syncNow = async (p) => { await openSync(p); await p.click('button:text("Sync now")'); await p.waitForSelector('#sync-line:text("Up to date")'); await p.keyboard.press('Escape'); };
const secretOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kudos-sync')).secret);

try {
  const phone = await page(home, phoneSize);
  await make(phone, 'From the phone');

  // on, with a code to save
  await mood(phone, 'Off');
  await openSync(phone);
  await shot(phone, 'sync-off');
  await phone.click('button:text("Turn on sync")');
  await phone.waitForSelector('#sync-line:text("Up to date")');
  await phone.waitForSelector('dialog svg path');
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
  await phone.keyboard.press('Escape');
  await mood(phone, 'Synced');

  // a computer that already has kudos opens the link; the secret leaves its address bar
  const laptop = await page(home, { viewport: { width: 1100, height: 800 }, ...clipboard });
  await make(laptop, 'From the laptop');
  await laptop.goto(link);
  await laptop.waitForSelector('dialog h2:text("Pair this device")');
  assert.equal(laptop.url(), home);
  await shot(laptop, 'pair');
  await laptop.click('dialog .btn:text-is("Pair")');
  await total(laptop, 2);
  await mood(laptop, 'Synced');
  await syncNow(phone);
  await total(phone, 2);

  // a change goes up by itself, and shows on the other device when it is looked at again
  await make(phone, 'Later');
  await mood(phone, 'Synced');
  await laptop.evaluate(() => {
    const sync = JSON.parse(localStorage.getItem('kudos-sync'));
    localStorage.setItem('kudos-sync', JSON.stringify({ ...sync, at: 0 }));
    dispatchEvent(new Event('focus'));
  });
  await total(laptop, 3);
  await shot(phone, 'list-synced');

  // offline, changes wait
  await phone.context().setOffline(true);
  await phone.click('.cards .badge:has-text("Later")');
  await phone.click('.menu-button');
  await phone.click('button:text("Remove from collection")');
  await mood(phone, 'Offline');
  errors.splice(0); // the browser logs the failed request
  await phone.context().setOffline(false);
  await mood(phone, 'Synced');
  await syncNow(laptop);
  await total(laptop, 2);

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
  await total(tablet, 2);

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
  await laptop.keyboard.press('Escape');
  await mood(laptop, 'Unpaired');
  assert.equal(await laptop.getAttribute('.menu-button', 'data-warns'), 'true');
  await openSync(laptop);
  await laptop.waitForSelector('.notice:text("Another device unpaired all the others")');
  await shot(laptop, 'unpaired');
  await laptop.keyboard.press('Escape');
  await total(laptop, 2);

  // when the site is at its limit: turning on says so and stays off, and changes on a synced device wait
  await site.db.prepare('UPDATE days SET created = 500').run();
  await openSync(laptop);
  await laptop.click('button:text("Turn on sync")');
  await laptop.waitForSelector('.notice:text("Sync has reached its limit for today")');
  await laptop.keyboard.press('Escape');
  await site.db.prepare('UPDATE days SET saves = 20000').run();
  await phone.keyboard.press('Escape');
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
  await phone.keyboard.press('Escape');
  await mood(phone, 'Off');
  await total(phone, 3);
  errors.splice(0); // the refused saves

  // every dialog fits a small phone, in any language
  const small = await page(`${home}?lang=en`, { viewport: { width: 320, height: 640 } });
  await make(small, 'Small');
  await openSync(small);
  await small.click('button:text("Turn on sync")');
  await small.waitForSelector('dialog svg');
  errors.splice(0); // nothing was there yet: a 404
  for (const lang of ['en', 'cs', 'de', 'pl', 'uk']) {
    await small.goto(`${home}?lang=${lang}`);
    await small.waitForSelector('.sync-item[data-mood="ok"]', { state: 'attached' });
    if (shots) await small.screenshot({ path: `${shots}/small-${lang}.png` });
    await openSync(small);
    await small.waitForSelector('dialog svg');
    assert.deepEqual(await small.evaluate(() => [document.documentElement, document.querySelector('dialog')].map((node) => node.scrollWidth - node.clientWidth)), [0, 0], lang);
    if (shots) { await small.setViewportSize({ width: 320, height: 1700 }); await small.screenshot({ path: `${shots}/small-sync-${lang}.png` }); await small.setViewportSize({ width: 320, height: 640 }); }
  }

  assert.deepEqual(errors, []);
  console.log('sync browser tests passed');
} finally {
  await stop();
  await site.close();
}
