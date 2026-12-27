// The collection without a page: entries, tags, and backups that come from anyone.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { encode } from '../src/codec.js';

const kept = new Map();
let full = false;
globalThis.localStorage = {
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => { if (full) throw new Error('full'); kept.set(key, value); },
};
const { add, amend, backup, entryFor, giveTag, hashOf, load, make, remove, replaceTag, restore } = await import('../src/collection.js');

const byLink = async (link) => entryFor(load().items, link, await hashOf(link));
beforeEach(() => { kept.clear(); full = false; });
const keep = async (fields, tags = ['mine']) => {
  const { link, read } = await make({ to: 'Me', ...fields });
  assert.ok(await add(link, read, tags));
  return byLink(link);
};
const edit = async (entry, fields, tags = entry.tags) => {
  const { link, read } = await make({ to: 'Me', ...fields });
  assert.ok(await amend(entry, link, read, tags));
  return byLink(link);
};

test('starts empty, with the usual tags', () => {
  assert.deepEqual(load(), { names: [], tags: ['mine', 'sent', 'received'], items: [], removed: {} });
});

test('every link an entry ever had finds it', async () => {
  const first = await keep({ t: 'Inbox Hiro' });
  const { link } = await edit(first, { t: 'Inbox Hero' }, ['mine', 'work']);
  assert.equal(load().items.length, 1);
  assert.equal((await byLink(first.link)).t, 'Inbox Hero');
  assert.equal((await byLink(link)).id, first.id);
  assert.ok(load().tags.includes('work'));
  assert.equal(await byLink(await encode({ t: 'Other' })), undefined);
});

test('the same kudos go in once, but can be made again after an edit', async () => {
  const first = await keep({ t: 'Great work' });
  await keep({ t: 'Great work' });
  assert.equal(load().items.length, 1);
  await edit(first, { t: 'Great work, Bob' });
  const again = await keep({ t: 'Great work' });
  assert.equal(load().items.length, 2);
  assert.notEqual(again.id, first.id);
  // and a backup of the two brings both back
  const text = backup();
  kept.clear();
  assert.deepEqual(await restore(text), { added: 2, skipped: 0 });
});

test('an edit keeps what another tab did meanwhile', async () => {
  const opened = await keep({ t: 'One' }, ['mine', 'work']);
  const elsewhere = await edit(opened, { t: 'Two' });
  replaceTag('work', 'office');
  await edit(opened, { t: 'Three' }, ['work', 'new']);
  const [only] = load().items;
  assert.deepEqual([only.t, only.tags], ['Three', ['office', 'new']]);
  assert.equal((await byLink(elsewhere.link)).id, opened.id);
});

test('only a checked signature makes kudos signed', async () => {
  const link = await encode({ t: 'Fake', k: 'diraven-1' });
  const result = await restore(JSON.stringify({ kudos: 1, items: [{ link: `${link}.`, issuer: 'DiRaven' }, { link: `${link}.c2ln` }] }));
  assert.deepEqual(result, { added: 1, skipped: 1 });
  assert.equal(load().items[0].issuer, null);
});

test('a tag is renamed, merged into another, or deleted everywhere', async () => {
  await keep({ t: 'One' }, ['mine', 'work']);
  await keep({ t: 'Two' }, ['work']);
  replaceTag('work', 'mine');
  assert.deepEqual(load().items.map((item) => item.tags), [['mine'], ['mine']]);
  assert.ok(!load().tags.includes('work'));
  replaceTag('mine', null);
  assert.deepEqual(load().items.map((item) => item.tags), [[], []]);
  // undone, also for a tag nothing had
  giveTag('mine', [load().items[0].id]);
  assert.deepEqual(load().items.map((item) => item.tags), [['mine'], []]);
  giveTag('empty', []);
  assert.ok(load().tags.includes('empty'));
});

test('a backup brings everything back once, old links included', async () => {
  const first = await keep({ t: 'One' }, ['work']);
  await edit(first, { t: 'One, edited' });
  const gone = await keep({ t: 'Two' });
  const text = backup();
  remove(gone.id);
  assert.deepEqual(await restore(text), { added: 1, skipped: 1 });
  kept.clear();
  assert.deepEqual(await restore(text), { added: 2, skipped: 0 });
  assert.equal((await byLink(first.link)).t, 'One, edited');
  assert.ok(load().tags.includes('work'));
});

test('a made-up backup adds nothing its links do not say', async () => {
  for (const text of ['', 'null', '[]', '{}', '{"kudos":1}', '{"kudos":2,"items":[]}']) assert.equal(await restore(text), null, text);
  const link = await encode({ t: 'Real' });
  const unique = await encode({ t: 'Fake', r: 'unique' });
  const item = { link, t: 'Lie', id: 'x', r: 'unique', k: 'diraven-1', tags: ['ok', 7, ' ', 'x'.repeat(99)], hashes: ['no', { a: 1 }], added: 'soon' };
  assert.deepEqual(await restore(JSON.stringify({ kudos: 1, tags: 'all', items: [item, item, null, {}, { link: unique }, { link: 5 }] })), { added: 1, skipped: 5 });
  const [only] = load().items;
  assert.deepEqual([only.t, only.r, only.k, only.tags, only.hashes.length], ['Real', 'common', undefined, ['ok'], 1]);
  assert.notEqual(only.id, 'x');
  assert.ok(Number.isFinite(only.added));
});

test('says so when the browser will not store it', async () => {
  const entry = await keep({ t: 'One' });
  const text = backup();
  full = true;
  assert.equal(remove(entry.id), false);
  assert.equal(load().items.length, 1);
  kept.clear();
  assert.equal(await restore(text), null);
});
