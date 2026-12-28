// Shared rendering helpers. Every value from a link goes in as text, never HTML.

import { canvasMeasure, cardSvg, shareSvg } from './card.js';
import { t, locale } from './i18n.js';

// Tiers whose page is under a night sky.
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

// Who the badge is for and from.
function people(badge) {
  const giver = badge.by && t(badge.to ? 'from' : 'fromStart', { name: badge.by });
  return [badge.to && t('unlockedBy', { name: badge.to }), giver].filter(Boolean).join(' · ');
}

const metaLine = (badge) => [people(badge), formatDate(badge.on)].filter(Boolean).join(' · ');

// ---- the card: card.js draws it, and this keeps the drawing as big as its place in the page ----

const isDark = matchMedia('(prefers-color-scheme: dark)');
let measure, cards = 0;
const measured = () => (measure ??= canvasMeasure());

// The words of a badge that aren't in it: in the reader's language.
export const wordsFor = (badge) => ({
  label: t(`label.${badge.r}`),
  lang: locale(),
  date: formatDate(badge.on),
  tips: { to: badge.to && t('unlockedBy', { name: badge.to }), by: badge.by && t('fromStart', { name: badge.by }) },
});

// Parsed as XML and never as HTML, so that text can't become anything else.
const parse = (svg) => document.importNode(new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement, true);

const onSize = new WeakMap(); // element: what to do with its new size
const sizes = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) if (contentRect.width) onSize.get(target)?.(contentRect);
});
const watch = (node, run) => { onSize.set(node, run); sizes.observe(node); return node; };

const faces = new Set(); // weak, so that a card that has left the page can go
isDark.addEventListener('change', () => {
  for (const face of faces) if (face.deref()) face.deref().redraw(); else faces.delete(face);
});

/**
 * Two elements that draw a card in the element they are put in, over all of it: one watches the width and says how
 * high the card has to be, the other holds the drawing, which fills the height it gets. The
 * second is deeper in the page than the first, as only deeper elements hear of a change in the same frame.
 * options() gives cardSvg()'s badge and options, `guess` is the width until the page has one, and onlayout gets the layout.
 */
export function cardFace(options, { guess = 320, onlayout } = {}) {
  const id = `card${cards += 1}`;
  let width = guess, height = 0;
  const layout = (minHeight) => {
    const { badge, ...rest } = options();
    // people who set larger text in their browser get a larger card
    const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    return cardSvg(badge, { ...rest, scale, width, minHeight, dark: isDark.matches, id, measure: measured() });
  };
  const face = h('div', { class: 'card-face', 'aria-hidden': 'true' });
  // set here, as the drawing would grow and grow if it had a height of its own until the stylesheet is there
  Object.assign(face.style, { position: 'absolute', inset: '0', overflow: 'hidden' });
  const draw = () => {
    const made = layout(height);
    face.replaceChildren(parse(made.svg));
    onlayout?.(made);
  };
  const frame = h('div', { class: 'card-frame' }, face);
  // the element they are in is as high as the frame, or higher if the page stretches it
  const fit = () => { frame.style.height = `${layout(0).natural}px`; };
  const ruler = h('div', { class: 'card-ruler' });
  // whole pixels keep the thin border sharp
  watch(ruler, (rect) => { width = Math.floor(rect.width); fit(); });
  watch(face, (rect) => { height = rect.height; draw(); });
  face.redraw = () => { fit(); draw(); };
  faces.add(new WeakRef(face));
  fit();
  draw();
  // once in the page: takes its place at once, rather than just before the browser next draws
  const settle = () => { width = ruler.clientWidth || width; face.redraw(); };
  return { nodes: [ruler, frame], redraw: face.redraw, settle };
}

// The editor puts fields on the same card (app/Editor.svelte).
export function badgeView(badge, { issuer = null, issuerUrl = null, size = 'medium', tag = 'article', href, target = '_blank' } = {}) {
  const words = wordsFor(badge), big = size === 'big';
  const face = cardFace(() => ({ badge, ...words, size, signed: Boolean(issuer), lines: href ? 3 : undefined }), { guess: big ? 544 : 320 });
  const signedBy = issuer && t('signedBy', { name: issuer });
  const card = h(
    tag,
    { class: `badge ${size} tier-${badge.r}${issuer ? ' signed' : ''}`, href, target: href ? target : undefined, rel: href ? 'noopener' : undefined },
    face.nodes,
    // the same in words, for those who listen to the page or search it
    h('div', { class: 'card-words' },
      h('p', { class: 'tier-label' }, words.label),
      h(big ? 'h1' : 'h2', { class: 'title' }, badge.t),
      badge.d && h('p', { class: 'desc' }, badge.d),
      h('p', { class: 'meta' }, metaLine(badge))),
    // signed by the site owner: the logo in the corner is explained on hover or focus, and links to the signer
    // unless the whole card is already a link
    issuer && (issuerUrl && tag !== 'a'
      ? h('a', { class: 'mark', href: issuerUrl, target: '_blank', rel: 'noopener', 'aria-label': signedBy, 'data-tip': signedBy })
      : h('span', { class: 'mark', role: 'img', 'aria-label': signedBy, 'data-tip': signedBy, tabindex: tag === 'a' ? undefined : '0' })),
  );
  card.style.position = 'relative'; // for the face, stylesheet or not
  return card;
}

// Resolves to a canvas holding the share image: the card on a page of its own, with the site's address.
export async function drawCard(badge, { issuer = null, host = '' } = {}) {
  const svg = shareSvg(badge, { ...wordsFor(badge), kicker: t('kicker'), signed: Boolean(issuer), host, measure: measured() });
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = h('canvas', { width: image.naturalWidth, height: image.naturalHeight });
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
