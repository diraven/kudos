// Shared rendering helpers. Every value from a link goes in as text, never HTML.

import { t, locale } from './i18n.js';
import { logoSvg } from './logo.js';

export const DEFAULT_ICON = '🏆';

// Tiers shown under a night sky: the badge page's background, and a small sky inside their cards.
export const SKY_TIERS = ['legendary', 'unique'];

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatDate(on) {
  if (!on) return '';
  const [y, m, d] = on.split('-').map(Number);
  if (!m) return String(y);
  const date = new Date(Date.UTC(y, m - 1, d || 1));
  const options = d ? { day: 'numeric', month: 'short', year: 'numeric' } : { month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' }).format(date);
}

// Who the badge is for and from; a signed badge shows its `by` too, beside the signer's logo.
function people(badge) {
  const giver = badge.by && t(badge.to ? 'from' : 'fromStart', { name: badge.by });
  return [badge.to && t('unlockedBy', { name: badge.to }), giver].filter(Boolean).join(' · ');
}

export function metaLine(badge) {
  return [people(badge), formatDate(badge.on)].filter(Boolean).join(' · ');
}

// A card's footer reads like a signature: the giver beside the date, on the right.
function footer(badge) {
  const giver = badge.by, when = formatDate(badge.on);
  return (giver || when) && h('p', { class: 'meta foot' },
    giver && h('span', { class: 'by', title: t('fromStart', { name: badge.by }) }, `— ${badge.by}`),
    giver && when && ', ',
    when && h('span', { class: 'when' }, when));
}

const isLetters = (icon) => /^\p{L}{1,2}$/u.test(icon);
const isPair = (icon) => !isLetters(icon) && [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(icon)].length > 1;
export const iconClass = (icon) => (isLetters(icon) ? 'icon letters' : isPair(icon) ? 'icon pair' : 'icon');

// edit: the builder's own fields in place of the card's text (tier, to, title, desc, foot), and attributes
// that make the emblem a button (emblem), so the card it edits is this very card.
export function badgeView(badge, { issuer = null, issuerUrl = null, size = '', tag = 'article', href, edit } = {}) {
  // One layout at every size: `big` (the viewer page) only scales it up.
  const icon = badge.i || DEFAULT_ICON;
  const sky = SKY_TIERS.includes(badge.r);
  return h(
    tag,
    { class: `badge tier-${badge.r} ${issuer ? 'signed' : ''} ${sky ? 'sky' : ''} ${size}`.replace(/\s+/g, ' ').trim(), href, target: href ? '_blank' : undefined, rel: href ? 'noopener' : undefined },
    sky && starSky({ stars: size === 'big' ? 60 : 30, meteors: [[12, 95, 2]] }),
    // the tier is a band of its colour across the top, with the achiever beside it
    h('p', { class: 'tier-label band' }, edit?.tier ?? t(`label.${badge.r}`),
      edit?.to ?? (badge.to && h('span', { class: 'to', title: t('unlockedBy', { name: badge.to }) }, badge.to))),
    h(edit?.emblem ? 'button' : 'div', { class: 'emblem', 'aria-hidden': edit?.emblem ? undefined : 'true', ...edit?.emblem },
      h('div', { class: 'hex' },
        h('div', { class: 'hex-inner' }, h('span', { class: iconClass(icon) }, icon)))),
    h('div', { class: 'text' },
      h('div', { class: 'head' }, edit?.title ?? h(size === 'big' ? 'h1' : 'h2', { class: 'title' }, badge.t)),
      edit?.desc ?? (badge.d && h('p', { class: 'desc' }, badge.d))),
    // who gave it and when run along the bottom like a signature
    edit?.foot ?? footer(badge),
    // signed by the site owner: the logo in the corner, explained on hover or focus, and linking to the signer
    // unless the whole card is already a link (the embed)
    issuer && (issuerUrl && tag !== 'a'
      ? h('a', { class: 'mark', href: issuerUrl, target: '_blank', rel: 'noopener', 'aria-label': t('signedBy', { name: issuer }), 'data-tip': t('signedBy', { name: issuer }) }, logoSvg())
      : h('span', { class: 'mark', role: 'img', 'aria-label': t('signedBy', { name: issuer }), 'data-tip': t('signedBy', { name: issuer }), tabindex: tag === 'a' ? undefined : '0' }, logoSvg())),
  );
}

// ---- share image: the very same card, drawn into a 1200×630 PNG (the usual share-image size) ----

const SHARE_W = 1200, SHARE_H = 630;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
// The image is still and always dark: no animations, the glow at its brightest, twinkling stars held lit.
const SHARE_CSS = `
:root { font-size: 26px; }
.share { width: ${SHARE_W}px; height: ${SHARE_H}px; min-height: 0; padding: 0; position: relative; overflow: hidden;
  background: var(--bg); color: var(--text); font: 22px/1.5 ${FONT}; -webkit-font-smoothing: antialiased; }
.share .viewer-inner { max-width: none; width: 1000px; }
.share *, .share *::before, .share *::after { animation: none !important; transition: none !important; }
.share .stars { position: absolute; }
.share .stars i { opacity: 0.8; }
.share .stars b { display: none; }
.share .badge:is(.tier-epic, .tier-legendary, .tier-unique) { box-shadow: 0 0 28px color-mix(in srgb, var(--glow, var(--tier)) 55%, transparent); }
.share .badge.big .hex { --size: 130px; }
.share .hex::after { display: none; }
.share .desc { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.share .host { position: absolute; right: 32px; bottom: 18px; margin: 0; color: var(--muted); font-size: 18px; font-weight: 600; }
`;

const STYLE_URL = new URL('./style.css', import.meta.url).href;

// The site's stylesheet as the image needs it: the dark-mode rules applied, other media queries (screen size, motion) left out.
// It comes from the page's own copy, already loaded; a page without one fetches it.
async function shareStyles() {
  let list = [...document.styleSheets].find((sheet) => sheet.href === STYLE_URL)?.cssRules;
  if (!list) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(await fetch(STYLE_URL).then((response) => response.text()));
    list = sheet.cssRules;
  }
  const rules = [];
  const keep = (from) => {
    for (const rule of from) {
      if (!(rule instanceof CSSMediaRule)) rules.push(rule.cssText);
      else if (rule.conditionText.includes('prefers-color-scheme: dark')) keep(rule.cssRules);
    }
  };
  keep(list);
  return rules.join('\n') + SHARE_CSS;
}

// Resolves to a canvas holding the card as the viewer page shows it, on its page background, with the site's address.
export async function drawCard(badge, { issuer = null, host = '' } = {}) {
  const sky = SKY_TIERS.includes(badge.r);
  const page = h('div', { class: `viewer share ${sky ? `sky sky-${badge.r}` : ''}` },
    sky && starSky({ stars: 160, meteors: [] }),
    h('div', { class: 'viewer-inner' },
      h('p', { class: 'kicker' }, t('kicker')),
      badgeView(badge, { issuer, size: 'big' })),
    host && h('p', { class: 'host' }, host));
  const style = h('style', {}, await shareStyles());
  const html = new XMLSerializer().serializeToString(h('div', {}, style, page));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SHARE_W}" height="${SHARE_H}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas;
}

// ---- celebration ----
// A celebration burst. Common and uncommon get only the pop-in. Rare: one shower of coins
// and glints in its blue. Epic and up: a flash, a shockwave ring, and two waves of confetti and sparkles.
const RARE_COLORS = ['#1c6fd6', '#a5d8ff', '#4dabf7', '#ffffff'];
const BURST_COLORS = {
  epic: ['#9b36e8', '#eebefa', '#cc5de8', '#ffffff', '#e599f7', '#ffd43b'],
  legendary: ['#f07800', '#ffe066', '#ffa94d', '#ffffff', '#ffd43b', '#ff922b'],
  unique: ['#d6283b', '#ffd75e', '#ff6b9a', '#8a5cff', '#ffffff', '#ffa8b8'],
};

function particle(layer, x0, y0, { color, shape, size, speed, lift, fall, duration, delay }) {
  const bit = h('i', {}, shape === 'spark' ? '✦' : '');
  Object.assign(bit.style, { left: `${x0}px`, top: `${y0}px` });
  if (shape === 'spark') {
    Object.assign(bit.style, { color, fontSize: `${size * 1.6}px`, lineHeight: '1', textShadow: `0 0 6px ${color}` });
  } else {
    Object.assign(bit.style, {
      width: `${size}px`,
      height: shape === 'coin' ? `${size}px` : `${size * (0.4 + Math.random() * 0.8)}px`,
      borderRadius: shape === 'coin' ? '50%' : '2px',
      background: color,
    });
    if (shape === 'coin') bit.style.boxShadow = `inset -2px -2px 0 rgba(0,0,0,.18), 0 0 6px ${color}`;
  }
  layer.append(bit);
  const angle = Math.random() * Math.PI * 2;
  const reach = speed * (0.5 + Math.random() * 0.5);
  const dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach - lift;
  bit.animate([
    { transform: 'translate(-50%, -50%) rotate(0deg) scale(.6)', opacity: 1 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${360 + Math.random() * 360}deg) scale(1)`, opacity: 1, offset: 0.5 },
    { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + fall}px)) rotate(${720 + Math.random() * 540}deg) scale(.8)`, opacity: 0 },
  ], { duration: duration + Math.random() * 600, delay, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }).onfinish = () => bit.remove();
}

export function celebrate(tier, origin) {
  if (!['rare', 'epic', 'legendary', 'unique'].includes(tier) || !origin) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = origin.getBoundingClientRect();
  const x0 = rect.left + rect.width / 2, y0 = rect.top + rect.height / 2;
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(layer);
  if (tier === 'rare') {
    for (let i = 0; i < 45; i++) {
      particle(layer, x0, y0, { color: RARE_COLORS[i % RARE_COLORS.length], shape: i % 3 ? 'coin' : 'spark', size: 7 + Math.random() * 4, speed: 220, lift: 90, fall: 260, duration: 1300, delay: 0 });
    }
    setTimeout(() => layer.remove(), 2200);
    return;
  }
  const flash = h('div', { class: 'flash', 'aria-hidden': 'true' });
  document.body.append(flash);
  flash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => flash.remove();
  const ring = h('div', { class: 'ring' });
  Object.assign(ring.style, { left: `${x0}px`, top: `${y0}px`, opacity: '0' });
  layer.append(ring);
  ring.animate([{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(9)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => ring.remove();
  const colors = BURST_COLORS[tier];
  [0, 280].forEach((delay, wave) => {
    for (let i = 0; i < 90; i++) {
      particle(layer, x0, y0, { color: colors[(i + wave) % colors.length], shape: i % 4 === 0 ? 'spark' : 'paper', size: 6 + Math.random() * 7, speed: wave ? 520 : 380, lift: 140, fall: 460, duration: 1700, delay });
    }
  });
  setTimeout(() => layer.remove(), 3200);
}

// ---- star sky ----
// A night sky behind unique badges for as long as the page is open: twinkling stars and the odd shooting star.
const METEORS = [[8, 85, 1.5], [22, 60, 6], [4, 40, 10.5]]; // top %, left %, delay s

export function starSky({ stars = 140, meteors = METEORS } = {}) {
  const sky = h('div', { class: 'stars', 'aria-hidden': 'true' });
  for (let i = 0; i < stars; i++) {
    const star = h('i');
    const size = Math.random() < 0.85 ? 1 + Math.random() * 1.5 : 2.5 + Math.random() * 1.5;
    Object.assign(star.style, { left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, width: `${size}px`, height: `${size}px` });
    star.style.setProperty('--d', `${1.5 + Math.random() * 3}s`);
    star.style.setProperty('--delay', `${-Math.random() * 4}s`);
    sky.append(star);
  }
  for (const [top, left, delay] of meteors) {
    const meteor = h('b');
    Object.assign(meteor.style, { top: `${top}%`, left: `${left}%`, animationDelay: `${delay}s` });
    sky.append(meteor);
  }
  return sky;
}
