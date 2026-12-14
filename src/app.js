import config from './config.js';
import { encode, open, TIERS, SIGNED_ONLY } from './codec.js';
import { h, badgeView, drawCard, celebrate, starSky, SKY_TIERS } from './render.js';
import { t, errorText, getLang, setLang, LANGS, why, strings } from './i18n.js';
import { emojiPicker } from './picker.js';
import { card } from './sdk.js';

const app = document.getElementById('app');
// The emoji page lives at /emoji/, a folder below the site's home.
const onEmojiPage = /\/emoji\/(index\.html)?$/.test(location.pathname);
const home = onEmojiPage ? new URL('../', location.href).href : location.origin + location.pathname;
const owner = config.keys[0]?.owner;
const ownerUrl = (name) => config.keys.find((key) => key.owner === name)?.url;

function toast(text) {
  document.querySelector('.toast')?.remove();
  const node = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(node);
  setTimeout(() => node.remove(), 1800);
}

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast(t('copyFailed'));
  }
}

async function downloadPng(badge, issuer) {
  const canvas = await drawCard(badge, { issuer, host: location.host });
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const slug = badge.t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'badge';
    h('a', { href: url, download: `kudos-${slug}.png` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

const embedCode = (fragment, title) =>
  `<iframe src="${home}?embed#${fragment}" width="440" height="176" style="border:0;max-width:100%" title="Achievement: ${title.replace(/[<>&"]/g, '')}" loading="lazy"></iframe>`;

// A small language picker; switching re-renders the current view in place.
function languagePicker() {
  return h('select', {
    class: 'lang',
    'aria-label': t('language'),
    onchange: (e) => { setLang(e.target.value); route({ again: true }); },
  }, Object.entries(LANGS).map(([code, name]) => h('option', { value: code, selected: code === getLang() }, name)));
}

// "Why?" opens the story behind kudos in a dialog.
const donateUrl = () => config.donate?.[getLang()] ?? config.donate?.en;

function showWhy() {
  const paragraph = (text) => h('p', {}, text.split(/\*\*(.+?)\*\*/).map((part, i) => (i % 2 ? h('b', {}, part) : part)));
  const text = why();
  const dialog = h('dialog', { class: 'why', lang: text.lang, 'aria-labelledby': 'why-title', onclose: () => dialog.remove(), onclick: (e) => { if (e.target === dialog) dialog.close(); } },
    h('div', { class: 'why-inner' },
      h('button', { class: 'why-close', type: 'button', 'aria-label': t('close'), onclick: () => dialog.close() }, '×'),
      h('h2', { id: 'why-title' }, strings(text.lang).whyTitle),
      text.paragraphs.map(paragraph),
      h('div', { class: 'why-foot', lang: getLang() },
        h('p', {}, t('whyThanks')),
        h('p', { class: 'why-links' },
          h('a', { href: config.source, target: '_blank', rel: 'noopener' }, t('source')),
          donateUrl() && ' · ',
          donateUrl() && h('a', { href: donateUrl(), target: '_blank', rel: 'noopener' }, t('donate'))))));
  document.body.append(dialog);
  dialog.showModal();
}

const corner = () => h('div', { class: 'corner' }, h('button', { class: 'why-link', type: 'button', onclick: showWhy }, t('whyLink')), languagePicker());

// ---------- viewer ----------

// Legendary and unique badges open under a night sky, each tinted in its own colours.

async function viewer(fragment, { again = false } = {}) {
  document.body.className = '';
  try {
    const { badge, issuer } = await open(fragment, config.keys);
    document.title = t('docTitle', { title: badge.t });
    app.replaceChildren(
      h('section', { class: SKY_TIERS.includes(badge.r) ? `viewer sky sky-${badge.r}` : 'viewer' },
        SKY_TIERS.includes(badge.r) && starSky(),
        h('div', { class: 'viewer-inner' },
          h('p', { class: 'kicker' }, t('kicker')),
          h('div', { class: again ? '' : 'reveal' }, badgeView(badge, { issuer, issuerUrl: ownerUrl(issuer), size: 'big' })),
          h('div', { class: 'actions' },
            h('button', { class: 'btn', type: 'button', onclick: () => downloadPng(badge, issuer) }, t('download')),
            h('button', { class: 'btn', type: 'button', onclick: () => copy(location.href, t('linkCopied')) }, t('copyLink')),
            h('a', { class: 'btn primary', href: home }, t('makeOne'))),
          h('div', { class: 'viewer-lang' }, corner()))),
    );
    if (!again) celebrate(badge.r ?? 'common', app.querySelector('.badge.big .hex'));
  } catch (e) {
    document.title = 'Kudos';
    app.replaceChildren(
      h('section', { class: 'viewer' },
        h('div', { class: 'viewer-inner' },
          h('div', { class: 'error' },
            h('h1', {}, t('cantOpen')),
            h('p', {}, e?.code ? errorText(e) : t('readFailed'))),
          h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: home }, t('makeOne'))),
          h('div', { class: 'viewer-lang' }, corner()))),
    );
  }
}

// ---------- embed ----------

async function embed(fragment) {
  document.body.className = 'embed';
  try {
    app.replaceChildren(await card(fragment, { home }));
  } catch (e) {
    app.replaceChildren(h('p', { class: 'problem' }, errorText(e)));
  }
}

// ---------- builder ----------

// A translated sentence with one name in it, the name as a link when there is one.
function withLink(sentence, name, url) {
  const [before, after = ''] = sentence.split('\u0000');
  return [before, url ? h('a', { href: url, target: '_blank', rel: 'noopener' }, name) : name, after];
}

const ICONS = ['🏆', '⭐', '🎉', '💪', '🧠', '❤️', '🔥', '🚀', '🎯', '🌱', '☕', '🍪', '🎓', '🛡️', '🗝️', '🌈'];

// The form survives a language switch; the example title and description follow the language until edited.
// The date starts as today, in the viewer's own time zone.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const state = { t: t('defaultTitle'), d: t('defaultDesc'), i: '🏆', r: 'uncommon', to: '', by: '', on: today() };
let defaults = { t: state.t, d: state.d };

function builder() {
  for (const key of ['t', 'd']) {
    if (state[key] === defaults[key]) state[key] = t(key === 't' ? 'defaultTitle' : 'defaultDesc');
  }
  defaults = { t: t('defaultTitle'), d: t('defaultDesc') };
  document.body.className = '';
  document.title = t('builderTitle');
  let current = { fragment: '', badge: null };

  const preview = h('div', { class: 'preview-badge' });
  const linkInput = h('input', { type: 'text', readOnly: true, 'aria-label': t('linkAria'), onfocus: (e) => e.target.select() });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const buttons = [
    h('button', { class: 'btn primary', type: 'button', onclick: () => copy(linkInput.value, t('linkCopied')) }, t('copyLink')),
    h('button', { class: 'btn', type: 'button', onclick: () => copy(embedCode(current.fragment, current.badge.t), t('embedCopied')) }, t('copyEmbed')),
    h('button', { class: 'btn', type: 'button', onclick: () => downloadPng(current.badge, null) }, t('download')),
    h('a', { class: 'btn', target: '_blank', rel: 'noopener', onclick: (e) => { if (!current.fragment) e.preventDefault(); } }, t('open')),
  ];

  let pending = 0;
  async function update() {
    const ticket = ++pending;
    try {
      const fragment = await encode(state);
      if (ticket !== pending) return;
      const { badge } = await open(fragment, []);
      preview.replaceChildren(badgeView(badge));
      // every badge names who it's for and when, so the link waits for both
      const missing = !state.to.trim() ? 'needTo' : !state.on.trim() ? 'needOn' : '';
      const ready = !missing;
      current = ready ? { fragment, badge } : { fragment: '', badge: null };
      linkInput.value = ready ? `${home}#${fragment}` : '';
      buttons[3].href = ready ? linkInput.value : '';
      problem.textContent = missing && t(missing);
      buttons.forEach((b) => (b.disabled = !ready));
    } catch (e) {
      if (ticket !== pending) return;
      problem.textContent = errorText(e);
      buttons.forEach((b) => (b.disabled = true));
    }
  }

  const bind = (key) => (e) => { state[key] = e.target.value; update(); };

  const text = (key, hint, attrs = {}) =>
    h('label', { class: 'field' },
      h('span', {}, t(`field.${key}`)),
      attrs.multiline
        ? h('textarea', { maxlength: attrs.maxlength, oninput: bind(key), rows: 3 }, state[key])
        : h('input', { type: 'text', value: state[key], maxlength: attrs.maxlength, placeholder: attrs.placeholder, required: attrs.required, oninput: bind(key), inputmode: attrs.inputmode }),
      hint && h('small', {}, hint));

  const iconInput = h('input', { type: 'text', value: state.i, maxlength: 16, oninput: bind('i'), 'aria-label': t('field.i') });
  const pickIcon = (icon) => { iconInput.value = icon; state.i = icon; update(); };
  const picker = emojiPicker(pickIcon);
  const iconField = h('div', { class: 'field' },
    h('span', {}, t('field.i')),
    iconInput,
    h('div', { class: 'icons', role: 'group', 'aria-label': t('pickIcon') },
      ICONS.map((icon) => h('button', { type: 'button', 'aria-label': icon, onclick: () => pickIcon(icon) }, icon)),
      picker.toggle),
    picker.panel,
    h('small', {}, t('iconHint')));

  const who = owner || t('siteOwner');
  const tierField = h('fieldset', { class: 'field' },
    h('legend', {}, t('field.r')),
    h('div', { class: 'tiers' },
      TIERS.map((tier) => {
        const locked = SIGNED_ONLY.has(tier);
        return h('label', { class: `tier-${tier}`, title: locked ? t('locked', { owner: who }) : undefined },
          h('input', { type: 'radio', name: 'tier', value: tier, checked: state.r === tier, disabled: locked, onchange: bind('r') }),
          t(`tier.${tier}`));
      })),
    h('small', {}, ...withLink(t('uniqueNote', { owner: '\u0000' }), who, ownerUrl(owner))));

  const footer = h('footer', {},
    h('p', {}, t('footer')),
    h('p', {},
      donateUrl() && h('a', { href: donateUrl(), target: '_blank', rel: 'noopener' }, t('donate')),
      donateUrl() && ' · ',
      h('a', { href: config.source, target: '_blank', rel: 'noopener' }, t('source'))));

  app.replaceChildren(
    h('div', { class: 'builder' },
      h('header', {},
        h('div', { class: 'header-row' }, h('h1', {}, 'Kudos'), corner()),
        h('p', {}, t('tagline'))),
      h('div', { class: 'layout' },
        h('form', { class: 'form', onsubmit: (e) => e.preventDefault() },
          text('t', null, { maxlength: 60 }),
          text('d', t('descHint'), { maxlength: 200, multiline: true }),
          iconField,
          tierField,
          h('div', { class: 'field-row' },
            text('to', null, { maxlength: 40, placeholder: t('theirName'), required: true }),
            text('by', null, { maxlength: 40, placeholder: t('yourName') })),
          text('on', t('dateHint'), { maxlength: 10, placeholder: 'YYYY-MM-DD', inputmode: 'numeric', required: true })),
        h('section', { class: 'preview', 'aria-label': t('preview') },
          h('h2', {}, t('preview')),
          preview,
          problem,
          h('div', { class: 'output' }, linkInput, h('div', { class: 'actions' }, buttons)))),
      footer),
  );
  update();
}

// ---------- emoji page ----------

// Every emoji, searchable in the page's language; a click copies one. For places with no emoji
// picker of their own, like a Discord form on a computer.
function emojiPage() {
  document.body.className = '';
  document.title = t('emojiTitle');
  const picker = emojiPicker((emoji) => copy(emoji, t('emojiCopied', { emoji })), { inline: true });
  app.replaceChildren(
    h('div', { class: 'builder emoji-page' },
      h('header', {},
        h('div', { class: 'header-row' }, h('h1', {}, t('emojiHeading')), corner()),
        h('p', {}, t('emojiIntro'))),
      picker.panel,
      h('footer', {}, h('p', {}, h('a', { href: home }, t('makeOne'))))),
  );
  // a phone would pop its keyboard over the grid
  if (matchMedia('(pointer: fine)').matches) picker.search.focus();
}

// ---------- routing ----------

function route({ again = false } = {}) {
  document.documentElement.lang = getLang();
  if (onEmojiPage) return emojiPage();
  const fragment = location.hash.slice(1);
  const isEmbed = new URLSearchParams(location.search).has('embed');
  if (!fragment) return builder();
  return isEmbed ? embed(fragment) : viewer(fragment, { again });
}

addEventListener('hashchange', () => route());
route();
