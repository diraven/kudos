// Shared rendering helpers. Every value from a link goes in as text, never HTML.

import { t, locale } from './i18n.js';
import { LOGO_PATHS, logoSvg } from './logo.js';

export const TIER_COLORS = {
  common: ['#8e8a99', '#c9c6d1'],
  uncommon: ['#2f9e44', '#8ce99a'],
  rare: ['#1c6fd6', '#74c0fc'],
  epic: ['#9b36e8', '#e599f7'],
  legendary: ['#f07800', '#ffd43b'],
  unique: ['#d6283b', '#ffd75e'],
};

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

// Who the badge is for and from. A signed badge comes from its signer, whose logo is on it, so its `by` stays unshown.
function people(badge, issuer) {
  const giver = !issuer && badge.by && t(badge.to ? 'from' : 'fromStart', { name: badge.by });
  return [badge.to && t('unlockedBy', { name: badge.to }), giver].filter(Boolean).join(' · ');
}

export function metaLine(badge, issuer = null) {
  return [people(badge, issuer), formatDate(badge.on)].filter(Boolean).join(' · ');
}

// A card's footer reads like a signature: the giver beside the date, on the right.
// A signed badge's signer is its logo, so its `by` stays unshown.
function footer(badge, issuer) {
  const giver = !issuer && badge.by, when = formatDate(badge.on);
  return (giver || when) && h('p', { class: 'meta foot' },
    giver && h('span', { class: 'by', title: t('fromStart', { name: badge.by }) }, `— ${badge.by}`),
    giver && when && ', ',
    when && h('span', { class: 'when' }, when));
}

const isLetters = (icon) => /^\p{L}{1,2}$/u.test(icon);
const isPair = (icon) => !isLetters(icon) && [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(icon)].length > 1;
const iconClass = (icon) => (isLetters(icon) ? 'icon letters' : isPair(icon) ? 'icon pair' : 'icon');

export function badgeView(badge, { issuer = null, issuerUrl = null, size = '', tag = 'article', href } = {}) {
  const icon = badge.i || DEFAULT_ICON;
  const meta = metaLine(badge, issuer);
  const sky = size !== 'big' && SKY_TIERS.includes(badge.r);
  return h(
    tag,
    { class: `badge tier-${badge.r} ${issuer ? 'signed' : ''} ${sky ? 'sky' : ''} ${size}`.replace(/\s+/g, ' ').trim(), href, target: href ? '_blank' : undefined, rel: href ? 'noopener' : undefined },
    sky && starSky({ stars: 30, meteors: [[12, 95, 2]] }),
    // on a card, the tier is a band of its colour across the top, with the achiever beside it
    size !== 'big' && h('p', { class: 'tier-label band' }, t(`label.${badge.r}`),
      badge.to && h('span', { class: 'to', title: t('unlockedBy', { name: badge.to }) }, badge.to)),
    h('div', { class: 'emblem', 'aria-hidden': 'true' },
      h('div', { class: 'hex' },
        h('div', { class: 'hex-inner' }, h('span', { class: iconClass(icon) }, icon)))),
    h('div', { class: 'text' },
      h('div', { class: 'head' },
        size === 'big' && h('p', { class: 'tier-label' }, t(`label.${badge.r}`)),
        h(size === 'big' ? 'h1' : 'h2', { class: 'title' }, badge.t)),
      badge.d && h('p', { class: 'desc' }, badge.d),
      size === 'big' && meta && h('p', { class: 'meta' }, meta)),
    // on a card, who and when run along the bottom as a full-width footer
    size !== 'big' && footer(badge, issuer),
    // signed by the site owner: the logo in the corner, explained on hover or focus, and linking to the signer
    // unless the whole card is already a link (the embed)
    issuer && (issuerUrl && tag !== 'a'
      ? h('a', { class: 'mark', href: issuerUrl, target: '_blank', rel: 'noopener', 'aria-label': t('signedBy', { name: issuer }), 'data-tip': t('signedBy', { name: issuer }) }, logoSvg())
      : h('span', { class: 'mark', role: 'img', 'aria-label': t('signedBy', { name: issuer }), 'data-tip': t('signedBy', { name: issuer }), tabindex: tag === 'a' ? undefined : '0' }, logoSvg())),
  );
}

// ---- PNG card (1200×630, the usual share-image size) ----

function hexPath(ctx, cx, cy, w) {
  const hh = w * 1.1547;
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh / 2);
  ctx.lineTo(cx + w / 2, cy - hh / 4);
  ctx.lineTo(cx + w / 2, cy + hh / 4);
  ctx.lineTo(cx, cy + hh / 2);
  ctx.lineTo(cx - w / 2, cy + hh / 4);
  ctx.lineTo(cx - w / 2, cy - hh / 4);
  ctx.closePath();
}

function wrap(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

export function drawCard(badge, { issuer = null, host = '' } = {}) {
  const W = 1200, H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const [tier, tier2] = TIER_COLORS[badge.r];
  const font = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  // background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1b1826');
  bg.addColorStop(1, '#100e17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(300, 315, 20, 300, 315, 420);
  halo.addColorStop(0, `${tier}55`);
  halo.addColorStop(1, `${tier}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // hexagon
  const cx = 300, cy = 315, hw = 300;
  const rim = ctx.createLinearGradient(cx - hw / 2, cy - hw / 2, cx + hw / 2, cy + hw / 2);
  rim.addColorStop(0, tier2);
  rim.addColorStop(0.6, tier);
  hexPath(ctx, cx, cy, hw);
  ctx.fillStyle = rim;
  ctx.fill();
  hexPath(ctx, cx, cy, hw * 0.84);
  const inner = ctx.createRadialGradient(cx, cy - 40, 10, cx, cy, hw * 0.6);
  inner.addColorStop(0, `${tier}99`);
  inner.addColorStop(1, '#15121d');
  ctx.fillStyle = inner;
  ctx.fill();
  const icon = badge.i || DEFAULT_ICON;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${isLetters(icon) ? 96 : isPair(icon) ? 84 : 120}px ${font}`;
  ctx.fillText(icon, cx, cy + 6);

  if (issuer) {
    // the signer's logo in the top-right corner, in the badge's colour
    ctx.save();
    ctx.translate(W - 116, 36);
    ctx.scale(80 / 48, 80 / 48);
    ctx.fillStyle = tier2;
    ctx.globalAlpha = 0.9;
    for (const d of LOGO_PATHS) ctx.fill(new Path2D(d), 'evenodd');
    ctx.restore();
  }

  // text
  const x = 540, maxW = W - x - 70;
  let y = 150;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#a59fb6';
  ctx.font = `700 26px ${font}`;
  ctx.fillText(t('unlocked').toLocaleUpperCase(locale()), x, y);
  y += 48;
  ctx.fillStyle = badge.r === 'common' ? '#c9c6d1' : tier2;
  ctx.font = `700 26px ${font}`;
  ctx.fillText(t(`tier.${badge.r}`).toLocaleUpperCase(locale()), x, y);
  y += 62;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 54px ${font}`;
  for (const line of wrap(ctx, badge.t, maxW, 2)) { ctx.fillText(line, x, y); y += 62; }
  if (badge.d) {
    y += 6;
    ctx.fillStyle = '#d4cfe0';
    ctx.font = `400 30px ${font}`;
    for (const line of wrap(ctx, badge.d, maxW, 4)) { ctx.fillText(line, x, y); y += 40; }
  }
  const meta = metaLine(badge, issuer);
  if (meta) {
    ctx.fillStyle = '#a59fb6';
    ctx.font = `500 24px ${font}`;
    ctx.fillText(wrap(ctx, meta, maxW, 1)[0], x, Math.max(y + 16, 520));
  }
  if (host) {
    ctx.fillStyle = '#6b6578';
    ctx.font = `600 22px ${font}`;
    ctx.textAlign = 'right';
    ctx.fillText(host, W - 40, H - 32);
  }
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
