// Which kudos the hall shows. To change what it picks, change this file only.

import { kindOf } from './collection.js';

const COUNT = 5; // the first one is shown large

// What it picks from: the visitor's own, made for themselves or received, or else all there is.
export function choice(items, names) {
  const own = items.filter((item) => kindOf(item, names) !== 'sent');
  return own.length ? own : items;
}

// At random. The ones that hung there last (their links) come back only when there is nothing else.
export function pick(items, names, last = []) {
  const drawn = choice(items, names).map((item) => ({ item, order: Math.random() + (last.includes(item.link) ? 1 : 0) }));
  return drawn.sort((a, b) => a.order - b.order).slice(0, COUNT).map(({ item }) => item);
}
