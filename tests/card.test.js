// The card's drawing, made without a browser: every letter here is half as wide as it is high.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardSvg, shareSvg } from '../src/card.js';
import { TIERS } from '../src/codec.js';

const measure = (text, { size }) => ({ width: [...text].length * size * 0.5, ascent: size, descent: size * 0.25 });
const draw = (badge, more) => cardSvg({ t: 'Title', r: 'common', ...badge }, { label: 'Kudos', width: 400, measure, ...more });
// the lines of one part of the card
const lines = ({ svg }, part) => [...(svg.match(new RegExp(`<g class="card-${part}">.*?</g>`))?.[0] ?? '').matchAll(/<text[^>]*>([^<]*)/g)].map(([, text]) => text);

test('wraps text to the card, breaking only words that are too long', () => {
  const card = draw({ d: `one two three four five six seven eight nine ten ${'x'.repeat(60)}` });
  const told = lines(card, 'desc');
  assert.equal(told[0], 'one two three four five six seven eight nine');
  assert.equal(told.join('').replaceAll(' ', ''), `onetwothreefourfivesixseveneightnineten${'x'.repeat(60)}`);
  assert.ok(told.every((line) => line.length * 8 <= card.boxes.d.w));
  assert.ok(card.height > draw({ d: 'one' }).height);
  const cut = lines(draw({ d: 'word '.repeat(40) }, { lines: 3 }), 'desc');
  assert.equal(cut.length, 3);
  assert.match(cut[2], /…$/);
});

test('gives emoji a text of their own, with their own font', () => {
  const { svg } = draw({ d: 'Up 👍🏽 and 🇺🇦 away' }, { emojiFont: 'Emoji' });
  assert.match(svg, /<text [^>]*font-family="Emoji"[^>]*>👍🏽<\/text>/);
  assert.match(svg, /<text [^>]*font-family="Emoji"[^>]*>🇺🇦<\/text>/);
  assert.deepEqual(lines({ svg }, 'desc'), ['Up ', '👍🏽', 'and ', '🇺🇦', 'away']);
});

test('keeps hostile text as text', () => {
  const evil = '"><script>x</script>&\u0000';
  for (const { svg } of [draw({ t: evil, d: evil, i: '<', to: evil, by: evil }, { tips: { to: evil, by: evil }, date: evil }), { svg: shareSvg({ t: evil, r: 'rare' }, { label: evil, kicker: evil, host: evil, measure }) }]) {
    assert.doesNotMatch(svg, /<script|\u0000|&(?!#\d+;)/);
  }
});

test('draws every rarity, the same way every time, as high as asked', () => {
  for (const r of TIERS) {
    const card = draw({ r, by: 'Robin' }, { date: '2026', signed: true, minHeight: 500 });
    assert.equal(card.height, 500);
    assert.ok(card.natural < 500);
    assert.doesNotMatch(card.svg, /NaN|undefined/);
    assert.equal(card.svg, draw({ r, by: 'Robin' }, { date: '2026', signed: true, minHeight: 500 }).svg);
    // everything it refers to is there
    for (const [, id] of card.svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(card.svg.includes(`id="${id}"`), `${r}: ${id}`);
  }
});

test('leaves the texts to the editor, with room for its fields', () => {
  const card = draw({ d: 'Text', by: 'Robin' }, { edit: { t: 90, d: 120, air: 5 }, date: '2026' });
  assert.deepEqual(lines(card, 'title'), []);
  assert.deepEqual([card.boxes.t.h, card.boxes.d.h], [90, 120]);
  assert.deepEqual(Object.keys(card.boxes).sort(), ['by', 'd', 'i', 'r', 't', 'to']);
});

test('is the colour that the page around it uses for its rarity', async () => {
  const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  for (const r of TIERS.filter((tier) => tier !== 'unique')) assert.match(css, new RegExp(`\\.tier-${r} +\\{ --tier: ${draw({ r }).svg.match(/<rect [^>]*rx="14" fill="(#\w+)"/)[1]};`));
});
