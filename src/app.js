import config from './config.js';
import { encode, open, TIERS, SIGNED_ONLY, BadgeError } from './codec.js';
import { h, badgeView, drawCard, confetti, TIER_COLORS, capitalize } from './render.js';

const app = document.getElementById('app');
const home = location.origin + location.pathname;
const owner = config.keys[0]?.owner;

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
    toast("Couldn't copy. Select the text and copy it by hand.");
  }
}

function downloadPng(badge, issuer) {
  drawCard(badge, { issuer, host: location.host }).toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const slug = badge.t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'badge';
    h('a', { href: url, download: `kudos-${slug}.png` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

const embedCode = (fragment, title) =>
  `<iframe src="${home}?embed#${fragment}" width="440" height="150" style="border:0;max-width:100%" title="Achievement: ${title.replace(/[<>&"]/g, '')}" loading="lazy"></iframe>`;

// ---------- viewer ----------

async function viewer(fragment) {
  document.body.className = '';
  try {
    const { badge, issuer } = await open(fragment, config.keys);
    document.title = `Achievement: ${badge.t} · Kudos`;
    app.replaceChildren(
      h('section', { class: 'viewer' },
        h('div', { class: 'viewer-inner' },
          h('p', { class: 'kicker' }, badge.to ? `Achievement unlocked, ${badge.to}!` : 'Achievement unlocked!'),
          h('div', { class: 'reveal' }, badgeView(badge, { issuer, size: 'big' })),
          h('div', { class: 'actions' },
            h('button', { class: 'btn', type: 'button', onclick: () => downloadPng(badge, issuer) }, 'Download image'),
            h('button', { class: 'btn', type: 'button', onclick: () => copy(location.href, 'Link copied') }, 'Copy link'),
            h('a', { class: 'btn primary', href: home }, 'Make one')))),
    );
    confetti(TIER_COLORS[badge.r]);
  } catch (e) {
    document.title = 'Kudos';
    app.replaceChildren(
      h('section', { class: 'viewer' },
        h('div', { class: 'viewer-inner' },
          h('div', { class: 'error' },
            h('h1', {}, 'This badge won’t open'),
            h('p', {}, e instanceof BadgeError ? e.message : 'Something went wrong reading this link.')),
          h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: home }, 'Make one')))),
    );
  }
}

// ---------- embed ----------

async function embed(fragment) {
  document.body.className = 'embed';
  try {
    const { badge, issuer } = await open(fragment, config.keys);
    app.replaceChildren(h('div', { class: 'embed-wrap' }, badgeView(badge, { issuer, tag: 'a', href: `${home}#${fragment}` })));
  } catch (e) {
    app.replaceChildren(h('p', { class: 'problem' }, e instanceof BadgeError ? e.message : 'Broken badge.'));
  }
}

// ---------- builder ----------

const ICONS = ['🏆', '⭐', '🎉', '💪', '🧠', '❤️', '🔥', '🚀', '🎯', '🌱', '☕', '🍪', '🎓', '🛡️', '🗝️', '🌈'];

function builder() {
  document.body.className = '';
  document.title = 'Kudos · Make an achievement';
  const state = { t: 'First Steps', d: 'Open kudos and make your first achievement.', i: '🏆', r: 'uncommon', to: '', by: '', on: '' };
  let current = { fragment: '', badge: null };

  const preview = h('div', { class: 'preview-badge' });
  const linkInput = h('input', { type: 'text', readOnly: true, 'aria-label': 'Link to the badge', onfocus: (e) => e.target.select() });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const buttons = [
    h('button', { class: 'btn primary', type: 'button', onclick: () => copy(linkInput.value, 'Link copied') }, 'Copy link'),
    h('button', { class: 'btn', type: 'button', onclick: () => copy(embedCode(current.fragment, current.badge.t), 'Embed code copied') }, 'Copy embed code'),
    h('button', { class: 'btn', type: 'button', onclick: () => downloadPng(current.badge, null) }, 'Download image'),
    h('a', { class: 'btn', target: '_blank', rel: 'noopener', onclick: (e) => { if (!current.fragment) e.preventDefault(); } }, 'Open'),
  ];

  let pending = 0;
  async function update() {
    const ticket = ++pending;
    try {
      const fragment = await encode(state);
      if (ticket !== pending) return;
      const { badge } = await open(fragment, []);
      current = { fragment, badge };
      preview.replaceChildren(badgeView(badge));
      linkInput.value = `${home}#${fragment}`;
      buttons[3].href = linkInput.value;
      problem.textContent = '';
      buttons.forEach((b) => (b.disabled = false));
    } catch (e) {
      if (ticket !== pending) return;
      problem.textContent = e instanceof BadgeError ? e.message : 'Something went wrong.';
      buttons.forEach((b) => (b.disabled = true));
    }
  }

  const bind = (key) => (e) => { state[key] = e.target.value; update(); };

  const text = (key, label, hint, attrs = {}) =>
    h('label', { class: 'field' },
      h('span', {}, label),
      attrs.multiline
        ? h('textarea', { maxlength: attrs.maxlength, oninput: bind(key), rows: 3 }, state[key])
        : h('input', { type: 'text', value: state[key], maxlength: attrs.maxlength, placeholder: attrs.placeholder, oninput: bind(key) }),
      hint && h('small', {}, hint));

  const iconInput = h('input', { type: 'text', value: state.i, maxlength: 16, oninput: bind('i'), 'aria-label': 'Icon' });
  const iconField = h('div', { class: 'field' },
    h('span', {}, 'Icon'),
    iconInput,
    h('div', { class: 'icons', role: 'group', 'aria-label': 'Pick an icon' },
      ICONS.map((icon) => h('button', { type: 'button', 'aria-label': icon, onclick: () => { iconInput.value = icon; state.i = icon; update(); } }, icon))),
    h('small', {}, 'One emoji, or up to two letters.'));

  const tierField = h('fieldset', { class: 'field' },
    h('legend', {}, 'Rarity'),
    h('div', { class: 'tiers' },
      TIERS.map((tier) => {
        const locked = SIGNED_ONLY.has(tier);
        return h('label', { class: `tier-${tier}`, title: locked ? `Only ${owner || 'the site owner'} can grant ${tier} badges` : undefined },
          h('input', { type: 'radio', name: 'tier', value: tier, checked: state.r === tier, disabled: locked, onchange: bind('r') }),
          capitalize(tier));
      })),
    h('small', {}, `Unique badges are signed and can only come from ${owner || 'the site owner'}.`));

  const dateInput = h('input', { type: 'text', value: state.on, placeholder: 'YYYY-MM-DD', maxlength: 10, oninput: bind('on'), inputmode: 'numeric' });

  const footer = h('footer', {},
    h('p', {}, 'Badges live only in their links. Nothing is stored or tracked.'),
    h('p', {},
      config.donateUrl && h('a', { href: config.donateUrl, target: '_blank', rel: 'noopener' }, '☕ Buy me a coffee'),
      config.donateUrl && ' · ',
      h('a', { href: config.source, target: '_blank', rel: 'noopener' }, 'Source')));

  app.replaceChildren(
    h('div', { class: 'builder' },
      h('header', {},
        h('h1', {}, 'Kudos'),
        h('p', {}, 'Make a game-style achievement for yourself or someone who earned it, and share it as a link.')),
      h('div', { class: 'layout' },
        h('form', { class: 'form', onsubmit: (e) => e.preventDefault() },
          text('t', 'Title', null, { maxlength: 60 }),
          text('d', 'Description', 'What they did, in a line or two.', { maxlength: 200, multiline: true }),
          iconField,
          tierField,
          h('div', { class: 'field-row' },
            text('to', 'For', null, { maxlength: 40, placeholder: 'Their name' }),
            text('by', 'From', null, { maxlength: 40, placeholder: 'Your name' })),
          h('label', { class: 'field' }, h('span', {}, 'When'), dateInput, h('small', {}, 'Optional: 2026, 2026-12 or 2026-12-13.'))),
        h('section', { class: 'preview', 'aria-label': 'Preview' },
          h('h2', {}, 'Preview'),
          preview,
          problem,
          h('div', { class: 'output' }, linkInput, h('div', { class: 'actions' }, buttons)))),
      footer),
  );
  update();
}

// ---------- routing ----------

function route() {
  const fragment = location.hash.slice(1);
  const isEmbed = new URLSearchParams(location.search).has('embed');
  if (!fragment) return builder();
  return isEmbed ? embed(fragment) : viewer(fragment);
}

addEventListener('hashchange', route);
route();
