// Sync between devices, against the real server: what comes together, what is refused, and what the server gets to see.
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import limits from '../worker/limits.js';
import { network } from '../worker/index.js';
import { serve } from './server.js';

// Each device has its own storage; `device` is the one in use.
const devices = new Map();
let device;
globalThis.localStorage = {
  getItem: (key) => devices.get(device).get(key) ?? null,
  setItem: (key, value) => { devices.get(device).set(key, value); },
};
const use = (name) => { device = name; if (!devices.has(name)) devices.set(name, new Map()); };
use('phone');

const { add, amend, entryFor, hashOf, giveFirst, giveTag, load, make, putBack, remove, replaceTag } = await import('../src/collection.js');
const byLink = async (link) => entryFor(load().items, link, await hashOf(link));
const { MAX_BYTES, derive, newSecret, readPairing, seal, toWords } = await import('../src/secret.js');
const { fingerprint, known, merge, pending, setState, start, state, syncOnce, unpairAll } = await import('../src/sync.js');

let site;
const realFetch = fetch;
let requests = [];
let onRequest = () => {};
let lose = () => false; // the server does it, but the answer never arrives
let address = 0;
before(async () => {
  site = await serve();
  globalThis.fetch = async (path, options = {}) => {
    if (typeof path !== 'string' || !path.startsWith('/api/')) return realFetch(path, options);
    requests.push(options.method ?? 'GET');
    await onRequest(options.method ?? 'GET');
    const answer = await site.worker.fetch(new URL(path, site.url).href, { ...options, headers: { ...options.headers, 'cf-connecting-ip': `10.0.0.${address}` } });
    if (lose(options.method)) throw new Error('no network');
    return answer;
  };
});
after(() => site?.close());
beforeEach(() => { devices.clear(); use('phone'); requests = []; onRequest = () => {}; address++; });

const keep = async (fields, tags = []) => {
  const { link, read } = await make({ to: 'Me', ...fields });
  await add(link, read, { tags, origin: 'mine' });
  return byLink(link);
};
const edit = async (entry, title) => { const { link, read } = await make({ to: 'Me', t: title }); await amend(entry, link, read, entry); };
const titles = () => load().items.map((item) => item.t).sort();
const on = async (name, run) => { use(name); return run?.(); };
const sync = (name) => on(name, syncOnce);
// Two devices with the same collection.
async function pair(...kept) {
  const secret = newSecret();
  for (const t of kept) await keep({ t });
  start(secret);
  await syncOnce();
  use('laptop');
  start(secret);
  await syncOnce();
  use('phone');
  return secret;
}
const refused = (why) => (e) => { assert.equal(e.why, why); return true; };
const row = async (secret) => site.db.prepare('SELECT * FROM collections WHERE id = ?').bind((await derive(secret)).id).first();

test('a second device gets the collection, and only the changes after that', async () => {
  await pair('One', 'Two');
  use('laptop');
  assert.deepEqual(titles(), ['One', 'Two']);
  assert.ok(!pending());
  // nothing new: one question, no upload
  requests = [];
  await syncOnce();
  assert.deepEqual(requests, ['GET']);
  await keep({ t: 'Three' });
  assert.ok(pending());
  await syncOnce();
  await sync('phone');
  assert.deepEqual(titles(), ['One', 'Three', 'Two']);
});

test('pairing brings two collections together, the same kudos once', async () => {
  const secret = newSecret();
  await keep({ t: 'Both' }, ['mine']);
  await keep({ t: 'Phone' });
  start(secret);
  await syncOnce();
  use('laptop');
  await keep({ t: 'Both' }, ['work']);
  await keep({ t: 'Laptop' });
  start(secret);
  await syncOnce();
  await sync('phone');
  assert.deepEqual(titles(), ['Both', 'Laptop', 'Phone']);
  assert.deepEqual(load().items.find((item) => item.t === 'Both').tags.sort(), ['mine', 'work']);
});

test('changes made on both sides at once are all kept, though one save is refused', async () => {
  await pair('One', 'Two');
  const [one] = load().items;
  await keep({ t: 'Three' });
  await edit(one, 'One, edited');
  use('laptop');
  giveTag('work', [one.id]);
  remove(load().items.find((item) => item.t === 'Two').id);
  await keep({ t: 'Four' }, ['work']);
  use('phone');
  // the laptop saves between the phone's download and its upload
  let once = true;
  onRequest = async (method) => {
    if (method !== 'PUT' || !once) return;
    once = false;
    use('laptop');
    await syncOnce();
    use('phone');
  };
  await syncOnce();
  assert.ok(requests.filter((method) => method === 'PUT').length >= 3);
  await sync('laptop');
  await sync('phone');
  const phone = fingerprint(load());
  assert.deepEqual(titles(), ['Four', 'One, edited', 'Three']);
  // the edit wasn't undone by the later change of tag
  assert.deepEqual(load().items.find((item) => item.t === 'One, edited').tags, ['work']);
  assert.equal(await on('laptop', () => fingerprint(load())), phone);
});

test('the site’s card for the first kudos doesn’t come back from a device that got its own', async () => {
  const secret = newSecret();
  const gift = (on) => giveFirst({ t: 'First Steps', on });
  await keep({ t: 'Phone' });
  remove((await gift('2026-01-01')).id);
  start(secret);
  await syncOnce();
  use('laptop');
  await keep({ t: 'Laptop' });
  await gift('2026-01-02');
  start(secret);
  await syncOnce();
  assert.deepEqual(titles(), ['Laptop', 'Phone']);
});

test('a copy from before kinds were kept doesn’t undo them', async () => {
  await pair('One');
  const { base, ...rest } = state();
  const old = ({ origin, ...item }) => ({ ...item, by: 'Robin', to: 'Juniper', tags: ['mine'] });
  setState({ ...rest, base: { ...base, tags: ['mine'], items: base.items.map(old) } });
  const stored = load();
  localStorage.setItem('kudos-collection', JSON.stringify({ ...stored, tags: ['mine'], items: stored.items.map(old) }));
  await syncOnce();
  assert.deepEqual(load().items.map(({ origin, tags }) => [origin, tags]), [['mine', []]]);
});

test('a removal reaches the other device, and so does taking it back', async () => {
  await pair('One');
  const [one] = load().items;
  remove(one.id);
  await syncOnce();
  await sync('laptop');
  assert.deepEqual(titles(), []);
  use('phone');
  putBack(one);
  await syncOnce();
  await sync('laptop');
  assert.deepEqual(titles(), ['One']);
});

test('a change made while a sync runs is not lost', async () => {
  await pair('One');
  await keep({ t: 'Two' });
  const extra = await make({ to: 'Me', t: 'Meanwhile' });
  let once = true;
  onRequest = async () => { if (once) { once = false; await add(extra.link, extra.read, []); } };
  await syncOnce();
  await sync('phone');
  await sync('laptop');
  assert.deepEqual(titles(), ['Meanwhile', 'One', 'Two']);
});

test('kudos made again after an edit stay two', async () => {
  const first = await keep({ t: 'Great work' });
  await edit(first, 'Great work, Bob');
  await keep({ t: 'Great work' });
  start(newSecret());
  await syncOnce();
  await syncOnce();
  assert.deepEqual(titles(), ['Great work', 'Great work, Bob']);
});

test('merging gives the same result on both sides, and keeps a signed link over a plain one', () => {
  const item = (id, more = {}) => ({ id, t: id, link: `1.${id}`, hashes: [id], tags: [], added: 1, edited: 1, issuer: null, ...more });
  const data = (items, tags = [], removed = {}) => ({ items, tags, removed });
  const base = data([item('a'), item('b'), item('c')], ['x', 'y']);
  const mine = data([item('a', { link: '1.new', edited: 5 }), item('c', { tags: ['y'], edited: 9 })], ['x', 'y', 'z'], { b: 7 });
  const theirs = data([item('a', { tags: ['x'], edited: 8 }), item('b'), item('d')], ['x'], { c: 6 });
  const merged = merge(base, mine, theirs);
  assert.equal(fingerprint(merged), fingerprint(merge(base, theirs, mine)));
  assert.deepEqual(merged.items.map(({ id, link, tags }) => [id, link, tags]), [['a', '1.new', ['x']], ['c', '1.c', ['y']], ['d', '1.d', []]]);
  assert.deepEqual([merged.tags.sort(), merged.removed], [['x', 'z'], { b: 7 }]);
  // so does a correction of mine, sent or received, next to an edit on the other side
  const fixed = merge(base, data([item('a', { kind: 'sent', edited: 5 })]), data([item('a', { link: '1.new', edited: 9 })])).items[0];
  assert.deepEqual([fixed.kind, fixed.link], ['sent', '1.new']);
  // a device that knows nothing of kinds doesn't take them away, and what was made on either is mine
  const kept = merge(data([item('a', { kind: 'sent' })]), data([item('a', { kind: 'sent' })]), data([item('a', { edited: 9 })])).items[0];
  assert.equal(kept.kind, 'sent');
  assert.equal(merge(null, data([item('a', { origin: 'mine' })]), data([item('b', { link: item('a').link, origin: 'received', edited: 9 })])).items[0].origin, 'mine');
  // names go by whoever changed them, order included, and add up when both did
  const named = (...names) => ({ ...data([]), names });
  assert.deepEqual(merge(named('A', 'B'), named('A', 'B'), named('B', 'A')).names, ['B', 'A']);
  assert.deepEqual(merge(named('A'), named('A', 'B'), named('A')).names, ['A', 'B']);
  assert.deepEqual(merge(named('A'), named('A'), data([])).names, ['A']);
  assert.deepEqual(merge(null, named('A'), named('B')).names, ['A', 'B']);
  const signed = merge(null, data([item('p', { link: '1.k.sig', issuer: 'Me' })]), data([item('q', { link: '1.k', added: 0, edited: 9 })]));
  assert.deepEqual(signed.items.map(({ id, link, issuer }) => [id, link, issuer]), [['q', '1.k.sig', 'Me']]);
});

test('unpairing moves this device to a new secret and stops the others', async () => {
  const secret = await pair('One');
  await unpairAll();
  assert.notEqual(state().secret, secret);
  assert.ok(!pending());
  await sync('laptop');
  assert.deepEqual(state(), { unpaired: true });
  assert.deepEqual(titles(), ['One']);
  await on('phone', () => keep({ t: 'Two' }));
  await syncOnce();
  assert.equal((await row(state().secret)).version, 2);
});

test('after an unpairing the old code can no longer save anything', async () => {
  const secret = await pair('One');
  await unpairAll();
  const { id, token } = await derive(secret);
  const { version } = await row(secret);
  const answer = await site.worker.fetch(`${site.url}api/v/${id}`, { method: 'PUT', body: 'x', headers: { authorization: `Bearer ${token}`, 'x-version': String(version) } });
  assert.equal(answer.status, 403);
});

test('an unpairing whose answer gets lost is finished by the next sync', async () => {
  const secret = await pair('One');
  let puts = 0;
  lose = (method) => method === 'PUT' && ++puts === 2;
  await assert.rejects(unpairAll(), refused('offline'));
  lose = () => false;
  await syncOnce();
  assert.ok(state().secret && state().secret !== secret);
  assert.ok(!pending());
  await sync('laptop');
  assert.deepEqual(state(), { unpaired: true });
});

test('turned off while an unpairing runs, sync stays off', async () => {
  await pair('One');
  let puts = 0;
  onRequest = (method) => { if (method === 'PUT' && ++puts === 2) devices.get('phone').delete('kudos-sync'); };
  await unpairAll();
  assert.deepEqual(state(), {});
});

test('a made-up collection is refused, or says only what its links prove', async () => {
  const plant = async (data) => {
    const secret = newSecret();
    const { id, token, key } = await derive(secret);
    const { status } = await fetch(`/api/v/${id}`, { method: 'PUT', body: await seal(data, key), headers: { authorization: `Bearer ${token}`, 'x-version': '0' } });
    assert.equal(status, 200);
    start(secret);
  };
  const { link } = await make({ to: 'Me', t: 'Real' });
  const item = { id: 'x', link, t: 'Lie', issuer: 'DiRaven', tags: ['ok', 7], hashes: ['no'], added: 1, edited: 1 };
  await plant({ items: [item], tags: ['ok', {}], removed: {} });
  await syncOnce();
  const [only] = load().items;
  assert.deepEqual([only.t, only.issuer, only.tags, load().tags], ['Real', null, ['ok'], ['ok']]);
  for (const bad of [{}, { items: [{ ...item, link: 'x' }], tags: [], removed: {} }, { items: [{ ...item, edited: 'x' }], tags: [], removed: {} }, { items: [null], tags: [], removed: {} }]) {
    await plant(bad);
    await assert.rejects(syncOnce());
    assert.equal(load().items.length, 1);
  }
});

test('a removal counts even when the other device\'s clock is ahead', async () => {
  const secret = await pair('One');
  use('laptop');
  const { now } = Date;
  Date.now = () => now() + 600_000;
  const { id } = await keep({ t: 'From the future' });
  Date.now = now;
  await syncOnce();
  await sync('phone');
  remove(id);
  await syncOnce();
  assert.deepEqual(titles(), ['One']);
  assert.equal(state().secret, secret);
});

test('an unpairing that fails changes nothing for the other devices', async () => {
  const secret = await pair('One');
  let puts = 0;
  onRequest = (method) => { if (method === 'PUT' && ++puts === 2) throw new Error('no network'); };
  await assert.rejects(unpairAll(), refused('offline'));
  assert.equal(state().secret, secret);
  onRequest = () => {};
  await syncOnce();
});

test('a copy the server has lost is uploaded again', async () => {
  const secret = await pair('One');
  await site.db.prepare('DELETE FROM collections').run();
  assert.equal(await known(secret), false);
  await syncOnce();
  assert.equal(await known(secret), true);
});

test('the server can read nothing, and only the secret can write', async () => {
  const secret = await pair('Something private');
  const { id } = await derive(secret);
  const stored = await row(secret);
  const everything = JSON.stringify(stored) + Buffer.from(stored.data).toString('latin1');
  for (const text of ['private', 'mine', secret, (await derive(secret)).token]) assert.ok(!everything.includes(text), text);
  const put = (headers, body = 'x') => site.worker.fetch(`${site.url}api/v/${id}`, { method: 'PUT', body, headers });
  assert.equal((await put({ authorization: `Bearer ${'A'.repeat(43)}`, 'x-version': '1' })).status, 403);
  assert.equal((await put({ 'x-version': '1' })).status, 400);
  assert.equal((await put({ authorization: `Bearer ${'A'.repeat(43)}` })).status, 400);
  assert.equal((await row(secret)).version, stored.version);
  // another site's page can't read it either
  assert.equal((await site.worker.fetch(`${site.url}api/v/${id}`)).headers.get('access-control-allow-origin'), null);
  for (const path of ['api/v/', 'api/v/short', 'api/other']) assert.equal((await site.worker.fetch(site.url + path)).status, 404, path);
});

test('every limit says which one it is, and costs no kudos', async () => {
  const secret = await pair('One');
  const { id, token } = await derive(secret);
  const day = new Date().toISOString().slice(0, 10);
  const big = await site.worker.fetch(`${site.url}api/v/${id}`, { method: 'PUT', body: new Uint8Array(MAX_BYTES + 1), headers: { authorization: `Bearer ${token}`, 'x-version': '1' } });
  assert.deepEqual([big.status, big.headers.get('x-why')], [413, 'full']);

  await keep({ t: 'Two' });
  const wasDay = await site.db.prepare('SELECT * FROM days').first();
  const setDay = (column, value) => site.db.prepare(`UPDATE days SET ${column} = ?`).bind(value).run();
  for (const [column, value] of [['saves', limits.siteSaves], ['bytes', limits.siteBytes]]) {
    await setDay(column, value);
    await assert.rejects(syncOnce(), (e) => refused('day')(e) && e.retryAfter > 0 && e.retryAfter <= 86400);
    await setDay(column, wasDay[column]);
  }
  await site.db.prepare('UPDATE collections SET saves = ? WHERE id = ?').bind(limits.saves, id).run();
  await assert.rejects(syncOnce(), refused('busy'));
  // which counts for that day only
  await site.db.prepare("UPDATE collections SET day = '2026-01-01' WHERE id = ?").bind(id).run();
  await syncOnce();
  assert.deepEqual([(await row(secret)).saves, (await row(secret)).day], [1, day]);

  use('another');
  start(newSecret());
  await setDay('created', limits.siteNew);
  await assert.rejects(syncOnce(), refused('day'));
  await setDay('created', wasDay.created);
  await site.db.prepare('UPDATE networks SET saves = ?').bind(limits.savesPerNetwork).run();
  await assert.rejects(syncOnce(), refused('busy'));
  await site.db.prepare('UPDATE networks SET saves = 0').run();
  await site.db.prepare('UPDATE networks SET created = ?').bind(limits.newPerNetwork).run();
  await assert.rejects(syncOnce(), refused('new'));
  address += 100;
  await syncOnce();
  assert.ok(!pending());
  await on('phone');
  assert.deepEqual(titles(), ['One', 'Two']);
});

test('a burst of saves is slowed down', async () => {
  const { id, token } = await derive(await pair('One'));
  const answers = [];
  for (let n = 0; n < 12; n++) answers.push(await site.worker.fetch(`${site.url}api/v/${id}`, { method: 'PUT', body: 'x', headers: { authorization: `Bearer ${token}`, 'x-version': '99' } }));
  assert.equal(answers[0].status, 409);
  assert.deepEqual([answers.at(-1).status, answers.at(-1).headers.get('x-why')], [429, 'busy']);
});

test('two saves of the same version: one wins, and only that one is counted', async () => {
  const { id, token } = await derive(newSecret());
  const saves = async () => (await site.db.prepare('SELECT saves FROM days').first()).saves;
  const was = await saves();
  const put = (version) => fetch(`/api/v/${id}`, { method: 'PUT', body: 'x', headers: { authorization: `Bearer ${token}`, 'x-version': version } });
  for (const version of ['0', '1']) {
    const answers = await Promise.all([put(version), put(version), put(version)]);
    assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409, 409]);
  }
  assert.equal(await saves(), was + 2);
});

test('the nightly clean-up deletes old counts and collections nobody opens', async () => {
  const secret = await pair('One');
  const month = (n) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };
  const opened = (value) => site.db.prepare('UPDATE collections SET opened = ?').bind(value).run();
  await site.db.batch([
    site.db.prepare("INSERT INTO days (day, salt) VALUES ('2026-01-01', 'x')"),
    site.db.prepare("INSERT INTO networks (day, network, created) VALUES ('2026-01-01', 'x', 1)"),
  ]);
  await opened(month(limits.keepMonths));
  await site.worker.scheduled({ cron: '10 0 * * *' });
  for (const table of ['days', 'networks']) assert.equal(await site.db.prepare(`SELECT count(*) AS n FROM ${table} WHERE day = '2026-01-01'`).first('n'), 0, table);
  // opening it counts, without a save
  assert.equal(await known(secret), true);
  assert.equal((await row(secret)).opened, month(0));
  await opened(month(limits.keepMonths + 1));
  await site.worker.scheduled({ cron: '10 0 * * *' });
  assert.equal(await known(secret), false);
});

test('addresses are counted by home connection, and never stored', async () => {
  assert.equal(network('203.0.113.7'), '203.0.113.7');
  assert.equal(network('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2');
  assert.equal(network('2001:0db8:0001:0002::1'), '2001:db8:1:2');
  assert.equal(network('2001:db8::1'), '2001:db8:0:0');
  assert.equal(network('::1'), '0:0:0:0');
  await pair('One');
  const { results } = await site.db.prepare('SELECT network FROM networks').all();
  for (const { network: stored } of results) assert.match(stored, /^[0-9a-f]{64}$/);
});

test('the secret travels as a link or as 24 words', async () => {
  const secret = newSecret();
  const words = await toWords(secret);
  assert.equal(words.length, 24);
  assert.equal(await readPairing(` ${words.join('\n').toUpperCase()} `), secret);
  assert.equal(await readPairing(`https://kudos.diraven.com/#pair.${secret}`), secret);
  assert.equal((await toWords(Buffer.alloc(32).toString('base64url'))).join(' '), `${'abandon '.repeat(23)}art`);
  for (const wrong of ['', 'nope', words.slice(1).join(' '), `${'abandon '.repeat(24)}`, `#pair.${secret}x`]) assert.equal(await readPairing(wrong), null, wrong);
});
