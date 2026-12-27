// What the collection's filters find, and what the hall picks.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../src/codec.js';
import { kindOf } from '../src/collection.js';
import { filter, NONE } from '../src/filters.js';
import { pick } from '../src/hall.js';

const { key, names, items: stored } = JSON.parse(await readFile(new URL('./fixture.json', import.meta.url)));
const items = await Promise.all(stored.map(async (item) => ({ ...(await open(item.link, [key])).badge, ...item })));
const run = (picked) => {
  const { shown, groups } = filter(items, names, { ...NONE, ...picked });
  return { shown, counts: Object.fromEntries(groups.map((group) => [group.key, Object.fromEntries(group.values.map(({ value, count }) => [value, count]))])), order: Object.fromEntries(groups.map((group) => [group.key, group.values.map(({ value }) => value)])) };
};

test('nothing picked shows everything, with every kudos counted', () => {
  const { shown, counts, order } = run({});
  assert.equal(shown.length, items.length);
  assert.equal(Object.values(counts.kind).reduce((a, b) => a + b), items.length);
  assert.deepEqual(order.kind, ['mine', 'sent', 'received']);
  assert.deepEqual(order.year, ['2026', '2025', '2024']);
  assert.deepEqual(order.tier.slice(0, 2), ['unique', 'legendary']);
  const used = order.tag.map((tag) => counts.tag[tag]);
  assert.deepEqual(used, [...used].sort((a, b) => b - a));
});

test('values of a group add up, and groups narrow each other down', () => {
  const work = run({ tag: ['work'] }).shown.length, home = run({ tag: ['home'] }).shown.length;
  const both = run({ tag: ['work', 'home'] });
  assert.equal(both.shown.length, new Set([...run({ tag: ['work'] }).shown, ...run({ tag: ['home'] }).shown]).size);
  assert.ok(both.shown.length > Math.max(work, home));
  const narrow = run({ tag: ['work', 'home'], year: ['2025'] });
  assert.ok(narrow.shown.length < both.shown.length);
  // a count says what picking it would show, so the group's own picks don't change it
  assert.equal(narrow.counts.tag.friends, run({ tag: ['friends'], year: ['2025'] }).shown.length);
  assert.equal(narrow.counts.year['2026'], run({ tag: ['work', 'home'], year: ['2026'] }).shown.length);
});

test('a picked value that is gone doesn’t count', () => {
  const { shown, picked } = filter(items, names, { ...NONE, tag: ['renamed since'], year: ['2025'] });
  assert.deepEqual([picked.tag, picked.year], [[], ['2025']]);
  assert.equal(shown.length, run({ year: ['2025'] }).shown.length);
});

test('the hall shows what is the visitor’s own, and others the next time', () => {
  const first = pick(items, names);
  assert.equal(first.length, 5);
  for (let i = 0; i < 50; i++) for (const item of pick(items, names)) assert.notEqual(kindOf(item, names), 'sent');
  const last = first.map((item) => item.link);
  assert.ok(pick(items, names, last).slice(1).every((item) => !last.includes(item.link)));
  // a small collection shows all it has
  assert.equal(pick(items.slice(0, 2), names, last).length, 2);
  const sent = items.filter((item) => kindOf(item, names) === 'sent');
  assert.ok(pick(sent, names).length > 0);
});

test('the hall’s first place goes to the rarest, or the rarity below when there is only one', () => {
  const of = (...tiers) => tiers.map((r, i) => ({ r, link: `${r} ${i}`, origin: 'mine' }));
  const firsts = (all) => {
    let hung = [];
    const seen = Array.from({ length: 60 }, () => {
      const next = pick(all, [], hung.map((item) => item.link));
      assert.equal(new Set(next).size, next.length);
      assert.ok(all.length === 1 || next[0] !== hung[0]);
      // no other shares its rarity, and the rest fill the places left
      assert.equal(next.length, 1 + Math.min(4, all.filter((item) => item.r !== next[0].r).length));
      assert.ok(next.slice(1).every((item) => item.r !== next[0].r));
      hung = next;
      return next[0].r;
    });
    return [...new Set(seen)].sort();
  };
  assert.deepEqual(firsts(of('epic', 'epic', 'rare', 'common', 'common', 'common')), ['epic']);
  assert.deepEqual(firsts(of('unique', 'epic', 'epic', 'rare', 'common')), ['epic', 'unique']);
  assert.deepEqual(firsts(of('epic', 'common')), ['common', 'epic']);
  assert.deepEqual(firsts(of('rare')), ['rare']);
  assert.deepEqual(firsts(of('rare', 'rare')), ['rare']);
});
