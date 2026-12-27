// The filters of the collection: groups of values to pick from, like in an online shop. Values picked in one group
// widen it, and the groups narrow each other down.

import { TIERS } from './codec.js';
import { kindOf, KINDS } from './collection.js';

const list = (value) => (value ? [value] : []);
// of: a kudos' own values. order: how the values are listed, or by how many kudos have them.
const GROUPS = {
  kind: { of: (item, names) => [kindOf(item, names)], order: KINDS },
  year: { of: (item) => list(item.on?.slice(0, 4)), order: 'newest' },
  tier: { of: (item) => [item.r], order: [...TIERS].reverse() },
  tag: { of: (item) => item.tags },
  by: { of: (item) => list(item.by) },
  to: { of: (item) => list(item.to) },
};
export const NONE = Object.fromEntries(Object.keys(GROUPS).map((key) => [key, []]));

const tally = (values) => values.reduce((counts, value) => counts.set(value, (counts.get(value) ?? 0) + 1), new Map());

// picked: { group: [value] }. Gives the kudos that fit, and every group with its values and how many kudos picking
// each would show, given what is picked in the other groups. A picked value that no kudos has any more, such as a
// renamed tag, doesn't count; `picked` is what is left.
export function filter(items, names, wanted) {
  const known = items.map((item) => ({ item, has: Object.fromEntries(Object.entries(GROUPS).map(([key, { of }]) => [key, of(item, names)])) }));
  const picked = Object.fromEntries(Object.entries(wanted).map(([key, values]) => [key, values.filter((value) => known.some(({ has }) => has[key].includes(value)))]));
  const fits = ({ has }, but) => Object.entries(picked).every(([key, values]) => key === but || !values.length || values.some((value) => has[key].includes(value)));
  const groups = Object.entries(GROUPS).map(([key, { order }]) => {
    const all = tally(known.flatMap(({ has }) => has[key]));
    const now = tally(known.filter((one) => fits(one, key)).flatMap(({ has }) => has[key]));
    const values = [...all.keys()].sort((a, b) => {
      if (Array.isArray(order)) return order.indexOf(a) - order.indexOf(b);
      return order === 'newest' ? b.localeCompare(a) : all.get(b) - all.get(a) || a.localeCompare(b);
    });
    return { key, values: values.map((value) => ({ value, count: now.get(value) ?? 0 })) };
  });
  return { shown: known.filter((one) => fits(one)).map(({ item }) => item), groups, picked };
}
