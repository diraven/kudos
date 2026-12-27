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
const { add, amend, backup, entryFor, earnsFirst, giveFirst, giveTag, hashOf, kindOf, label, load, make, remove, replaceTag, restore } = await import('../src/collection.js');

const byLink = async (link) => entryFor(load().items, link, await hashOf(link));
beforeEach(() => { kept.clear(); full = false; });
const keep = async (fields, tags = []) => {
  const { link, read } = await make({ to: 'Me', ...fields });
  assert.ok(await add(link, read, { tags, origin: 'mine' }));
  return byLink(link);
};
const edit = async (entry, fields, tags = entry.tags) => {
  const { link, read } = await make({ to: 'Me', ...fields });
  assert.ok(await amend(entry, link, read, { tags, kind: entry.kind }));
  return byLink(link);
};

test('starts empty', () => {
  assert.deepEqual(load(), { names: [], tags: [], items: [], removed: {} });
});

test('every link an entry ever had finds it', async () => {
  const first = await keep({ t: 'Inbox Hiro' });
  const { link } = await edit(first, { t: 'Inbox Hero' }, ['home', 'work']);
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
  const opened = await keep({ t: 'One' }, ['home', 'work']);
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

test('mine, sent or received: what the visitor says, then the names, then how it got here', () => {
  const kind = (item, names = ['Robin', 'Rob']) => kindOf({ origin: 'mine', ...item }, names);
  assert.equal(kind({ to: 'Robin', by: 'Juniper' }), 'received');
  assert.equal(kind({ to: 'Juniper', by: 'rob ' }), 'sent');
  assert.equal(kind({ by: 'Robin', origin: 'received' }), 'mine');
  // two people by the same name, or nobody the visitor knows of
  for (const origin of ['mine', 'received']) {
    assert.equal(kind({ to: 'Robin', by: 'Robin', origin }), origin);
    assert.equal(kind({ to: 'Basil', by: 'Juniper', origin }), origin);
    assert.equal(kind({ to: 'Robin', by: 'Juniper', origin }, []), origin);
  }
  assert.equal(kind({ to: 'Robin', by: 'Juniper', kind: 'mine' }), 'mine');
});

test('what was corrected by hand stays through edits, names and backups', async () => {
  const first = await keep({ t: 'One', by: 'Juniper' });
  label(first.id, { kind: 'sent', tags: ['work'] });
  const entry = await edit(load().items[0], { t: 'Two', by: 'Juniper' });
  assert.deepEqual([kindOf(entry, ['Me']), entry.origin, entry.tags], ['sent', 'mine', ['work']]);
  const text = backup();
  kept.clear();
  await restore(text);
  assert.deepEqual(load().items.map(({ kind, origin, tags }) => ({ kind, origin, tags })), [{ kind: 'sent', origin: 'mine', tags: ['work'] }]);
});

test('the first kudos a visitor makes earn one from the site, once', async () => {
  const gift = { t: 'First Steps', by: 'Kudos!' };
  assert.ok(earnsFirst(load()));
  // one that was sent to the visitor doesn't count
  const { link, read } = await make({ t: 'From someone' });
  await add(link, read, { origin: 'received' });
  assert.ok(earnsFirst(load()));
  const given = await giveFirst(gift);
  assert.equal(await giveFirst(gift), null);
  assert.equal(kindOf(given, []), 'received');
  assert.ok(!earnsFirst(load()));
  remove(given.id);
  assert.ok(!earnsFirst(load()));
  // a backup with one from before doesn't add a second
  kept.clear();
  await giveFirst({ ...gift, on: '2026-01-01' });
  const text = backup();
  kept.clear();
  await giveFirst(gift);
  assert.deepEqual(await restore(text), { added: 0, skipped: 1 });
  // nor does it come to a collection that already has some
  kept.clear();
  await keep({ t: 'One' });
  assert.ok(!earnsFirst(load()));
});

test('kinds from when they were tags become where a kudos came from', async () => {
  const old = async (t, tags, more = {}) => { const { link } = await make({ t, ...more }); return { t, ...more, id: t, link, tags, hashes: [], added: 1, edited: 1, issuer: null }; };
  const items = [await old('A', ['mine', 'work']), await old('B', ['dostané']), await old('C', ['надіслані', 'mine']), await old('D', [], { to: 'Me', by: 'Basil' }), await old('E', [])];
  const data = { tags: ['mine', 'dostané', 'work'], items, removed: {} };
  const check = () => {
    assert.deepEqual(load().items.map((item) => [item.t, item.origin, item.tags]), [['A', 'mine', ['work']], ['B', 'received', []], ['C', 'sent', []], ['D', 'received', []], ['E', 'mine', []]]);
    assert.deepEqual(load().tags, ['work']);
  };
  // in this browser
  localStorage.setItem('kudos-collection', JSON.stringify(data));
  check();
  // and in a backup
  kept.clear();
  await restore(JSON.stringify({ kudos: 1, ...data }));
  check();
  // from now on, a tag may be called anything
  label(load().items[0].id, { tags: ['mine'] });
  assert.deepEqual(load().tags, ['work', 'mine']);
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
