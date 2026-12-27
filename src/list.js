// The collection: every kudos in it, newest first, a page at a time, with filters and tags.

import { load, replaceTag, giveTag, backup, restore, TAG_LENGTH } from './collection.js';
import { h, badgeView } from './render.js';
import { t, locale } from './i18n.js';
import { syncButton } from './devices.js';
import { app, button, copy, dialog, download, go, siteFooter, toast } from './ui.js';

const PAGE = 12;
const NO_FILTERS = { year: '', month: '', by: '', to: '', tags: [] };

// Kept while the page is open, so coming back from a card finds the list as it was.
let filters = NO_FILTERS;
let page = 0;
let filtersOpen = false;

const VALUE = { year: (item) => item.on?.slice(0, 4), month: (item) => item.on?.slice(5, 7), by: (item) => item.by, to: (item) => item.to };
const matches = (item) => Object.entries(VALUE).every(([key, value]) => !filters[key] || value(item) === filters[key])
  && filters.tags.every((tag) => item.tags.includes(tag));
const monthName = (month) => new Intl.DateTimeFormat(locale(), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month - 1)));

export const forgetFilters = () => { filters = NO_FILTERS; page = 0; };

export function list() {
  document.title = `${t('myKudos')} · Kudos`;
  document.body.className = '';
  const { items, tags } = load();
  filters = { ...filters, tags: filters.tags.filter((tag) => tags.includes(tag)) };
  const shown = items.filter(matches).sort((a, b) => (b.on ?? '').localeCompare(a.on ?? '') || b.added - a.added);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  page = Math.min(page, pages - 1);

  const narrow = (next) => { filters = { ...filters, ...next }; page = 0; list(); };
  const turn = (by) => { page += by; list(); scrollTo(0, 0); };
  const flip = (tag) => (filters.tags.includes(tag) ? filters.tags.filter((name) => name !== tag) : [...filters.tags, tag]);
  const select = (key, label, name = (value) => value) => {
    const values = [...new Set(items.map(VALUE[key]).filter(Boolean))].sort();
    return h('label', {}, label,
      h('select', { class: 'field', id: `filter-${key}`, onchange: (e) => narrow({ [key]: e.target.value }) },
        h('option', { value: '' }, t('any')),
        values.map((value) => h('option', { value, selected: value === filters[key] }, name(value)))));
  };
  const active = Object.keys(VALUE).filter((key) => filters[key]).length;

  // drawing again would drop the focus of whoever is using the filters by keyboard
  const focused = document.activeElement?.id;
  app.replaceChildren(h('div', { class: 'builder' },
    h('header', { class: 'top' },
      h('h1', {}, t('myKudos')),
      syncButton(),
      button(t('backup'), backupDialog),
      button(`+ ${t('newKudos')}`, () => go('new'), 'primary')),
    h('div', { class: 'chips', role: 'group', 'aria-label': t('tags') },
      tags.map((tag) => h('button', { class: 'chip', type: 'button', id: `tag-${tag}`, 'aria-pressed': String(filters.tags.includes(tag)), onclick: () => narrow({ tags: flip(tag) }) }, tag)),
      h('button', { class: 'chip new', type: 'button', onclick: tagsDialog }, t('editTags'))),
    h('details', { class: 'filters', open: filtersOpen, ontoggle: (e) => { filtersOpen = e.target.open; } },
      h('summary', {}, active ? `${t('filters')} (${active})` : t('filters')),
      h('div', { class: 'filter-grid' },
        select('year', t('year')), select('month', t('month'), monthName), select('by', t('field.by')), select('to', t('field.to')))),
    h('div', { class: 'count' }, t('shown', { shown: shown.length, total: items.length }),
      (active > 0 || filters.tags.length > 0) && h('button', { class: 'link', type: 'button', onclick: () => narrow(NO_FILTERS) }, t('clearFilters'))),
    h('div', {},
      shown.length
        ? h('div', { class: 'cards' }, shown.slice(page * PAGE, (page + 1) * PAGE).map((item) => badgeView(item, { issuer: item.issuer, tag: 'a', href: `#${item.link}`, target: null })))
        : h('p', { class: 'empty' }, t('noMatch')),
      pages > 1 && h('nav', { class: 'pager', 'aria-label': t('pages') },
        h('button', { class: 'btn', type: 'button', disabled: page === 0, onclick: () => turn(-1) }, t('previous')),
        `${page + 1} / ${pages}`,
        h('button', { class: 'btn', type: 'button', disabled: page === pages - 1, onclick: () => turn(1) }, t('next')))),
    siteFooter()));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

// ---------- tags ----------

function tagsDialog() {
  const { tags } = load();
  const swap = (tag, next) => {
    const stored = replaceTag(tag, next);
    if (stored) { list(); tagsDialog(); } else toast(t('saveFailed'));
    return stored;
  };
  const drop = (tag) => {
    const had = load().items.filter((item) => item.tags.includes(tag)).map((item) => item.id);
    if (!swap(tag, null)) return;
    toast(t('tagDeleted', { tag }), { label: t('undo'), run: () => {
      giveTag(tag, had);
      list();
      tagsDialog();
    } });
  };
  dialog(t('editTags'), {},
    h('p', {}, t('editTagsHint')),
    tags.map((tag) => {
      const input = h('input', { type: 'text', value: tag, maxlength: TAG_LENGTH, 'aria-label': `${t('rename')}: ${tag}` });
      const rename = (e) => {
        e.preventDefault();
        const next = input.value.trim();
        if (next && next !== tag) swap(tag, next);
      };
      return h('form', { class: 'row', onsubmit: rename },
        input,
        h('button', { class: 'btn', type: 'submit' }, t('rename')),
        button(t('delete'), () => drop(tag), 'danger'));
    }));
}

// ---------- backup ----------

export function backupDialog() {
  const pick = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const result = await restore(await pick.files[0].text());
    if (!result) { toast(t('badBackup')); return; }
    document.querySelector('dialog.why')?.close();
    go('');
    toast(t('restored', result));
  } });
  const { length } = load().items;
  const save = () => download(new Blob([backup()], { type: 'application/json' }), `kudos-${new Date().toISOString().slice(0, 10)}.json`);
  dialog(t('backup'), {},
    h('p', {}, t('backupHint')),
    h('div', { class: 'row' },
      length > 0 && button(t('backupSave'), save, 'primary'),
      length > 0 && button(t('backupCopy'), () => copy(backup(), t('backupCopied'))),
      button(t('backupRestore'), () => pick.click())),
    pick);
}
