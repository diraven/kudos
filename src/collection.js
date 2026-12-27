// The visitor's own collection of kudos, kept in this browser. No page code in here.
//
// Stored as { tags: [name], items: [{ id, ...the card's fields, tags, link, hashes, added, edited }] }.
// `link` is the current link fragment. `hashes` names every link the entry has had, the one it came from included, so an
// old link still finds it after edits.

import config from './config.js';
import { encode, open } from './codec.js';
import { t } from './i18n.js';

const STORE = 'kudos-collection';
const FIELDS = ['t', 'd', 'i', 'r', 'to', 'by', 'on'];
export const TAG_LENGTH = 24;

export const fieldsOf = (kudos) => Object.fromEntries(FIELDS.filter((key) => kudos[key]).map((key) => [key, kudos[key]]));
// Who signed a link that was already checked. The key id alone proves nothing: anyone can write one into an unsigned link.
export const signerOf = (item) => (item.link.split('.').length === 3 ? config.keys.find((key) => key.id === item.k)?.owner : null);

// ---------- storage ----------

export function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE));
    if (data) return data;
  } catch { /* storage blocked: nothing is kept */ }
  return { tags: [t('tag.mine'), t('tag.sent'), t('tag.received')], items: [] };
}

// Edits what is stored right now, so a change from another tab is never written over. False when the browser won't store it.
export function change(edit) {
  const data = load();
  edit(data);
  data.tags = unique([...data.tags, ...data.items.flatMap((item) => item.tags)]);
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export const onOtherTab = (run) => addEventListener('storage', (e) => { if (e.key === STORE || e.key === null) run(); });

const unique = (list) => [...new Set(list)];

// ---------- entries ----------

// The signature is left out: signing the same card again gives the same kudos.
async function hashOf(link) {
  const payload = link.split('.').slice(0, 2).join('.');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload)));
  return [...digest.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const byId = (id) => load().items.find((item) => item.id === id);
export async function byLink(link) {
  const hash = await hashOf(link);
  return load().items.find((item) => item.hashes.includes(hash));
}

// badge: what open() read from the link, so an entry never says anything its link doesn't.
export async function entryOf(link, badge, tags, added = Date.now()) {
  return { id: crypto.randomUUID(), ...badge, tags, link, hashes: [await hashOf(link)], added, edited: added };
}

export async function edited(entry, link, badge, tags) {
  const { id, added, hashes } = entry;
  return { id, ...badge, tags, link, hashes: unique([...hashes, await hashOf(link)]), added, edited: Date.now() };
}

// Puts an entry in, in place of the one with its id if there is one. A link that is already here, from a second click or
// another tab, doesn't go in twice.
export const put = (entry) => change((data) => {
  const at = data.items.findIndex((item) => item.id === entry.id);
  if (at >= 0) data.items[at] = entry;
  else if (!data.items.some((item) => item.hashes.includes(entry.hashes[0]))) data.items.push(entry);
});

export const remove = (id) => change((data) => { data.items = data.items.filter((item) => item.id !== id); });

// ---------- tags ----------

// Renames a tag everywhere, or with no new name takes it off everything.
export const replaceTag = (tag, next) => change((data) => {
  const swap = (tags) => unique(tags.flatMap((name) => (name === tag ? next ?? [] : name)));
  data.tags = swap(data.tags);
  data.items = data.items.map((item) => (item.tags.includes(tag) ? { ...item, tags: swap(item.tags), edited: Date.now() } : item));
});

// ---------- backup ----------

export const backup = () => {
  const { tags, items } = load();
  return JSON.stringify({ kudos: 1, tags, items: items.map(({ id, edited: _, ...item }) => item) }, null, 1);
};

const strings = (list, fits) => (Array.isArray(list) ? unique(list.filter((value) => typeof value === 'string' && fits(value))) : []);
const tagsIn = (list) => strings(list, (tag) => tag.trim() && tag.length <= TAG_LENGTH);

// Adds what a backup holds to what is here. The file may come from anyone, so every card is read from its link again.
// Resolves with { added, skipped }, or null for a file that isn't a backup or a browser that won't store it.
export async function restore(text) {
  let file;
  try { file = JSON.parse(text); } catch { return null; }
  if (file?.kudos !== 1 || !Array.isArray(file.items)) return null;
  const read = await Promise.allSettled(file.items.map(async (item) => {
    const { badge } = await open(item.link, config.keys);
    const entry = await entryOf(item.link, badge, tagsIn(item.tags), Number.isFinite(item.added) ? item.added : undefined);
    return { ...entry, hashes: unique([...entry.hashes, ...strings(item.hashes, (hash) => /^[0-9a-f]{16}$/.test(hash))]) };
  }));
  let added = 0;
  const stored = change((data) => {
    const known = new Set(data.items.flatMap((item) => item.hashes));
    for (const { value } of read) {
      if (!value || value.hashes.some((hash) => known.has(hash))) continue;
      data.items.push(value);
      value.hashes.forEach((hash) => known.add(hash));
      added++;
    }
    data.tags = unique([...data.tags, ...tagsIn(file.tags)]);
  });
  return stored ? { added, skipped: file.items.length - added } : null;
}

// ---------- making a link ----------

// Resolves with { link, badge } for the fields of a card, or rejects with a BadgeError.
export async function make(fields) {
  const link = await encode(fieldsOf(fields));
  return { link, badge: (await open(link, [])).badge };
}
