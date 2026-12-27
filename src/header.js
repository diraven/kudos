// The top of every page: the way back, "Kudos!", and one menu with everything there is to do.

import { change, load, NAME_LENGTH } from './collection.js';
import { syncItem, warns } from './devices.js';
import { h } from './render.js';
import { t, getLang, setLang, LANGS } from './i18n.js';
import { backupDialog } from './list.js';
import { button, dialog, go, home, onEmojiPage, toast } from './ui.js';

// back: { href, label, onclick }. actions: what this page can do, as [label, run, kind]; they come first in the menu.
export const siteHeader = ({ back, actions = [] } = {}) => h('header', { class: 'site-head' },
  h('div', {}, back && h('a', { class: 'back', href: back.href, onclick: back.onclick, 'aria-label': back.label }, '←', h('span', {}, back.label))),
  h('a', { class: 'logo', href: onEmojiPage ? home : '#' }, 'Kudos!'),
  menu(actions));

function menu(actions) {
  const item = ([label, run, kind]) => h('button', { type: 'button', class: kind, onclick: run }, label);
  const link = (href, label) => h('a', { href }, label);
  const list = h('div', { class: 'menu-list', hidden: true },
    actions.length > 0 && h('div', {}, actions.map(item)),
    h('nav', { 'aria-label': t('pages') },
      !onEmojiPage && load().items.length > 0 && link('#', t('myKudos')),
      link(onEmojiPage ? `${home}#new` : '#new', t('newKudos')),
      link(`${home}emoji/`, t('emojiHeading'))),
    // the emoji page has nothing to do with the collection
    !onEmojiPage && h('div', {}, item([t('names'), namesDialog]), syncItem(), item([t('backup'), backupDialog])),
    h('div', {}, languagePicker()));
  const more = h('button', { class: 'menu-button', type: 'button', 'aria-label': t('menu'), 'aria-expanded': 'false', 'data-warns': String(!onEmojiPage && warns()), onclick: () => toggle(list.hidden) },
    h('i', {}), h('i', {}), h('i', {}));
  const toggle = (shown) => {
    list.hidden = !shown;
    more.setAttribute('aria-expanded', String(shown));
    if (shown) addEventListener('pointerdown', outside);
    else { removeEventListener('pointerdown', outside); list.dispatchEvent(new Event('close')); }
  };
  // closed before the item does its job, so that a dialog gives the focus back to the menu's button
  list.addEventListener('click', (e) => { if (e.target.closest('a, button')) { more.focus(); toggle(false); } }, true);
  const node = h('div', {
    class: 'menu',
    onkeydown: (e) => { if (e.key === 'Escape' && !list.hidden) { toggle(false); more.focus(); } },
    // Safari doesn't focus a button that is pressed, so focus going nowhere may be a press inside
    onfocusout: (e) => { if (e.relatedTarget && !node.contains(e.relatedTarget)) toggle(false); },
  }, more, list);
  const outside = (e) => { if (!node.contains(e.target)) toggle(false); };
  return node;
}

// app.js draws the page again in the new language.
const languagePicker = () => h('select', {
  class: 'lang',
  'aria-label': t('language'),
  onchange: (e) => { setLang(e.target.value); dispatchEvent(new Event('languagechange')); },
}, Object.entries(LANGS).map(([code, name]) => h('option', { value: code, selected: code === getLang() }, name)));

// The names the visitor goes by, which tell kudos they sent from ones they were sent.
function namesDialog() {
  const field = h('input', { type: 'text', id: 'names', value: load().names.join(', '), maxlength: NAME_LENGTH * 10, placeholder: t('namesExample'), 'aria-label': t('names') });
  const save = (e) => {
    e.preventDefault();
    const names = [...new Set(field.value.split(',').map((name) => name.trim().slice(0, NAME_LENGTH)).filter(Boolean))];
    if (!change((data) => { data.names = names; })) { toast(t('saveFailed')); return; }
    field.closest('dialog').close();
    // drawn again with the names in place
    go(location.hash.slice(1));
    toast(t('saved'));
  };
  dialog(t('names'), {},
    h('p', {}, t('namesHint')),
    h('form', { class: 'row', onsubmit: save }, field, h('button', { class: 'btn primary', type: 'submit' }, t('save')), button(t('cancel'), () => field.closest('dialog').close())));
}
