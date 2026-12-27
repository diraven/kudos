// What every page of the site shares: messages, dialogs, moving between pages, and the footer.

import config from './config.js';
import { h } from './render.js';
import { t, getLang, setLang, LANGS, why, strings } from './i18n.js';

export const app = document.getElementById('app');
// The emoji page lives at /emoji/, a folder below the site's home.
export const onEmojiPage = /\/emoji\/(index\.html)?$/.test(location.pathname);
export const home = onEmojiPage ? new URL('../', location.href).href : location.origin + location.pathname;

// Goes to a page of the site by its fragment, drawing it afresh even when it's the one already open.
export function go(fragment) {
  if (location.hash.slice(1) === fragment) dispatchEvent(new Event('hashchange'));
  else location.hash = fragment;
}

export const button = (label, onclick, kind = '') => h('button', { class: `btn ${kind}`.trim(), type: 'button', onclick }, label);

// action: { label, run } for a button in the message, such as undo
export function toast(text, action) {
  document.querySelector('.toast')?.remove();
  const node = h('div', { class: 'toast', role: 'status' }, text,
    action && h('button', { type: 'button', onclick: () => { node.remove(); action.run(); } }, action.label));
  // an open dialog covers the page, message and all
  (document.querySelector('dialog[open]') ?? document.body).append(node);
  setTimeout(() => node.remove(), action ? 7000 : 1800);
}

export async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    const field = h('textarea', { class: 'field', rows: 5, readOnly: true, 'aria-label': t('copyFailed'), onfocus: () => field.select() }, text);
    dialog(t('copyFailed'), {}, field);
  }
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// One dialog at a time; a click outside closes it.
export function dialog(title, { lang } = {}, ...body) {
  // closed too, for whoever waits for that (app.js)
  const old = document.querySelector('dialog.why');
  old?.close();
  old?.remove();
  const node = h('dialog', { class: 'why', lang, 'aria-labelledby': 'why-title', onclose: () => node.remove(), onclick: (e) => { if (e.target === node) node.close(); } },
    h('div', { class: 'why-inner' },
      h('button', { class: 'why-close', type: 'button', 'aria-label': t('close'), onclick: () => node.close() }, '×'),
      h('h2', { id: 'why-title' }, title),
      body.flat()));
  document.body.append(node);
  node.showModal();
}

// ---------- footer ----------

// "Why?" opens the story behind kudos in a dialog.
const donateUrl = () => config.donate?.[getLang()] ?? config.donate?.en;

function showWhy() {
  const paragraph = (text) => h('p', {}, text.split(/\*\*(.+?)\*\*/).map((part, i) => (i % 2 ? h('b', {}, part) : part)));
  const text = why();
  dialog(strings(text.lang).whyTitle, { lang: text.lang },
    text.paragraphs.map(paragraph),
    h('div', { class: 'why-foot', lang: getLang() },
      h('p', {}, t('whyThanks')),
      h('p', { class: 'why-links' },
        h('a', { href: config.source, target: '_blank', rel: 'noopener' }, t('source')),
        donateUrl() && ' · ',
        donateUrl() && h('a', { href: donateUrl(), target: '_blank', rel: 'noopener' }, t('donate')))));
}

// A small language picker; app.js draws the page again in the new language.
function languagePicker() {
  return h('select', {
    class: 'lang',
    'aria-label': t('language'),
    onchange: (e) => { setLang(e.target.value); dispatchEvent(new Event('languagechange')); },
  }, Object.entries(LANGS).map(([code, name]) => h('option', { value: code, selected: code === getLang() }, name)));
}

// Every page ends with the same footer, at the bottom of the screen when the page is shorter: the site's
// pages, the story behind it, where its source and the donation go, and the language.
export const siteFooter = () => h('footer', { class: 'site-foot' },
  h('nav', { class: 'site-links', 'aria-label': 'Kudos' },
    h('a', { href: onEmojiPage ? home : '#', 'aria-current': !onEmojiPage && !location.hash.slice(1) ? 'page' : undefined }, 'Kudos'),
    h('a', { href: `${home}emoji/`, 'aria-current': onEmojiPage ? 'page' : undefined }, t('emojiHeading')),
    h('button', { class: 'why-link', type: 'button', onclick: showWhy }, t('whyLink')),
    h('a', { href: config.source, target: '_blank', rel: 'noopener' }, t('source')),
    donateUrl() && h('a', { href: donateUrl(), target: '_blank', rel: 'noopener' }, t('donate')),
    languagePicker()),
  h('p', {}, t('footer')));
