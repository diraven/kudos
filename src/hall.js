// Which kudos the hall shows. To change what it picks, change this file only.

import { kindOf } from './collection.js';

const COUNT = 5; // the first one is shown large

// At random, from what is the visitor's own: made for themselves or received. The ones that hung there last (their
// links) come back only when there is nothing else.
export function pick(items, names, last = []) {
  const own = items.filter((item) => kindOf(item, names) !== 'sent');
  const drawn = (own.length ? own : items).map((item) => ({ item, order: Math.random() + (last.includes(item.link) ? 1 : 0) }));
  return drawn.sort((a, b) => a.order - b.order).slice(0, COUNT).map(({ item }) => item);
}
