// Which kudos the hall shows. To change what it picks, change this file only.

import { TIERS } from './codec.js';
import { kindOf } from './collection.js';

const COUNT = 5; // the first one is shown large

// What it picks from: the visitor's own, made for themselves or received, or else all there is.
export function choice(items, names) {
  const own = items.filter((item) => kindOf(item, names) !== 'sent');
  return own.length ? own : items;
}

// The first is one of the rarest: of the highest rarity there is and, while that leaves nothing to choose from, the
// next ones down. Its rarity stays its alone: the others are any of the other rarities, even if that leaves fewer. What
// hung there last (their links, the first one first) comes back only when there is nothing else.
export function pick(items, names, last = []) {
  const own = choice(items, names);
  const rarest = [];
  for (const tier of [...TIERS].reverse()) if (rarest.length < 2) rarest.push(...own.filter((item) => item.r === tier));
  const [first] = draw(rarest, last.slice(0, 1));
  return [first, ...draw(own.filter((item) => item.r !== first.r), last)].slice(0, COUNT);
}

// Shuffled, with the ones to avoid at the end.
function draw(items, avoid) {
  const order = new Map(items.map((item) => [item, Math.random() + (avoid.includes(item.link) ? 1 : 0)]));
  return [...items].sort((a, b) => order.get(a) - order.get(b));
}
