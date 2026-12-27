// Keeps the collection the same on every device that has its secret (secret.js). No page code in here.
//
// The server holds one encrypted copy with a version number. A device downloads it, merges it with its own, and
// uploads the result, which the server refuses if another device got there first.

import { change, KINDS, load, payloadOf, readData, upToDate } from './collection.js';
import { MAX_BYTES, derive, newSecret, seal, unseal } from './secret.js';

// ---------- what this device knows ----------

// { secret, base, version, bytes, at }: base is the copy both sides had after the last sync, at that version and
// encrypted size. moving: { secret, mark }, from the last unpairing this device began.
// { unpaired: true } once another device has cut this one off. {} while sync is off.
const STORE = 'kudos-sync';
export function state() {
  try {
    const known = JSON.parse(localStorage.getItem(STORE)) ?? {};
    return known.base ? { ...known, base: upToDate(known.base) } : known;
  } catch {
    return {};
  }
}
export const setState = (next) => localStorage.setItem(STORE, JSON.stringify(next));
export const onOtherTabState = (run) => addEventListener('storage', (e) => { if (e.key === STORE) run(); });
export const start = (secret) => setState({ secret, base: null, version: 0 });

// Is there anything here the server hasn't got?
export const pending = (data = load(), { base } = state()) => !base || fingerprint(data) !== fingerprint(base);

// ---------- merging ----------

// Names go by whoever changed them, and add up when both did.
function mergeNames(base, mine = [], theirs = mine) {
  const same = (names) => names.join() === base?.join();
  if (same(mine)) return theirs;
  return same(theirs) ? mine : [...new Set([...mine, ...theirs])];
}

// Tags from both sides count, except one that either side has taken off since they last agreed.
function mergeTags(base, mine, theirs) {
  return [...new Set([...theirs, ...mine])].filter((tag) => !base?.includes(tag) || (mine.includes(tag) && theirs.includes(tag)));
}

// Changed on one side only: that side counts. On both: the newer edit.
const later = (base, a, b, key = 'link') => {
  if (base?.[key] === a[key]) return b;
  return base?.[key] === b[key] || newer(a, b) ? a : b;
};
const newer = (a, b) => (a.edited !== b.edited ? a.edited > b.edited : a.link >= b.link);
const older = (a, b) => (a.added !== b.added ? a.added < b.added : a.id < b.id);

function mergeItem(base, a, b) {
  const hashes = [...new Set([...a.hashes, ...b.hashes])];
  // nobody takes a kind off, so one that is missing is only unknown to that device
  const kind = later(base, a, b, 'kind').kind ?? a.kind ?? b.kind;
  // when it was made on one device and its link opened on another, it is the visitor's own
  const origin = KINDS.find((one) => [a.origin, b.origin].includes(one));
  return { ...later(base, a, b), kind, origin, added: Math.min(a.added, b.added), edited: Math.max(a.edited, b.edited), hashes, tags: mergeTags(base?.tags, a.tags, b.tags) };
}

// base: what both sides had when this device last synced, or null for a first meeting.
export function merge(base, mine, theirs) {
  const removed = { ...mine.removed };
  for (const [id, when] of Object.entries(theirs.removed)) removed[id] = Math.max(when, removed[id] ?? 0);
  const before = new Map(base?.items.map((item) => [item.id, item]));
  const byId = new Map(theirs.items.map((item) => [item.id, item]));
  for (const item of mine.items) byId.set(item.id, byId.has(item.id) ? mergeItem(before.get(item.id), item, byId.get(item.id)) : item);
  // a removal sticks unless the kudos were edited after it
  const alive = [...byId.values()].filter((item) => !(removed[item.id] >= item.edited)).sort((a, b) => (older(a, b) ? -1 : 1));
  // the same kudos added on two devices are one: the earlier entry stays and takes in the other
  const items = new Map();
  for (const item of alive) {
    const twin = items.get(payloadOf(item.link));
    // of the two, a signed link says more
    const signed = [twin, item].find((one) => one?.issuer);
    items.set(payloadOf(item.link), twin ? { ...mergeItem(null, twin, item), ...(signed && { link: signed.link, issuer: signed.issuer }), id: twin.id } : item);
    if (twin) removed[item.id] = Math.max(removed[item.id] ?? 0, item.edited);
  }
  for (const { id } of items.values()) delete removed[id];
  return { items: [...items.values()], names: mergeNames(base?.names, mine.names, theirs.names), tags: mergeTags(base?.tags, mine.tags, theirs.tags), removed };
}

// The same collection always gives the same text, whatever order things were added in.
const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  return value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])])) : value;
};
export const fingerprint = ({ items, names = [], tags, removed }) => JSON.stringify(sorted({
  removed,
  names, // in order: the first one signs
  tags: [...tags].sort(),
  items: items.map((item) => ({ ...item, tags: [...item.tags].sort(), hashes: [...item.hashes].sort() })).sort((a, b) => (a.id < b.id ? -1 : 1)),
}));

// ---------- the server ----------

// Why a sync didn't happen: 'offline'; 'full' (over the size limit); 'new' (too many collections started from this
// network today); 'busy' (too many saves close together); 'day' (the whole site used up its day); or 'error'.
// retryAfter: seconds until it is worth asking again.
export class SyncError extends Error {
  constructor(why, retryAfter) {
    super(`Sync: ${why}`);
    this.why = why;
    this.retryAfter = retryAfter;
  }
}

async function ask(path, options, fine) {
  const response = await fetch(`/api/v/${path}`, options).catch(() => { throw new SyncError('offline'); });
  const { status, headers } = response;
  if (!fine.includes(status)) throw new SyncError(headers.get('x-why') ?? (status === 429 ? 'busy' : 'error'), Number(headers.get('retry-after')) || undefined);
  const body = new Uint8Array(await response.arrayBuffer().catch(() => { throw new SyncError('offline'); }));
  return { status, version: Number(headers.get('x-version')), body };
}
const get = (id, have) => ask(`${id}?have=${have}`, {}, [200, 204, 404]);
// Resolves with the new version, or null when another device saved first.
async function put({ id, token }, version, body, headers = {}) {
  if (body.length > MAX_BYTES) throw new SyncError('full');
  const answer = await ask(id, { method: 'PUT', body, headers: { authorization: `Bearer ${token}`, 'x-version': version, ...headers } }, [200, 409]);
  return answer.status === 200 ? answer.version : null;
}

// Has anyone synced with this secret?
export const known = async (secret) => (await get((await derive(secret)).id, 0)).status === 200;

// ---------- one sync ----------

const TRIES = 6;

// Downloads, merges and uploads. Everything is read again after each wait, so nothing done meanwhile is lost.
export async function syncOnce() {
  const { secret } = state();
  const place = await derive(secret);
  const stopped = () => state().secret !== secret; // turned off, or paired anew, while we waited
  for (let tries = 0; tries < TRIES; tries++) {
    const { base: agreed, version: have } = state();
    const got = await get(place.id, agreed ? have : 0);
    let theirs = got.status === 204 ? agreed : null;
    if (got.status === 200) {
      const content = await unseal(got.body, place.key);
      if (stopped()) return;
      if (content.unpaired) { await leave(content.unpaired); return; }
      theirs = await readData(content);
    }
    if (stopped()) return;
    if (theirs) {
      const { base } = state();
      if (!change((data) => Object.assign(data, merge(base, data, theirs)))) throw new SyncError('error');
      setState({ ...state(), base: theirs, version: got.version, at: Date.now(), ...(got.body.length && { bytes: got.body.length }) });
      if (!pending()) return;
    }
    const data = load();
    const body = await seal(data, place.key);
    const version = await put(place, got.version, body);
    if (stopped()) return;
    if (version) { setState({ ...state(), base: data, version, bytes: body.length, at: Date.now() }); return; }
  }
  throw new SyncError('busy', 60);
}

// The note of an unpairing is at our place. If this device wrote it but never heard back, it finishes its move.
async function leave(mark) {
  const { moving } = state();
  if (moving?.mark !== mark) { setState({ unpaired: true }); return; }
  start(moving.secret);
  await syncOnce();
}

// Moves the collection to a new secret, and leaves a note at the old place, for good, that tells the other devices to stop.
export async function unpairAll() {
  // kept before the note is written: without it, a lost answer would cut off this device too
  const moving = { secret: newSecret(), mark: crypto.randomUUID() };
  const next = await derive(moving.secret);
  let version = 0;
  for (let tries = 0; tries < TRIES; tries++) {
    await syncOnce();
    const old = state();
    if (!old.secret) return;
    const stopped = () => state().secret !== old.secret;
    const data = old.base;
    const body = await seal(data, next.key);
    version = await put(next, version, body);
    const was = await derive(old.secret);
    const note = await seal({ unpaired: moving.mark }, was.key);
    if (stopped()) return;
    setState({ ...state(), moving });
    const left = await put(was, old.version, note, { 'x-last': '1' });
    if (stopped()) return;
    if (left) {
      setState({ secret: moving.secret, base: data, version, bytes: body.length, at: Date.now() });
      return;
    }
  }
  throw new SyncError('busy', 60);
}
