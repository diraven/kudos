// Keeps the three languages and the README in step with each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LANGS, strings, why, whyLangs } from '../src/i18n.js';

const codes = Object.keys(LANGS);
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const bold = (text) => [...text.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]);
const emoji = (text) => text.match(/\p{Extended_Pictographic}/gu) ?? [];

test('every language has the same keys', () => {
  const en = Object.keys(strings('en')).sort();
  for (const code of codes) assert.deepEqual(Object.keys(strings(code)).sort(), en, code);
});

test('translations keep the same placeholders and no empty strings', () => {
  for (const [key, text] of Object.entries(strings('en'))) {
    for (const code of codes) {
      const other = strings(code)[key];
      assert.ok(other.trim(), `${code}.${key} is empty`);
      assert.deepEqual(placeholders(other), placeholders(text), `${code}.${key}`);
    }
  }
});

test('a translated Why text has the same paragraphs, badge names and emoji as English', () => {
  const en = why('en').paragraphs;
  for (const code of whyLangs()) {
    const paragraphs = why(code).paragraphs;
    assert.equal(paragraphs.length, en.length, `${code}: paragraph count`);
    en.forEach((paragraph, i) => {
      assert.deepEqual(bold(paragraphs[i]), bold(paragraph), `${code}: bold badge names in paragraph ${i + 1}`);
      assert.deepEqual(emoji(paragraphs[i]), emoji(paragraph), `${code}: emoji in paragraph ${i + 1}`);
    });
  }
});

test('an untranslated Why falls back to English', () => {
  for (const code of codes.filter((c) => !whyLangs().includes(c))) assert.deepEqual(why(code), why('en'), code);
});

test("the README's Why section is the site's English text", async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const section = readme.match(/^## Why\n\n([\s\S]*?)\n\n## /m);
  assert.ok(section, 'README has a ## Why section');
  assert.deepEqual(section[1].split('\n\n'), why('en').paragraphs);
});
