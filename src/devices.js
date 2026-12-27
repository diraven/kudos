// Sync as the visitor sees it: its menu item and dialogs, and when a sync runs. What a sync does is in sync.js.

import { load, onChange } from './collection.js';
import { h } from './render.js';
import { t, locale } from './i18n.js';
import { MAX_BYTES, newSecret, readPairing, toWords } from './secret.js';
import { fingerprint, known, onOtherTabState, pending, setState, start, state, syncOnce, unpairAll } from './sync.js';
import { button, copy, dialog, go, home, toast } from './ui.js';

// ---------- when a sync runs ----------

const SOON = 3; // seconds: changes made close together go up as one
const OFTEN = 5 * 60; // seconds, while the page is in view
const FRESH = 30; // seconds in which coming back to the page doesn't ask again
const LONGEST = 60 * 60; // seconds between tries, however long the server asks to wait

let status = 'idle'; // or 'waiting', 'syncing', or why the last sync didn't happen (SyncError)
let quietUntil = 0;
let timer, running;
let refresh;

const isOn = () => Boolean(state().secret);
// One at a time, also across tabs.
const alone = (work) => navigator.locks.request('kudos-sync', work);

function setStatus(next) {
  status = next;
  document.querySelector('.sync-item')?.replaceWith(syncItem());
  document.querySelector('.menu-button')?.setAttribute('data-warns', String(warns()));
  document.getElementById('sync-line')?.replaceWith(syncLine());
}

function syncSoon() {
  if (!isOn() || running || Date.now() < quietUntil) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, SOON * 1000);
  setStatus('waiting');
}

async function sync() {
  clearTimeout(timer);
  const before = fingerprint(load());
  quietUntil = 0;
  setStatus('syncing');
  let failed;
  try {
    await alone(() => isOn() && syncOnce());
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
  if (fingerprint(load()) !== before) refresh();
  if (state().unpaired) toast(t('sync.cutOff'), { label: t('sync.details'), run: () => syncDialog() });
}

async function syncNow() {
  await (running ??= sync().finally(() => { running = null; }));
  // changed while it ran
  if (status === 'idle' && isOn() && pending()) syncSoon();
}

function wake() {
  if (document.visibilityState !== 'visible' || !isOn() || status === 'waiting' || Date.now() < quietUntil) return;
  if (pending() || Date.now() - state().at > FRESH * 1000) syncNow();
}

// redraw: shows what came in from another device
export function startSyncing(redraw) {
  refresh = redraw;
  onChange(syncSoon);
  onOtherTabState(() => setStatus(status));
  addEventListener('focus', wake);
  addEventListener('online', wake);
  document.addEventListener('visibilitychange', () => {
    // a phone may never come back to a page that was left
    if (document.visibilityState === 'hidden' && status === 'waiting') syncNow();
    else wake();
  });
  setInterval(wake, OFTEN * 1000);
  wake();
}

// Resolves with nothing once the collection is synced with this secret, or with why it couldn't be, leaving all as it was.
async function turnOn(secret, codeSaved) {
  await running;
  const was = state();
  try { start(secret); } catch { return 'storage'; }
  await syncNow();
  if (state().base) { setState({ ...state(), codeSaved }); return null; }
  const why = state().unpaired ? 'unpaired' : status;
  turnOff(was);
  return why;
}

function turnOff(to = {}) {
  clearTimeout(timer);
  quietUntil = 0;
  setState(to);
  setStatus('idle');
}

// ---------- what it says ----------

const problem = (why) => t({ storage: 'saveFailed', unpaired: 'sync.wasUnpaired' }[why] ?? `sync.line.${why}`);
const FINE = ['idle', 'waiting', 'syncing'];

function mood() {
  if (!isOn()) return state().unpaired ? ['unpaired', 'warn'] : ['off', 'off'];
  if (status === 'idle') return pending() ? ['pending', 'busy'] : ['ok', 'ok'];
  return [status, FINE.includes(status) || status === 'busy' ? 'busy' : 'warn'];
}
export const warns = () => mood()[1] === 'warn';

// Its place in the menu (header.js).
export function syncItem() {
  const [label, how] = mood();
  return h('button', { class: 'sync-item', type: 'button', 'data-mood': how, onclick: () => syncDialog() }, t('sync.menu'), h('small', {}, t(`sync.${label}`)));
}

function syncLine() {
  const time = new Date(state().at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  let text = problem(status);
  if (status === 'idle') text = pending() ? problem('pending') : t('sync.line.ok', { time });
  else if (FINE.includes(status)) text = problem('syncing');
  return h('p', { id: 'sync-line', role: 'status', class: FINE.includes(status) ? null : 'notice' }, text);
}

// ---------- dialogs ----------

const row = (...buttons) => h('div', { class: 'row' }, buttons);
const alert = (text) => h('p', { class: 'notice', role: 'alert' }, text);
// A button whose work takes a while: it and its neighbours can't be pressed until that ends.
const busyButton = (label, run, kind) => button(label, async (e) => {
  const buttons = [...e.target.parentNode.children];
  buttons.forEach((node) => { node.disabled = true; });
  try {
    await run();
  } catch {
    toast(t('failed'));
  }
  buttons.forEach((node) => { node.disabled = false; });
}, kind);

const syncDialog = (why) => (isOn() ? onDialog() : offDialog(why));

function offDialog(why) {
  dialog(t('sync.title'), {},
    why && alert(problem(why)),
    state().unpaired && alert(t('sync.wasUnpaired')),
    h('p', {}, t('sync.intro')),
    row(busyButton(t('sync.turnOn'), async () => syncDialog(await turnOn(newSecret())), 'primary'), button(t('sync.haveCode'), () => pairDialog())),
    h('p', {}, t('sync.without')));
}

function onDialog() {
  const { secret, bytes = 0, codeSaved } = state();
  const link = `${home}#pair.${secret}`;
  const code = h('div', {});
  // offline it may not load, and the rest still helps
  qr(link).then((svg) => code.append(svg), () => {});
  const share = bytes / MAX_BYTES;
  const words = h('div', {});
  const save = h('div', { class: 'notice' },
    h('p', {}, h('b', {}, t('sync.saveCode')), ' ', t('sync.saveCodeWhy')),
    h('button', { class: 'link', type: 'button', onclick: () => { setState({ ...state(), codeSaved: true }); save.remove(); } }, t('sync.codeSaved')));
  const showWords = async () => {
    const all = await toWords(secret);
    words.replaceChildren(h('p', {}, t('sync.wordsHint')), h('ol', { class: 'words' }, all.map((word) => h('li', {}, word))));
  };
  dialog(t('sync.isOn'), {},
    syncLine(),
    // only once it matters
    share >= 0.8 && status !== 'full' && h('p', {}, t('sync.space', { percent: Math.floor(share * 100) })),
    !codeSaved && save,
    h('h3', {}, t('sync.pairOther')),
    h('p', {}, t('sync.pairOtherHint')),
    code,
    row(button(t('sync.copyPair'), () => copy(link, t('sync.pairCopied')), 'primary'), busyButton(t('sync.words'), showWords)),
    words,
    h('h3', {}, t('sync.thisDevice')),
    row(button(t('sync.now'), syncNow), button(t('sync.turnOff'), () => { turnOff(); syncDialog(); toast(t('sync.turnedOff')); })),
    h('h3', {}, t('sync.lost')),
    h('p', {}, t('sync.lostHint')),
    row(button(t('sync.unpair'), () => unpairDialog(), 'danger')));
}

function unpairDialog(why) {
  const unpair = async () => {
    await running;
    clearTimeout(timer);
    try {
      await alone(unpairAll);
    } catch (e) {
      unpairDialog(e.why ?? 'error');
      return;
    }
    setStatus('idle');
    syncDialog();
    if (isOn()) toast(t('sync.othersOff'));
  };
  dialog(t('sync.unpairAsk'), {},
    why && alert(`${t('sync.notUnpaired')} ${problem(why)}`),
    h('p', {}, t('sync.unpairHint')),
    row(busyButton(t('sync.unpair'), unpair, 'danger'), button(t('cancel'), () => syncDialog())));
}

// code: what to start with, from a pairing link that was opened
export function pairDialog(code = '') {
  const field = h('textarea', { class: 'field', rows: 3, placeholder: t('sync.pairField'), 'aria-label': t('sync.pairField'), autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' }, code);
  const wrong = h('p', { class: 'problem', role: 'alert' });
  // Resolves with what is wrong with the code, or nothing once the device is paired.
  const pair = async () => {
    const secret = await readPairing(field.value);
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
  };
  dialog(t('sync.pairTitle'), {},
    h('p', {}, t('sync.pairHint')),
    field,
    wrong,
    isOn() && alert(t('sync.pairLeaves')),
    load().items.length > 0 && h('p', {}, t('sync.pairMerge')),
    row(busyButton(t('sync.pair'), async () => {
      wrong.textContent = await pair() ?? '';
      if (wrong.textContent) return;
      wrong.closest('dialog')?.close();
      go('');
      toast(t('sync.paired', { count: load().items.length }));
    }, 'primary'), button(t('cancel'), () => wrong.closest('dialog').close())));
}

async function qr(text) {
  const { default: qrcode } = await import('./qrcode.js');
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let dots = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) dots += `M${x + 4} ${y + 4}h1v1h-1z`;
  const make = (tag, attrs, ...children) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  };
  return make('svg', { viewBox: `0 0 ${size + 8} ${size + 8}`, class: 'qr', role: 'img', 'aria-label': t('sync.qr'), 'shape-rendering': 'crispEdges' }, make('path', { d: dots }));
}
