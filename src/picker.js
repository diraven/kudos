// A searchable emoji picker: the builder's icon field opens it on a button, the emoji page shows it inline.
// Its data, every emoji with names and search words in the page's language (src/emoji/<lang>.js), loads the
// first time it opens.

import { h } from './render.js';
import { t, getLang } from './i18n.js';

// Unicode's emoji groups, minus skin-tone components, each with the emoji on its tab.
const GROUPS = [[0, '😀'], [1, '👋'], [3, '🐻'], [4, '🍔'], [5, '✈️'], [6, '⚽'], [7, '💡'], [8, '❤️'], [9, '🏁']];
// The grid draws this many at a time and adds more as it scrolls: a one-letter search matches thousands.
const PAGE = 120;
const loaded = new Map();
const load = (lang) => {
  if (!loaded.has(lang)) loaded.set(lang, import(`./emoji/${lang}.js`).then((m) => m.default));
  return loaded.get(lang);
};

// inline: shown from the start and left open after a pick, with no button to toggle it.
// toggle: a button of the page's own to open and close it with; top: a node above the search box.
export function emojiPicker(onPick, { inline = false, toggle: own, top } = {}) {
  let rows = [];
  let group = 0;
  let typing;
  let shown = [];
  let drawn = 0;
  const search = h('input', { type: 'search', placeholder: t('searchEmoji'), 'aria-label': t('searchEmoji'), autocomplete: 'off', oninput: () => { clearTimeout(typing); typing = setTimeout(draw, 80); } });
  const tabs = GROUPS.map(([id, icon]) =>
    h('button', { type: 'button', role: 'tab', title: t(`emoji.g${id}`), 'aria-label': t(`emoji.g${id}`), onclick: () => { group = id; search.value = ''; draw(); } }, icon));
  const grid = h('div', { class: 'emoji-grid', role: 'listbox', 'aria-label': t('moreEmoji') });
  const panel = h('div', { class: inline ? 'emoji-picker inline' : 'emoji-picker', hidden: !inline, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
    top,
    search,
    h('div', { class: 'emoji-tabs', role: 'tablist' }, tabs),
    grid);
  const toggle = own ?? h('button', { type: 'button', class: 'emoji-more' }, t('moreEmoji'));
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => (panel.hidden ? openPanel() : close()));

  // A sentinel after the last emoji; once it scrolls into view, the next page goes in before it.
  const more = h('div', { class: 'emoji-more-rows', 'aria-hidden': 'true' });
  const watcher = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) drawMore(); }, { root: grid, rootMargin: '200px' });
  watcher.observe(more);

  function drawMore() {
    const next = shown.slice(drawn, drawn + PAGE);
    drawn += next.length;
    more.before(...next.map(([, emoji, name]) => h('button', { type: 'button', role: 'option', title: name, 'aria-label': name, onclick: () => { onPick(emoji); if (!inline) close(); } }, emoji)));
    more.hidden = drawn >= shown.length;
    // Observing afresh reports the sentinel again even if it never left view, so short pages keep filling.
    watcher.unobserve(more);
    if (!more.hidden) watcher.observe(more);
  }

  function draw() {
    clearTimeout(typing);
    // Every typed word has to start a word of the emoji's name or keywords: "cat" finds 🐈, not 🧑‍🔬 "scientist".
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const query = words.length > 0;
    shown = query ? rows.filter((r) => words.every((w) => r.text.includes(` ${w}`))) : rows.filter((r) => r[0] === group);
    GROUPS.forEach(([id], i) => tabs[i].setAttribute('aria-selected', String(!query && id === group)));
    drawn = 0;
    grid.replaceChildren(shown.length ? more : h('p', { class: 'emoji-none' }, t('noEmoji')));
    grid.scrollTop = 0;
    if (shown.length) drawMore();
  }

  async function openPanel() {
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    search.focus();
    await fill();
  }

  async function fill() {
    if (!rows.length) {
      grid.replaceChildren(h('p', { class: 'emoji-none' }, '…'));
      rows = (await load(getLang())).map((r) => Object.assign([...r], { text: ` ${r[3].replace(/[|:,()\-–]/g, ' ')}` }));
      draw();
    }
  }

  function close() {
    if (inline) return;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  }

  if (inline) fill();
  return { toggle, panel, search };
}
