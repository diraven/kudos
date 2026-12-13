// Shared rendering helpers. Every value from a link goes in as text, never HTML.

import { t, locale } from './i18n.js';

export const TIER_COLORS = {
  common: ['#8e8a99', '#c9c6d1'],
  uncommon: ['#2f9e44', '#8ce99a'],
  rare: ['#1c6fd6', '#74c0fc'],
  epic: ['#9b36e8', '#e599f7'],
  legendary: ['#f07800', '#ffd43b'],
  unique: ['#d6283b', '#ffd75e'],
};

export const DEFAULT_ICON = '🏆';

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

export function metaLine(badge) {
  const giver = badge.by && t(badge.to ? 'from' : 'fromStart', { name: badge.by });
  return [badge.to && t('unlockedBy', { name: badge.to }), giver, formatDate(badge.on)].filter(Boolean).join(' · ');
}

const isLetters = (icon) => /^\p{L}{1,2}$/u.test(icon);
const isPair = (icon) => !isLetters(icon) && [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(icon)].length > 1;
const iconClass = (icon) => (isLetters(icon) ? 'icon letters' : isPair(icon) ? 'icon pair' : 'icon');

export function badgeView(badge, { issuer = null, size = '', tag = 'article', href } = {}) {
  const icon = badge.i || DEFAULT_ICON;
  const meta = metaLine(badge);
  return h(
    tag,
    { class: `badge tier-${badge.r} ${size}`.trim(), href, target: href ? '_blank' : undefined, rel: href ? 'noopener' : undefined },
    h('div', { class: 'hex', 'aria-hidden': 'true' },
      h('div', { class: 'hex-inner' }, h('span', { class: iconClass(icon) }, icon))),
    h('div', { class: 'text' },
      h('p', { class: 'tier-label' }, t(`label.${badge.r}`)),
      h(size === 'big' ? 'h1' : 'h2', { class: 'title' }, badge.t),
      badge.d && h('p', { class: 'desc' }, badge.d),
      meta && h('p', { class: 'meta' }, meta),
      issuer && h('p', { class: 'issuer' }, t('signedBy', { name: issuer }))),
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
  const meta = [metaLine(badge), issuer && t('signedBy', { name: issuer })].filter(Boolean).join('   ');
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

// ---- confetti ----

export function confetti(colors) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = h('canvas', { id: 'confetti', 'aria-hidden': 'true' });
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const dpr = devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const palette = [...colors, '#ffffff', '#ffd43b'];
  const bits = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 80,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    size: Math.random() * 7 + 4,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: palette[Math.floor(Math.random() * palette.length)],
  }));
  const start = performance.now();
  (function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.35;
      b.vx *= 0.99;
      b.x += b.vx;
      b.y += b.vy;
      b.rot += b.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t / 2800);
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      ctx.restore();
    }
    if (t < 2800) requestAnimationFrame(frame);
    else canvas.remove();
  })(start);
}
