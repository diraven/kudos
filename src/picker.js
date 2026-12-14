// A searchable emoji picker for the builder's icon field. Its data, every emoji with names and search words
// in the page's language (src/emoji/<lang>.js), loads the first time it opens.

import { h } from './render.js';
import { t, getLang } from './i18n.js';

// Unicode's emoji groups, minus skin-tone components, each with the emoji on its tab.
const GROUPS = [[0, '😀'], [1, '👋'], [3, '🐻'], [4, '🍔'], [5, '✈️'], [6, '⚽'], [7, '💡'], [8, '❤️'], [9, '🏁']];
const loaded = new Map();
const load = (lang) => {
  if (!loaded.has(lang)) loaded.set(lang, import(`./emoji/${lang}.js`).then((m) => m.default));
  return loaded.get(lang);
};

export function emojiPicker(onPick) {
  let rows = [];
  let group = 0;
  const search = h('input', { type: 'search', placeholder: t('searchEmoji'), 'aria-label': t('searchEmoji'), autocomplete: 'off', oninput: () => draw() });
  const tabs = GROUPS.map(([id, icon]) =>
    h('button', { type: 'button', role: 'tab', title: t(`emoji.g${id}`), 'aria-label': t(`emoji.g${id}`), onclick: () => { group = id; search.value = ''; draw(); } }, icon));
  const grid = h('div', { class: 'emoji-grid', role: 'listbox', 'aria-label': t('moreEmoji') });
  const panel = h('div', { class: 'emoji-picker', hidden: true, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
    search,
    h('div', { class: 'emoji-tabs', role: 'tablist' }, tabs),
    grid);
  const toggle = h('button', { type: 'button', class: 'emoji-more', 'aria-expanded': 'false', onclick: () => (panel.hidden ? openPanel() : close()) }, t('moreEmoji'));

  function draw() {
    // Every typed word has to start a word of the emoji's name or keywords: "cat" finds 🐈, not 🧑‍🔬 "scientist".
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const query = words.length > 0;
    const shown = query ? rows.filter((r) => words.every((w) => r.text.includes(` ${w}`))) : rows.filter((r) => r[0] === group);
    GROUPS.forEach(([id], i) => tabs[i].setAttribute('aria-selected', String(!query && id === group)));
    grid.replaceChildren(...(shown.length
      ? shown.map(([, emoji, name]) => h('button', { type: 'button', role: 'option', title: name, 'aria-label': name, onclick: () => { onPick(emoji); close(); } }, emoji))
      : [h('p', { class: 'emoji-none' }, t('noEmoji'))]));
    grid.scrollTop = 0;
  }

  async function openPanel() {
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    search.focus();
    if (!rows.length) {
      grid.replaceChildren(h('p', { class: 'emoji-none' }, '…'));
      rows = (await load(getLang())).map((r) => Object.assign([...r], { text: ` ${r[3].replace(/[|:,()\-–]/g, ' ')}` }));
      draw();
    }
  }

  function close() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  }

  return { toggle, panel };
}
