import config from './config.js';
import { encode, open, TIERS, SIGNED_ONLY } from './codec.js';
import { h, badgeView, drawCard, celebrate, starSky, formatDate, SKY_TIERS, DEFAULT_ICON, iconClass } from './render.js';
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

// Every page ends with the same footer, at the bottom of the screen when the page is shorter: the site's
// pages, the story behind it, where its source and the donation go, and the language.
const siteFooter = () => h('footer', { class: 'site-foot' },
  h('nav', { class: 'site-links', 'aria-label': 'Kudos' },
    h('a', { href: home, 'aria-current': !onEmojiPage && !location.hash.slice(1) ? 'page' : undefined }, 'Kudos'),
    h('a', { href: `${home}emoji/`, 'aria-current': onEmojiPage ? 'page' : undefined }, t('emojiHeading')),
    h('button', { class: 'why-link', type: 'button', onclick: showWhy }, t('whyLink')),
    h('a', { href: config.source, target: '_blank', rel: 'noopener' }, t('source')),
    donateUrl() && h('a', { href: donateUrl(), target: '_blank', rel: 'noopener' }, t('donate')),
    languagePicker()),
  h('p', {}, t('footer')));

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
            h('a', { class: 'btn primary', href: home }, t('makeOne')))),
        siteFooter()),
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
          h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: home }, t('makeOne')))),
        siteFooter()),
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

// The form survives a language switch; the example title and description follow the language until edited.
// The date starts as today, in the viewer's own time zone.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const state = { t: '', d: '', i: '🏆', r: 'common', to: '', by: '', on: today() };

// Edit a field's own width or height to fit what's in it, like the card's text it stands in for.
function fit(field) {
  if (field.tagName === 'TEXTAREA') {
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  } else {
    field.size = Math.max(field.value.length, field.placeholder.length, 1) + 1;
  }
}

// The builder is the card itself: every part of it is a field, edited where it shows.
function builder() {
  document.body.className = '';
  document.title = t('builderTitle');
  let current = { fragment: '', badge: null };

  // Nothing to read about what's wrong: a wrong field turns red, but only once it has been left, or once a
  // button has been tried; until then the card stays a calm example. Fixing a field clears its red at once.
  const FIELD_OF = { no_title: 't', bad_icon: 'i' };
  const ORDER = ['t', 'to', 'i', 'd', 'by'];
  let wrong = new Set();
  const touched = new Set();
  let tried = false;
  const paint = () => {
    for (const [key, nodes] of Object.entries(fields)) {
      nodes.forEach((n) => n.setAttribute('aria-invalid', String(wrong.has(key) && (tried || touched.has(key)))));
    }
  };

  // A button does its job on a finished badge; on an unfinished one it shows what's left and goes to the first of it.
  const act = (run) => (e) => {
    if (current.fragment) return run(e);
    e.preventDefault();
    tried = true;
    paint();
    const first = ORDER.find((key) => wrong.has(key));
    if (first) {
      const node = first === 'i' ? fields.i[1] : fields[first][0];
      node.focus();
      node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };
  const linkInput = h('input', { type: 'text', readOnly: true, 'aria-label': t('linkAria'), onfocus: (e) => e.target.select() });
  const buttons = [
    h('button', { class: 'btn primary', type: 'button', onclick: act(() => copy(linkInput.value, t('linkCopied'))) }, t('copyLink')),
    h('button', { class: 'btn', type: 'button', onclick: act(() => copy(embedCode(current.fragment, current.badge.t), t('embedCopied'))) }, t('copyEmbed')),
    h('button', { class: 'btn', type: 'button', onclick: act(() => downloadPng(current.badge, null)) }, t('download')),
    h('a', { class: 'btn', href: '#', target: '_blank', rel: 'noopener', onclick: act(() => {}) }, t('open')),
  ];

  let pending = 0;
  async function update() {
    const ticket = ++pending;
    // a badge names what and for whom; it is dated the day it's made, never by hand
    state.on = today();
    when.textContent = formatDate(state.on);
    const now = new Set(['t', 'to'].filter((key) => !state[key].trim()));
    let ready = null;
    try {
      // checked as if titled, so a bad icon shows while the title is still empty
      const fragment = await encode({ ...state, t: state.t.trim() || '-' });
      if (!now.size) ready = { fragment, badge: (await open(fragment, [])).badge };
    } catch (e) {
      now.add(FIELD_OF[e.code] ?? e.params?.field ?? 't');
    }
    if (ticket !== pending) return;
    wrong = now;
    paint();
    current = ready ?? { fragment: '', badge: null };
    linkInput.value = ready ? `${home}#${ready.fragment}` : '';
    buttons[3].href = ready ? linkInput.value : '#';
  }

  // One field of the card: its value is the state's, and typing updates both.
  const field = (key, tag, attrs) => {
    const node = h(tag, {
      ...attrs,
      'aria-label': t(`field.${key}`),
      title: attrs.title ?? t(`field.${key}`),
      oninput: (e) => {
        // a title is one paragraph, however it wraps
        if (key === 't' && node.value.includes('\n')) node.value = node.value.replace(/\n+/g, ' ');
        state[key] = node.value;
        fit(node);
        update();
      },
      onkeydown: key === 't' ? (e) => { if (e.key === 'Enter') e.preventDefault(); } : undefined,
      onblur: () => { touched.add(key); paint(); },
    });
    node.value = state[key];
    return node;
  };

  // the example badge shows faded until replaced; a required field left empty is outlined in red
  const titleField = field('t', 'textarea', { class: 'title', rows: 1, maxlength: 60, required: true, placeholder: t('defaultTitle') });
  const descField = field('d', 'textarea', { class: 'desc', rows: 1, maxlength: 200, placeholder: t('defaultDesc'), title: t('descHint') });
  const toField = field('to', 'input', { type: 'text', class: 'to', maxlength: 40, required: true, placeholder: t('field.to') });
  const byField = field('by', 'input', { type: 'text', class: 'by', maxlength: 40, placeholder: t('field.by') });
  const when = h('span', { class: 'when' });

  // the tier is the band's own label, as a menu; unique ones come signed from the site owner, never from here
  const tierSelect = h('select', {
    'aria-label': t('field.r'),
    onchange: () => { state.r = tierSelect.value; retier(); update(); },
  }, TIERS.filter((tier) => !SIGNED_ONLY.has(tier)).map((tier) => h('option', { value: tier, selected: state.r === tier }, t(`label.${tier}`))));

  const card = badgeView({ ...state }, {
    size: 'big',
    edit: {
      tier: h('span', { class: 'tier-pick' }, tierSelect, h('span', { 'aria-hidden': 'true' }, '▾')),
      to: toField,
      emblem: { type: 'button', 'aria-label': t('field.i'), title: t('pickIcon') },
      title: titleField,
      desc: descField,
      foot: h('p', { class: 'meta foot' }, '— ', byField, ', ', when),
    },
  });
  card.classList.add('editing');
  const iconSpan = card.querySelector('.icon');

  // the icon: any emoji from the picker, or up to two letters typed in above it
  const setIcon = (icon) => {
    state.i = icon;
    iconSpan.textContent = icon || DEFAULT_ICON;
    iconSpan.className = iconClass(icon || DEFAULT_ICON);
    update();
  };
  const iconInput = h('input', { type: 'text', value: state.i, maxlength: 16, 'aria-label': t('iconHint'), oninput: (e) => setIcon(e.target.value), onblur: () => { touched.add('i'); paint(); } });
  const fields = { t: [titleField], d: [descField], to: [toField], by: [byField], i: [iconInput, card.querySelector('.emblem')] };
  const picker = emojiPicker((emoji) => { iconInput.value = emoji; setIcon(emoji); }, {
    toggle: card.querySelector('.emblem'),
    top: h('label', { class: 'own-icon' }, h('span', {}, t('iconHint')), iconInput),
  });

  // Legendary and unique cards carry a small sky of their own.
  function retier() {
    const sky = SKY_TIERS.includes(state.r);
    card.className = card.className.replace(/\btier-\w+/, `tier-${state.r}`);
    card.classList.toggle('sky', sky);
    card.querySelector(':scope > .stars')?.remove();
    if (sky) card.prepend(starSky({ stars: 60, meteors: [[12, 95, 2]] }));
  }

  app.replaceChildren(
    h('div', { class: 'builder' },
      h('header', {},
        h('h1', {}, 'Kudos'),
        h('p', {}, t('tagline'))),
      h('form', { class: 'editor', onsubmit: (e) => e.preventDefault() },
        h('p', { class: 'edit-hint' }, t('editHint')),
        card,
        picker.panel,
        h('div', { class: 'output' }, linkInput, h('div', { class: 'actions' }, buttons))),
      siteFooter()),
  );
  for (const node of [titleField, descField, toField, byField]) fit(node);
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
        h('h1', {}, t('emojiHeading')),
        h('p', {}, t('emojiIntro'))),
      picker.panel,
      siteFooter()),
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
