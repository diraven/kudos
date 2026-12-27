// Decides which page of the site the address asks for, and draws it.
//   /#1.<data>    one kudos (viewer.js); with ?embed, just its card
//   /#new         the editor (editor.js), /#copy with a copy in it; /#edit-<id> changes one in the collection
//   /             the collection (list.js), or the editor while there is nothing in it
//   /#pair.<secret>  starts syncing with another device (devices.js)
//   /emoji/       every emoji, to copy

import { byId, load, onOtherTab } from './collection.js';
import { editor } from './editor.js';
import { siteHeader } from './header.js';
import { list, forgetFilters } from './list.js';
import { viewer } from './viewer.js';
import { pairDialog, startSyncing } from './devices.js';
import { emojiPicker } from './picker.js';
import { card } from './sdk.js';
import { h } from './render.js';
import { t, errorText, getLang } from './i18n.js';
import { app, copy, home, onEmojiPage, siteFooter } from './ui.js';

async function embed(link) {
  document.body.className = 'embed';
  try {
    app.replaceChildren(await card(link, { home }));
  } catch (e) {
    app.replaceChildren(h('p', { class: 'problem' }, errorText(e)));
  }
}

// Every emoji, searchable in the page's language; a click copies one. For places with no emoji
// picker of their own, like a Discord form on a computer.
function emojiPage() {
  document.body.className = '';
  document.title = t('emojiTitle');
  const picker = emojiPicker((emoji) => copy(emoji, t('emojiCopied', { emoji })), { inline: true });
  app.replaceChildren(
    h('div', { class: 'builder emoji-page' },
      siteHeader(),
      h('h1', { class: 'page-title' }, t('emojiHeading')),
      h('p', { class: 'edit-hint' }, t('emojiIntro')),
      picker.panel,
      siteFooter()),
  );
  // a phone would pop its keyboard over the grid
  if (matchMedia('(pointer: fine)').matches) picker.search.focus();
}

// again: the same page drawn anew, in another language or with fresh data
function route({ again = false } = {}) {
  document.documentElement.lang = getLang();
  if (onEmojiPage) return emojiPage();
  const name = location.hash.slice(1);
  if (new URLSearchParams(location.search).has('embed') && name) return embed(name);
  if (name.startsWith('pair.')) {
    // the secret stays out of the address bar and the history
    history.replaceState(null, '', location.pathname + location.search);
    route();
    return pairDialog(`#${name}`);
  }
  if (!again) scrollTo(0, 0);
  if (name === 'new' || name === 'copy') return editor({ draft: name });
  if (name.startsWith('edit-')) {
    const entry = byId(name.slice(5));
    // signed kudos can't be changed here: the signature would no longer fit
    if (entry && !entry.issuer) return editor({ entry });
  } else if (name) {
    return viewer(name, { again });
  }
  if (load().items.length) return list();
  forgetFilters();
  return editor();
}

addEventListener('hashchange', () => { document.querySelector('dialog.why')?.close(); route(); });
addEventListener('languagechange', () => route({ again: true }));
// Draws what another tab or device changed, but never under someone who is typing or choosing something, or looking
// at a link as it came. An open dialog or menu is waited for.
function refresh() {
  const open = document.querySelector('dialog.why, .menu-list:not([hidden])');
  if (open) open.addEventListener('close', refresh, { once: true });
  else if (!document.querySelector('.editor, .emoji-page, .as-sent')) route({ again: true });
}
onOtherTab(refresh);
route();
if (!onEmojiPage && !document.body.classList.contains('embed')) startSyncing(refresh);
