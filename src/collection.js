// The visitor's own collection of kudos, kept in this browser. No page code in here.
//
// Stored as { names: [who the visitor is], tags: [name], items: [{ id, ...the card's fields, tags, origin, kind, link, hashes, added, edited }], removed: { id: when } }.
// `issuer` is who signed the link, checked when it came in, or null. `link` is the current link fragment. `hashes` names every link the entry has had, the one it came from included, so an
// old link still finds it after edits. `origin` and `kind` say whether it is mine, sent or received (kindOf). `removed` tells other devices what was taken out (sync.js).

import config from './config.js';
import { encode, open, sign } from './codec.js';
import { strings, LANGS } from './i18n.js';

const STORE = 'kudos-collection';
const FIELDS = ['t', 'd', 'i', 'r', 'to', 'by', 'on'];
export const TAG_LENGTH = 24;
export const NAME_LENGTH = 40; // like the names on a card

export const fieldsOf = (kudos) => Object.fromEntries(FIELDS.filter((key) => kudos[key]).map((key) => [key, kudos[key]]));

// ---------- storage ----------

export function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE));
    if (data) return { names: [], removed: {}, ...upToDate(data) };
  } catch { /* storage blocked: nothing is kept */ }
  return { names: [], tags: [], items: [], removed: {} };
}

// Edits what is stored right now, so a change from another tab is never written over. False when the browser won't store it.
export function change(edit) {
  const data = load();
  edit(data);
  data.tags = unique([...data.tags, ...data.items.flatMap((item) => item.tags)]);
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
  } catch {
    return false;
  }
  changed();
  return true;
}

// Runs after every change made in this tab.
const listeners = [];
const changed = () => listeners.forEach((run) => run());
export const onChange = (run) => listeners.push(run);

export const onOtherTab = (run) => addEventListener('storage', (e) => { if (e.key === STORE || e.key === null) run(); });

export const unique = (list) => [...new Set(list)];

// ---------- entries ----------

// The signature is left out: signing the same card again gives the same kudos.
export const payloadOf = (link) => link.split('.').slice(0, 2).join('.');
const current = (items, link) => items.find((item) => payloadOf(item.link) === payloadOf(link));

export async function hashOf(link) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payloadOf(link))));
  return [...digest.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const byId = (id) => load().items.find((item) => item.id === id);
// The entry that says exactly this.
export const sameAs = (link) => current(load().items, link);
// That one, or else an entry that said it before it was edited. hash: the link's hashOf().
export const entryFor = (items, link, hash) => current(items, link) ?? items.find((item) => item.hashes.includes(hash));

// read: what open() found in the link, so an entry never claims more than its link proves.
async function entryOf(link, { badge, issuer }, more, added = Date.now()) {
  return { id: crypto.randomUUID(), ...badge, issuer, tags: [], ...more, link, hashes: [await hashOf(link)], added, edited: added };
}

// more: { tags, origin, kind }. A link that is already here, from a second click or another tab, doesn't go in twice.
export async function add(link, read, more) {
  const entry = await entryOf(link, read, more);
  return change((data) => { if (!current(data.items, link)) data.items.push(entry); });
}

// Saves an edit of `was`, the entry as the editor opened it, over what is stored by now: another tab may have changed it.
export async function amend(was, link, read, { tags, kind }) {
  const next = await entryOf(link, read, { origin: was.origin });
  return change((data) => {
    const at = data.items.findIndex((item) => item.id === was.id);
    const now = data.items[at] ?? was;
    const merged = {
      ...next,
      id: was.id,
      added: was.added,
      kind: kind === was.kind ? now.kind : kind,
      hashes: unique([...now.hashes, ...next.hashes]),
      tags: unique([...now.tags.filter((tag) => tags.includes(tag) || !was.tags.includes(tag)), ...tags.filter((tag) => !was.tags.includes(tag))]),
    };
    if (at < 0) data.items.push({ ...merged, tags });
    else data.items[at] = merged;
  });
}

// Changes what isn't on the card: { tags } or { kind }.
export const label = (id, more) => change((data) => {
  data.items = data.items.map((item) => (item.id === id ? { ...item, ...more, edited: Date.now() } : item));
});

export const remove = (id) => change((data) => {
  // never before the last edit, which may carry the time of a device whose clock is ahead
  data.removed[id] = Math.max(Date.now(), byId(id)?.edited ?? 0);
  data.items = data.items.filter((item) => item.id !== id);
});
// Counts as an edit after the removal, which another device may have heard of by now.
export const putBack = (entry) => change((data) => {
  if (!data.items.some((item) => item.id === entry.id)) data.items.push({ ...entry, edited: Math.max(Date.now(), (data.removed[entry.id] ?? 0) + 1) });
  delete data.removed[entry.id];
});

// ---------- the first kudos ----------

// The site gives a visitor one card, for the first kudos they make. Its id is always the same, so that it is given only
// once: the collection remembers a removed one, and devices that sync share it.
const FIRST = 'first-kudos';
const hadFirst = ({ items, removed }) => FIRST in removed || items.some((item) => item.id === FIRST);
export const earnsFirst = (data) => !hadFirst(data) && !data.items.some((item) => item.origin === 'mine');
// Resolves with the entry, or null when another tab was quicker or the browser won't store it.
export async function giveFirst(fields) {
  const { link, read } = await make(fields);
  const entry = { ...await entryOf(link, read, { origin: 'received' }), id: FIRST, edited: 0 }; // anything another device did to its own counts for more
  let given = false;
  const stored = change((data) => {
    given = !hadFirst(data) && !current(data.items, link);
    if (given) data.items.push(entry);
  });
  return stored && given ? entry : null;
}

// ---------- mine, sent or received ----------

export const KINDS = ['mine', 'sent', 'received'];

// What the visitor said it is; or what the names on the card say; or, when those could mean anyone, how it got here.
// So it follows the visitor's names whenever they change, but never overrules the visitor.
export function kindOf({ kind, origin, to = '', by = '' }, names) {
  const isMe = (name) => names.some((mine) => mine.toLowerCase() === name.trim().toLowerCase());
  if (kind) return kind;
  if (isMe(to) && !isMe(by) && by.trim()) return 'received';
  if (isMe(by) && !isMe(to)) return to.trim() ? 'sent' : 'mine';
  return origin;
}

// Kinds used to be ready-made tags, in the language of the day. An entry from then has them as its origin.
const kindOfTag = Object.fromEntries(Object.keys(LANGS).flatMap((code) => KINDS.map((kind) => [strings(code)[`tag.${kind}`], kind])));
const withoutKinds = (tags, items) => (items.length && items.every((item) => item.origin) ? tags : tags.filter((tag) => !Object.hasOwn(kindOfTag, tag)));
function withOrigin(item) {
  if (item.origin) return item;
  const kinds = item.tags.map((tag) => kindOfTag[tag]);
  const origin = ['received', 'sent', 'mine'].find((kind) => kinds.includes(kind)) ?? (item.by && item.by !== item.to ? 'received' : 'mine');
  return { ...item, origin, tags: withoutKinds(item.tags, []) };
}
export const upToDate = (data) => ({ ...data, items: data.items.map(withOrigin), tags: withoutKinds(data.tags, data.items) });

// ---------- tags ----------

// Renames a tag everywhere, or with no new name takes it off everything.
export const replaceTag = (tag, next) => change((data) => {
  const swap = (tags) => unique(tags.flatMap((name) => (name === tag ? next ?? [] : name)));
  data.tags = swap(data.tags);
  data.items = data.items.map((item) => (item.tags.includes(tag) ? { ...item, tags: swap(item.tags), edited: Date.now() } : item));
});

// Undoes a deletion: the tag is back, on the entries that had it.
export const giveTag = (tag, ids) => change((data) => {
  data.tags = unique([...data.tags, tag]);
  data.items = data.items.map((item) => (ids.includes(item.id) ? { ...item, tags: unique([...item.tags, tag]), edited: Date.now() } : item));
});

// ---------- backup ----------

export const backup = () => {
  const { names, tags, items } = load();
  return JSON.stringify({ kudos: 1, names, tags, items: items.map(({ id, issuer, edited, ...item }) => (id === FIRST ? { id, ...item } : item)) }, null, 1);
};

const texts = (list, fits) => (Array.isArray(list) ? unique(list.filter((value) => typeof value === 'string' && fits(value))) : []);
const tagsIn = (list) => texts(list, (tag) => tag.trim() && tag.length <= TAG_LENGTH);
const namesIn = (list) => texts(list, (name) => name.trim() && name.length <= NAME_LENGTH);

// An entry from outside, with everything its link says read from the link again.
async function entryFrom(item) {
  const known = (kind) => (KINDS.includes(kind) ? kind : undefined);
  const more = { tags: tagsIn(item.tags), origin: known(item.origin), kind: known(item.kind) };
  const entry = withOrigin(await entryOf(item.link, await open(item.link, config.keys), more, Number.isFinite(item.added) ? item.added : undefined));
  return { ...entry, ...(item.id === FIRST && { id: FIRST }), hashes: unique([...entry.hashes, ...texts(item.hashes, (hash) => /^[0-9a-f]{16}$/.test(hash))]) };
}

// A whole collection from outside, such as a synced one: whoever made its code could have put anything in.
// Rejects if any part of it isn't right, so nothing is dropped quietly.
export async function readData({ items, names, tags, removed }) {
  const fits = (id, when) => /^[\w-]{1,64}$/.test(id) && Number.isFinite(when);
  if (!items.every((item) => fits(item.id, item.edited)) || !Object.entries(removed).every((entry) => fits(...entry))) throw new Error('Not a collection');
  return { items: await Promise.all(items.map(async (item) => ({ ...await entryFrom(item), id: item.id, edited: item.edited }))), names: names && namesIn(names), tags: withoutKinds(tagsIn(tags), items), removed };
}

// Adds what a backup holds to what is here. The file may come from anyone, so every card is read from its link again.
// Resolves with { added, skipped }, or null for a file that isn't a backup or a browser that won't store it.
export async function restore(text) {
  let file;
  try { file = JSON.parse(text); } catch { return null; }
  if (file?.kudos !== 1 || !Array.isArray(file.items)) return null;
  // async, so an item that isn't even an object is a rejection too
  const read = await Promise.allSettled(file.items.map(async (item) => entryFrom(item)));
  let added = 0;
  const stored = change((data) => {
    // what is here, in any form it ever had, stays as it is
    const known = new Set(data.items.flatMap((item) => item.hashes));
    for (const { value } of read) {
      if (!value || value.hashes.some((hash) => known.has(hash)) || current(data.items, value.link)) continue;
      if (value.id === FIRST && hadFirst(data)) continue;
      data.items.push(value);
      added++;
    }
    data.names = unique([...data.names, ...namesIn(file.names)]);
    data.tags = unique([...data.tags, ...withoutKinds(tagsIn(file.tags), file.items.filter(Boolean))]);
  });
  return stored ? { added, skipped: file.items.length - added } : null;
}

// ---------- making a link ----------

// Resolves with { link, read } for the fields of a card, read being what open() finds in it, or rejects with a BadgeError.
// signer: who signs it (signing.js), if anyone.
export async function make(fields, signer) {
  const plain = await encode({ ...fieldsOf(fields), k: signer?.id });
  const link = signer ? await sign(plain, signer.privateKey) : plain;
  return { link, read: await open(link, config.keys) };
}
