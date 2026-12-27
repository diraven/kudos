#!/usr/bin/env node
// Makes tests/fixture.json: a collection of made-up kudos, as a backup file. Previews of branches start with it
// (src/app/preview.js), and the tests use it. Everyone in it is invented.
//
//   node tools/fixture.mjs
//
// The signed ones carry a key of their own, which only previews trust. Its private half is thrown away here.

import { writeFile } from 'node:fs/promises';
import { encode, sign, toB64url } from '../src/codec.js';
import { hashOf } from '../src/collection.js';

const ME = 'Robin', ALIAS = 'Rob';
const KEY = 'preview-1';
// title, description, icon, rarity, to, by, date, tags, origin
const KUDOS = [
  ['Touch Grass', 'Went for a walk while the couch was winning.', '🌿', 'common', ME, '', '2026-12-20', ['health'], 'mine'],
  ['Inbox Hero', 'Answered the email that had been waiting for two weeks.', '📬', 'uncommon', ME, ME, '2026-12-18', ['work'], 'mine'],
  ['Real Dinner', 'Cooked something instead of eating cereal over the sink.', '🍳', 'rare', ME, '', '2026-12-11', ['home', 'health'], 'mine'],
  ['The Printer Whisperer', 'Fixed the office printer without a single swear word that anyone could prove.', '🖨️', 'epic', 'Marlow', ME, '2026-12-05', ['work'], 'mine'],
  ['Night Shift Legend', 'Held the fort until sunrise, then made pancakes for everyone who came to take over.', '🌙', 'legendary', ME, 'Odette', '2026-11-30', ['work', 'friends'], 'received'],
  ['One of a Kind', 'There is exactly one of these, and it is yours.', '💎', 'unique', ME, 'The Owner', '2026-11-22', ['favourites'], 'received'],
  ['Same Name Club', 'From one Robin to another. No, the other one.', '🪞', 'rare', ME, ME, '2026-11-14', ['friends'], 'received'],
  ['Plant Parent', 'Kept a fern alive for a whole year.', '🪴', 'uncommon', ALIAS, 'Juniper', '2026-10-28', ['home'], 'received'],
  ['Brave Call', 'Picked up the phone and dialled, on the first try.', '📞', 'rare', 'Juniper', ALIAS, '2026-10-09', ['friends'], 'mine'],
  ['A Title That Uses Every Character It Is Allowed to Have, Yes', 'A description that does the same: it goes on for as long as it can, wraps onto several lines, and shows whether a card with a lot to say still looks as tidy as one with few words.', '📏', 'epic', 'Bartholomew Featherstonehaugh-Montgomery', 'The Committee for Unreasonably Long Name', '2026-09-30', ['a tag of twenty-four char'.slice(0, 24)], 'mine'],
  ['Ok', '', 'OK', 'common', '', '', '2026-09-12', [], 'mine'],
  ['Bug Squasher', 'Found it. It was a comma.', '🐛', 'uncommon', ME, 'Basil', '2026-08-21', ['work', 'code'], 'received'],
  ['Deep Breath', 'Counted to ten, and then to ten again.', '🫁', 'common', ME, '', '2026-07-19', ['health'], 'mine'],
  ['Mountain Goat', 'Reached the top before the snacks ran out.', '🐐', 'epic', ME, '', '2026-07-04', ['outdoors', 'health'], 'mine'],
  ['Cake Diplomat', 'Ended an argument with a well-timed slice.', '🍰', 'rare', 'Odette', ME, '2026-06-15', ['friends'], 'mine'],
  ['Early Bird', 'Saw the sunrise on purpose.', '🐦', 'uncommon', ME, '', '2026-05-02', ['health'], 'mine'],
  ['Founder’s Seal', 'Signed, sealed and delivered.', '📜', 'legendary', ME, 'The Owner', '2026-04-01', ['favourites', 'work'], 'received'],
  ['Spring Cleaning', 'Found the floor.', '🧹', 'common', ME, '', '2026-03-21', ['home'], 'mine'],
  ['Level Up', 'Passed the exam that everyone said was impossible.', '🎓', 'legendary', ME, 'Juniper', '2025-12-19', ['learning'], 'received'],
  ['Polyglot', 'Ordered soup in a new language, and got soup.', '🥣', 'rare', ME, '', '2025-11-08', ['learning'], 'mine'],
  ['Helping Hand', 'Carried the sofa up four floors.', '🛋️', 'uncommon', 'Basil', ALIAS, '2025-09-13', ['friends', 'home'], 'mine'],
  ['Rubber Duck', 'Listened until the problem solved itself.', '🦆', 'uncommon', ME, 'Marlow', '2025-08-27', ['code'], 'received'],
  ['Marathon, Eventually', 'Ran the first kilometre of many.', '🏃', 'epic', ME, '', '2025-05-10', ['outdoors', 'health'], 'mine'],
  ['Kind Stranger', 'Gave directions, and they were right.', '🧭', 'common', '', '', '2025-02', [], 'mine'],
  ['Old Friend', 'Wrote a letter after ten years.', '✉️', 'legendary', 'Juniper', ME, '2024-12-24', ['friends'], 'mine'],
  ['First Steps', 'Opened the site and made the first kudos.', '👣', 'common', ME, '', '2024', [], 'mine'],
];

const { publicKey, privateKey } = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const items = await Promise.all(KUDOS.map(async ([t, d, i, r, to, by, on, tags, origin], at) => {
  const signed = by === 'The Owner';
  const plain = await encode({ t, ...(d && { d }), i, r, ...(to && { to }), ...(by && { by }), on, ...(signed && { k: KEY }) });
  const link = signed ? await sign(plain, privateKey) : plain;
  return { t, link, tags, origin, hashes: [await hashOf(link)], added: Date.UTC(2026, 11, 20) - at * 3600_000 };
}));
const key = { id: KEY, owner: 'The Owner', url: 'https://example.com', publicKey: toB64url(new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))) };
const tags = [...new Set(items.flatMap((item) => item.tags))];
await writeFile(new URL('../tests/fixture.json', import.meta.url), `${JSON.stringify({ kudos: 1, key, names: [ME, ALIAS], tags, items }, null, 1)}\n`);
