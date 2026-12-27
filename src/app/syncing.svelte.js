// When a sync runs, and how it is going. What a sync does is in sync.js.

import { onChange } from '../collection.js';
import { t } from '../i18n.js';
import { newSecret, readPairing } from '../secret.js';
import { known, onOtherTabState, pending, setState, start, state, syncOnce, unpairAll } from '../sync.js';
import { go, toast, ui } from './ui.svelte.js';

const SOON = 3; // seconds: changes made close together go up as one
const OFTEN = 5 * 60; // seconds, while the page is in view
const FRESH = 30; // seconds in which coming back to the page doesn't ask again
const LONGEST = 60 * 60; // seconds between tries, however long the server asks to wait

const FINE = ['idle', 'waiting', 'syncing'];

class Sync {
  // 'idle', 'waiting', 'syncing', or why the last sync didn't happen (SyncError)
  status = $state.raw('idle');
  // what this device knows, as sync.js keeps it
  here = $state.raw(state());
  turningOn = $state(false); // until the first sync is through
  why = $state.raw(null); // what went wrong the last time it was turned on here
  isOn = $derived(Boolean(this.here.secret));
  isFine = $derived(FINE.includes(this.status));
  // in short, for the menu: a string of its own, and how good that is
  label = $derived.by(() => {
    if (!this.isOn) return this.here.unpaired ? 'unpaired' : 'off';
    if (this.status !== 'idle') return this.status;
    return pending(ui.collection, this.here) ? 'pending' : 'ok';
  });
  mood = $derived.by(() => {
    if (['ok', 'off'].includes(this.label)) return this.label;
    return ['pending', 'waiting', 'syncing', 'busy'].includes(this.label) ? 'busy' : 'warn';
  });
}
export const sync = new Sync();

export const problem = (why) => t({ storage: 'saveFailed', unpaired: 'sync.wasUnpaired' }[why] ?? `sync.line.${why}`);

// ---------- when a sync runs ----------

let quietUntil = 0;
let timer, running;
// One at a time, also across tabs.
const alone = (work) => navigator.locks.request('kudos-sync', work);

function setStatus(next) {
  sync.status = next;
  sync.here = state();
}

function syncSoon() {
  if (!sync.isOn || running || Date.now() < quietUntil) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, SOON * 1000);
  setStatus('waiting');
}

async function run() {
  clearTimeout(timer);
  quietUntil = 0;
  setStatus('syncing');
  let failed;
  try {
    await alone(() => state().secret && syncOnce());
  } catch (e) {
    failed = e.why ?? 'error';
    if (!e.why) console.error(e);
    // no use asking again while offline or too big: the way back online and the next change do that
    if (failed !== 'offline' && failed !== 'full') {
      const wait = Math.min(e.retryAfter ?? 60, LONGEST) * 1000;
      quietUntil = Date.now() + wait;
      timer = setTimeout(syncNow, wait);
    }
  }
  setStatus(failed ?? 'idle');
  if (sync.here.unpaired) toast(t('sync.cutOff'), { label: t('sync.details'), run: () => go('devices') });
}

export async function syncNow() {
  await (running ??= run().finally(() => { running = null; }));
  // changed while it ran
  if (sync.label === 'pending') syncSoon();
}

function wake() {
  if (document.visibilityState !== 'visible' || !sync.isOn || sync.status === 'waiting' || Date.now() < quietUntil) return;
  if (pending() || Date.now() - state().at > FRESH * 1000) syncNow();
}

export function startSyncing() {
  onChange(syncSoon);
  onOtherTabState(() => { sync.here = state(); });
  addEventListener('focus', wake);
  addEventListener('online', wake);
  document.addEventListener('visibilitychange', () => {
    // a phone may never come back to a page that was left
    if (document.visibilityState === 'hidden' && sync.status === 'waiting') syncNow();
    else wake();
  });
  setInterval(wake, OFTEN * 1000);
  wake();
}

// ---------- on and off ----------

// Resolves with nothing once the collection is synced with this secret, or with why it couldn't be, leaving all as it was.
export async function turnOn(secret = newSecret(), codeSaved = false) {
  sync.turningOn = true;
  sync.why = null;
  try {
    await running;
    const was = state();
    try { start(secret); } catch { return 'storage'; }
    await syncNow();
    if (state().base) { note({ codeSaved }); return null; }
    const why = state().unpaired ? 'unpaired' : sync.status;
    turnOff(was);
    return why;
  } finally {
    sync.turningOn = false;
  }
}

export function turnOff(to = {}) {
  clearTimeout(timer);
  quietUntil = 0;
  setState(to);
  setStatus('idle');
}

export function note(more) {
  setState({ ...state(), ...more });
  sync.here = state();
}

// Resolves with what is wrong with the code, or nothing once this device is paired.
export async function pair(code) {
  const secret = await readPairing(code);
  if (!secret) return t('sync.badCode');
  if (secret === state().secret) return null;
  try {
    // or a mistyped code would quietly start a collection of its own
    if (!await known(secret)) return t('sync.noSuchCode');
  } catch (e) {
    return problem(e.why ?? 'error');
  }
  const why = await turnOn(secret, true);
  return why && problem(why);
}

// Resolves with nothing, or with why the other devices are still paired.
export async function unpair() {
  await running;
  clearTimeout(timer);
  try {
    await alone(unpairAll);
  } catch (e) {
    return e.why ?? 'error';
  }
  setStatus('idle');
  return null;
}
