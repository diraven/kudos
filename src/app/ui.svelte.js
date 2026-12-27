// What every part of the site shares: the address, the open dialog, the message at the bottom, and the collection
// as it is now.

import { load, onChange, onOtherTab } from '../collection.js';
import { getLang, setLang, t } from '../i18n.js';
import CopyDialog from './CopyDialog.svelte';

// The emoji page lives at /emoji/, a folder below the site's home.
export const onEmojiPage = /\/emoji\/(index\.html)?$/.test(location.pathname);
export const home = onEmojiPage ? new URL('../', location.href).href : location.origin + location.pathname;

class Ui {
  lang = $state.raw(getLang());
  // { name }: the address's fragment. A new object for every visit, so that each one draws its page afresh.
  route = $state.raw({ name: '' });
  dialog = $state.raw(null); // { view, props }
  toast = $state.raw(null); // { text, action }
  collection = $state.raw(load());
  signer = $state.raw(null); // the owner's key, in the owner's browser (signing.js)
}
export const ui = new Ui();

const reread = () => { ui.collection = load(); };
onChange(reread);
onOtherTab(reread);

// Changing signed kudos takes a new signature.
export const canEdit = (entry) => !entry.issuer || entry.issuer === ui.signer?.owner;

// ---------- moving between pages ----------

const arrive = () => { ui.route = { name: location.hash.slice(1) }; ui.dialog = null; scrollTo(0, 0); };
arrive();
addEventListener('hashchange', arrive);

// Goes to a page of the site by its fragment, drawing it afresh even when it's the one already open.
export function go(fragment) {
  if (location.hash.slice(1) !== fragment) history.pushState(null, '', `#${fragment}`);
  arrive();
}

export function speak(lang) {
  setLang(lang);
  ui.lang = getLang();
}

// ---------- dialogs and messages ----------

// One dialog at a time.
export const openDialog = (view, props = {}) => { ui.dialog = { view, props }; };
export const closeDialog = () => { ui.dialog = null; };

// action: { label, run } for a button in the message, such as undo
export function toast(text, action) {
  const message = { text, action };
  ui.toast = message;
  setTimeout(() => { if (ui.toast === message) ui.toast = null; }, action ? 7000 : 1800);
}

export async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    openDialog(CopyDialog, { text });
  }
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Work that takes a while: another click does nothing until it is through, and `now` can disable its buttons.
export class Busy {
  now = $state(false);
  async run(work) {
    if (this.now) return;
    this.now = true;
    try {
      await work();
    } catch {
      toast(t('failed'));
    }
    this.now = false;
  }
}
