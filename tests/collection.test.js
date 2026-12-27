// The collection without a page: entries, tags, and backups that come from anyone.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { encode, open } from '../src/codec.js';

const kept = new Map();
let full = false;
globalThis.localStorage = {
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => { if (full) throw new Error('full'); kept.set(key, value); },
};
const { backup, byLink, edited, entryOf, load, make, put, remove, replaceTag, restore, signerOf } = await import('../src/collection.js');

beforeEach(() => { kept.clear(); full = false; });
const add = async (fields, tags = ['mine']) => {
  const { link, badge } = await make({ to: 'Me', ...fields });
  const entry = await entryOf(link, badge, tags);
  assert.ok(put(entry));
  return entry;
};

test('starts empty, with the usual tags', () => {
  assert.deepEqual(load(), { tags: ['mine', 'sent', 'received'], items: [] });
});

test('every link an entry ever had finds it', async () => {
  const first = await add({ t: 'Inbox Hiro' });
  const { link, badge } = await make({ t: 'Inbox Hero', to: 'Me' });
  put(await edited(first, link, badge, ['mine', 'work']));
  assert.equal(load().items.length, 1);
  assert.equal((await byLink(first.link)).t, 'Inbox Hero');
  assert.equal((await byLink(link)).id, first.id);
  assert.ok(load().tags.includes('work'));
  assert.equal(await byLink(await encode({ t: 'Other' })), undefined);
});

test('a key id in an unsigned link does not make it signed', async () => {
  const link = await encode({ t: 'Fake', k: 'diraven-1' });
  const { badge } = await open(link, []);
  assert.equal(signerOf(await entryOf(link, badge, [])), null);
  assert.equal(signerOf({ link: `${link}.sig`, k: 'diraven-1' }), 'DiRaven');
});

test('a tag is renamed, merged into another, or deleted everywhere', async () => {
  await add({ t: 'One' }, ['mine', 'work']);
  await add({ t: 'Two' }, ['work']);
  replaceTag('work', 'mine');
  assert.deepEqual(load().items.map((item) => item.tags), [['mine'], ['mine']]);
  assert.ok(!load().tags.includes('work'));
  replaceTag('mine', null);
  assert.deepEqual(load().items.map((item) => item.tags), [[], []]);
});

test('a backup brings everything back once, old links included', async () => {
  const first = await add({ t: 'One' }, ['work']);
  const { link, badge } = await make({ t: 'One, edited', to: 'Me' });
  put(await edited(first, link, badge, ['work']));
  const gone = await add({ t: 'Two' });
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
  const entry = await add({ t: 'One' });
  const text = backup();
  full = true;
  assert.equal(remove(entry.id), false);
  assert.equal(load().items.length, 1);
  kept.clear();
  assert.equal(await restore(text), null);
});
