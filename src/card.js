// The card as one SVG, from plain data: no page, no stylesheet, no browser needed. Browsers put it in a page, and
// resvg turns the very same text into a PNG. Every value from a link is escaped before it goes in.
//
// SVG doesn't wrap text, so the caller says how wide text is: measure(text, { size, weight, italic }) resolves to
// { width, ascent, descent } in pixels. Browsers ask a canvas (canvasMeasure), others read the font file.

import { LOGO_PATHS } from './logo.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const TIERS = {
  common: ['#8e8a99', '#c9c6d1'],
  uncommon: ['#2f9e44', '#8ce99a'],
  rare: ['#1c6fd6', '#74c0fc'],
  epic: ['#9b36e8', '#e599f7'],
  legendary: ['#f07800', '#ffd43b'],
  unique: ['#d6283b', '#ffd75e'],
};
const LIGHT = { surface: '#ffffff', text: '#1d1a26', muted: '#6b6578' };
const DARK = { surface: '#211e2e', text: '#f1eef9', muted: '#a59fb6' };
const NIGHT = { surface: '#1b1830', text: '#f3f0ff', muted: '#b9b0d8' };
const SKIES = {
  legendary: { low: ['#f07800', 0.34], high: ['#ffd43b', 0.2], horizon: '#2a1606', stars: ['#ffffff'] },
  unique: { low: ['#d6283b', 0.32], high: ['#8a5cff', 0.3], horizon: '#1b0f2e', stars: ['#ff8a98', '#ffe08a', '#c9b4ff'] },
};

// Every size on the card, in pixels: `small` in lists and other pages, `big` on a card's own page.
const SIZES = {
  small: { padX: 14.4, padY: 11.2, hex: 48, gap: 11.2, label: 11.2, to: 12, bandPad: 4, bandGap: 9.6, title: 16.8, desc: 14.4, descGap: 6.4, descLines: 3, foot: 12.8, footGap: 8, mark: 20, markTop: 2.4, stars: 30 },
  big: { padX: 20.8, padY: 16, hex: 84, gap: 16, label: 12.8, to: 14.4, bandPad: 6.4, bandGap: 14.4, title: 25.6, desc: 16.8, descGap: 11.2, descLines: Infinity, foot: 14.4, footGap: 14.4, mark: 25.6, markTop: 4, stars: 60 },
};
const LINE = 1.5, TITLE_LINE = 1.25;
const BORDER = 1, SIDE = 4, RADIUS = 14, MARK_RIGHT = 9.6;

// ---- helpers ----

const n = (value) => String(Math.round(value * 100) / 100);
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
  // what XML can't hold at all
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '');
const tag = (name, attrs, ...children) => `<${name}${Object.entries(attrs).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${typeof v === 'number' ? n(v) : esc(v)}"`).join('')}>${children.flat().filter(Boolean).join('')}</${name}>`;
const mix = (a, share, b) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;

const graphemes = (text) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
const isLetters = (icon) => /^\p{L}{1,2}$/u.test(icon);

const stop = ([offset, color, opacity]) => tag('stop', { offset, 'stop-color': color, 'stop-opacity': opacity });
// A gradient at an angle across a box, the way CSS draws one.
function linear(id, degrees, { x, y, w, h }, stops) {
  const a = (degrees * Math.PI) / 180, half = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2;
  const cx = x + w / 2, cy = y + h / 2, dx = Math.sin(a) * half, dy = -Math.cos(a) * half;
  return tag('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy }, stops.map(stop));
}
// A soft ellipse around a point given in shares of the box, reaching its far corner.
function glow(id, fx, fy, { x, y, w, h }, stops) {
  const rx = Math.max(fx, 1 - fx) * w * Math.SQRT2, ry = Math.max(fy, 1 - fy) * h * Math.SQRT2;
  return tag('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx: 0, cy: 0, r: 1, gradientTransform: `translate(${n(x + fx * w)} ${n(y + fy * h)}) scale(${n(rx)} ${n(ry)})` }, stops.map(stop));
}
const hexagon = (cx, cy, w) => {
  const h = w * 1.1547;
  return [[0, -0.5], [0.5, -0.25], [0.5, 0.25], [0, 0.5], [-0.5, 0.25], [-0.5, -0.25]].map(([x, y]) => `${n(cx + x * w)},${n(cy + y * h)}`).join(' ');
};
// SVG has no gradient that goes around, so it is cut into thin slices.
function wheel(cx, cy, r, colors, slices = 72) {
  const at = (i) => { const a = (i / slices) * 2 * Math.PI; return `${n(cx + r * Math.sin(a))},${n(cy - r * Math.cos(a))}`; };
  return Array.from({ length: slices }, (_, i) => {
    const place = ((i + 0.5) / slices) * (colors.length - 1), from = Math.floor(place);
    // each slice reaches under the next one, so no seam shows
    return tag('polygon', { points: `${n(cx)},${n(cy)} ${at(i)} ${at(i + 1.6)}`, fill: mix(colors[from + 1], place - from, colors[from]) });
  });
}
// The same card always gets the same stars.
function random(seed) {
  let state = 2166136261;
  for (const c of seed) state = Math.imul(state ^ c.codePointAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- text ----

// Breaks text into lines no wider than `width`: between words, or inside one that doesn't fit a line by itself.
function wrap(text, width, font, measure) {
  const fits = (line) => measure(line.trimEnd(), font).width <= width;
  const lines = [];
  let line = '';
  for (const word of text.trim().replace(/\s+/g, ' ').match(/[^ -]*-+(?=[^ -])|[^ ]+ ?| /g) ?? []) {
    if (fits(line + word)) { line += word; continue; }
    if (line) lines.push(line.trimEnd());
    line = word;
    while (!fits(line)) {
      const parts = graphemes(line);
      let count = 1;
      while (count < parts.length && fits(parts.slice(0, count + 1).join(''))) count += 1;
      if (count >= parts.length) break;
      lines.push(parts.slice(0, count).join(''));
      line = parts.slice(count).join('');
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

function shorten(text, width, font, measure, always = false) {
  if (!always && measure(text, font).width <= width) return text;
  const parts = graphemes(text);
  while (parts.length && measure(`${parts.join('').trimEnd()}…`, font).width > width) parts.pop();
  return `${parts.join('').trimEnd()}…`;
}

// ---- the card ----

/**
 * Lays the card out and draws it.
 *   badge    a validated badge; `label` and `date` are its rarity and date in the reader's language
 *   width    in pixels; the height follows from the text, but is at least `minHeight`
 *   edit     leaves the texts out, for fields to sit in their places
 * Returns { svg, width, height, boxes }, where boxes says where every text went.
 */
export function drawCard(badge, { label, date = '', width = 412, minHeight = 0, size = 'small', dark = false, signed = false, edit = false, font = FONT, id = 'k', measure }) {
  const s = SIZES[size], [tier, tier2] = TIERS[badge.r], night = SKIES[badge.r];
  const { surface, text, muted } = night ? NIGHT : dark ? DARK : LIGHT;
  const left = SIDE + s.padX, right = width - BORDER - s.padX, inner = right - left;
  const boxes = {}, texts = [];

  // Where the letters stand in a line of the given height.
  const baseline = (f, line) => { const { ascent, descent } = measure('x', f); return (line - ascent - descent) / 2 + ascent; };
  const write = (content, x, y, f, fill, more = {}) => {
    if (!edit) texts.push(tag('text', { x, y, 'font-size': f.size, 'font-weight': f.weight, 'font-style': f.italic ? 'italic' : undefined, 'letter-spacing': f.spacing, fill, ...more }, Array.isArray(content) ? content : esc(content)));
  };
  const spaced = (content, f) => { const m = measure(content, f); return m.width + (f.spacing ?? 0) * graphemes(content).length; };

  // the band: the rarity, and who earned it
  const labelFont = { size: s.label, weight: 600, spacing: s.label * 0.08 }, toFont = { size: s.to, weight: 600, spacing: s.to * 0.02 };
  const caps = label.toLocaleUpperCase(), bandInk = badge.r === 'legendary' ? '#2a1606' : '#ffffff';
  const labelLine = s.label * LINE, toLine = badge.to || edit ? s.to * LINE : 0;
  const bandBase = Math.max(baseline(labelFont, labelLine), toLine && baseline(toFont, toLine));
  const bandH = s.bandPad * 2 + bandBase + Math.max(labelLine - baseline(labelFont, labelLine), toLine && toLine - baseline(toFont, toLine));
  write(caps, left, BORDER + s.bandPad + bandBase, labelFont, bandInk);
  const bandRight = signed ? width - BORDER - 38.4 : right, labelW = spaced(caps, labelFont);
  boxes.r = { x: left, y: BORDER + s.bandPad, w: labelW, h: labelLine };
  boxes.to = { x: left + labelW + 8, y: BORDER + s.bandPad, w: bandRight - left - labelW - 8, h: toLine };
  if (badge.to) {
    const fitting = (content, f) => ({ width: spaced(content, f) });
    const to = shorten(badge.to, boxes.to.w, toFont, fitting);
    write(to, bandRight - spaced(to, toFont), BORDER + s.bandPad + bandBase, toFont, bandInk);
  }

  // the emblem, with the title beside it
  const headY = BORDER + bandH + s.bandGap, hexH = s.hex * 1.1547;
  const titleFont = { size: s.title, weight: 700 }, titleLine = s.title * TITLE_LINE;
  const titleX = left + s.hex + s.gap, titles = wrap(badge.t, right - titleX, titleFont, measure);
  const titleH = titles.length * titleLine, headH = Math.max(hexH, titleH + 4);
  const titleY = headY + (headH - titleH - 4) / 2 + 1.6;
  titles.forEach((line, i) => write(line, titleX, titleY + i * titleLine + baseline(titleFont, titleLine), titleFont, text));
  boxes.t = { x: titleX, y: titleY, w: right - titleX, h: titleH };
  boxes.i = { x: left, y: headY, w: s.hex, h: hexH };

  // the description
  let y = headY + headH;
  if (badge.d || edit) {
    const descFont = { size: s.desc, weight: 400 }, descLine = s.desc * LINE;
    let lines = wrap(badge.d ?? '', inner, descFont, measure);
    if (lines.length > s.descLines) lines = [...lines.slice(0, s.descLines - 1), shorten(lines[s.descLines - 1], inner, descFont, measure, true)];
    y += s.descGap;
    lines.forEach((line, i) => write(line, left, y + i * descLine + baseline(descFont, descLine), descFont, muted));
    boxes.d = { x: left, y, w: inner, h: Math.max(1, lines.length) * descLine };
    y += boxes.d.h;
  }

  // the giver and the date sign it off at the bottom, the date on a line of its own when it doesn't fit
  const footFont = { size: s.foot, weight: 400 }, byFont = { ...footFont, italic: true }, footLine = s.foot * LINE;
  const names = badge.by ? wrap(`— ${badge.by}`, inner, byFont, measure) : [];
  const sign = names.map((name) => [name]);
  if (date) {
    const last = sign.at(-1);
    if (last && measure(last[0], byFont).width + measure(`, ${date}`, footFont).width <= inner) last[1] = `, ${date}`;
    else sign.push([undefined, date]);
  }
  const footH = sign.length && s.footGap + 1 + 6.4 + sign.length * footLine;
  const height = Math.ceil(Math.max(minHeight, y + footH + s.padY + BORDER) * 100) / 100;
  const ruleY = height - BORDER - s.padY - footH + s.footGap;
  sign.forEach(([name, rest], i) => {
    const top = ruleY + 1 + 6.4 + i * footLine, restW = rest ? measure(rest, footFont).width : 0, nameW = name ? measure(name, byFont).width : 0;
    const base = top + baseline(footFont, footLine);
    if (name) write(name, right - restW - nameW, base, byFont, text);
    // a space that starts a text is dropped, so its width is kept instead
    if (rest) write(rest, right - restW, base, footFont, muted);
    if (!i) boxes.by = { x: right - restW - nameW, y: top, w: nameW, h: footLine };
  });

  // ---- drawing ----

  const inside = { x: SIDE, y: BORDER, w: width - SIDE - BORDER, h: height - 2 * BORDER };
  const whole = { x: 0, y: 0, w: width, h: height };
  const ref = (name) => `url(#${id}-${name})`;
  const clear = ([color]) => [color, 0];
  const defs = [], back = [];
  const fillInside = (fill) => back.push(tag('path', { d: insidePath, fill }));
  // the corners inside a border that is thicker on the left
  const rx = RADIUS - SIDE, r = RADIUS - BORDER, x2 = width - BORDER, y2 = height - BORDER;
  const insidePath = `M${n(SIDE + rx)} ${BORDER}H${n(x2 - r)}A${r} ${r} 0 0 1 ${n(x2)} ${BORDER + r}V${n(y2 - r)}A${r} ${r} 0 0 1 ${n(x2 - r)} ${n(y2)}H${n(SIDE + rx)}A${rx} ${r} 0 0 1 ${SIDE} ${n(y2 - r)}V${BORDER + r}A${rx} ${r} 0 0 1 ${n(SIDE + rx)} ${BORDER}Z`;
  defs.push(tag('clipPath', { id: `${id}-inside` }, tag('path', { d: insidePath })));

  if (badge.r === 'unique') defs.push(linear(`${id}-edge`, 90, whole, [[0, '#d6283b'], [1, '#8a5cff']]));
  back.push(tag('rect', { class: 'card-edge', width, height, rx: RADIUS, fill: badge.r === 'unique' ? ref('edge') : tier }));
  if (night) {
    defs.push(
      linear(`${id}-night`, 180, inside, [[0, '#060512'], [0.6, '#110c28'], [1, night.horizon]]),
      glow(`${id}-low`, 0.5, 1.4, inside, [[0, ...night.low], [0.65, ...clear(night.low)]]),
      glow(`${id}-high`, 0.9, -0.3, inside, [[0, ...night.high], [0.6, ...clear(night.high)]]),
      tag('filter', { id: `${id}-haze`, x: -1, y: -1, width: 3, height: 3 }, tag('feGaussianBlur', { stdDeviation: 2 })));
    ['night', 'high', 'low'].forEach((name) => fillInside(ref(name)));
    const next = random(badge.t);
    const stars = Array.from({ length: s.stars }, (_, i) => {
      const d = next() < 0.85 ? 1 + next() * 1.5 : 2.5 + next() * 1.5;
      return { cx: SIDE + next() * inside.w, cy: BORDER + next() * inside.h, r: d / 2, fill: night.stars[i % night.stars.length], class: 'card-star', style: `--d:${n(1.5 + next() * 3)}s;--delay:${n(-next() * 4)}s` };
    });
    back.push(tag('g', { 'clip-path': ref('inside') },
      tag('g', { filter: ref('haze'), opacity: 0.8 }, stars.map(({ class: _, style, ...star }) => tag('circle', star))),
      stars.map((star) => tag('circle', star))));
  } else if (badge.r === 'rare' || badge.r === 'epic') {
    defs.push(linear(`${id}-wash`, 135, inside, [[0, mix(tier2, 0.22, surface)], [0.55, mix(tier, 0.08, surface)], [1, mix(tier2, 0.18, surface)]]));
    fillInside(ref('wash'));
  } else fillInside(surface);

  const band = { x: SIDE, y: BORDER, w: inside.w, h: bandH };
  if (badge.r === 'legendary') defs.push(linear(`${id}-band`, 90, band, [[0, tier], [1, tier2]]));
  if (badge.r === 'unique') defs.push(linear(`${id}-band`, 90, band, [[0, '#d6283b'], [1, '#8a5cff']]));
  back.push(tag('rect', { x: band.x, y: band.y, width: band.w, height: band.h, fill: night ? ref('band') : tier, 'clip-path': ref('inside') }));
  if (signed) back.push(tag('g', { class: 'card-mark', transform: `translate(${n(width - BORDER - MARK_RIGHT - s.mark)} ${n(BORDER + s.markTop)}) scale(${n(s.mark / 48 * 100) / 100})`, fill: bandInk, 'fill-rule': 'evenodd', opacity: 0.9 }, LOGO_PATHS.map((d) => tag('path', { d }))));

  // the hexagon
  const cx = left + s.hex / 2, cy = headY + headH / 2, coreW = s.hex * 0.84, coreH = hexH * 0.84;
  const hexBox = { x: left, y: cy - hexH / 2, w: s.hex, h: hexH };
  defs.push(tag('radialGradient', { id: `${id}-core`, gradientUnits: 'userSpaceOnUse', cx, cy: cy - coreH * 0.15, r: Math.hypot(coreW / 2, coreH * 0.65) }, [[0, mix(tier, 0.35, '#2a2438')], [0.8, '#15121d']].map(stop)),
    tag('clipPath', { id: `${id}-hex` }, tag('polygon', { points: hexagon(cx, cy, s.hex) })),
    tag('filter', { id: `${id}-shade`, x: -0.5, y: -0.5, width: 2, height: 2 }, tag('feDropShadow', { dx: 0, dy: 2, stdDeviation: 3, 'flood-opacity': 0.35 })));
  const core = tag('polygon', { points: hexagon(cx, cy, coreW), fill: ref('core') });
  if (badge.r === 'unique') back.push(tag('g', { 'clip-path': ref('hex') }, tag('g', { class: 'card-wheel' }, wheel(cx, cy, hexH, ['#d6283b', '#ffd75e', '#ff6b9a', '#8a5cff', '#d6283b']))), core);
  else {
    defs.push(linear(`${id}-rim`, 150, hexBox, [[0, tier2], [0.6, tier]]));
    back.push(tag('polygon', { points: hexagon(cx, cy, s.hex), fill: ref('rim') }), core);
  }
  // letters are drawn larger than two emoji, and one emoji larger still
  const icon = badge.i || '🏆', [share, spacing] = isLetters(icon) ? [0.34, 0.02] : graphemes(icon).length > 1 ? [0.3, -0.04] : [0.42, 0];
  const iconFont = { size: s.hex * share, weight: 700, spacing: s.hex * share * spacing || undefined };
  back.push(tag('text', { x: cx - spaced(icon, iconFont) / 2, y: cy - iconFont.size / 2 + baseline(iconFont, iconFont.size), 'font-size': iconFont.size, 'font-weight': 700, 'letter-spacing': iconFont.spacing, fill: '#ffffff', filter: ref('shade') }, esc(icon)));

  if (footH) back.push(tag('rect', { x: left, y: ruleY, width: inner, height: 1, fill: tier, opacity: 0.22 }));

  const svg = tag('svg', { xmlns: 'http://www.w3.org/2000/svg', width, height, viewBox: `0 0 ${n(width)} ${n(height)}`, 'font-family': font, 'text-rendering': 'geometricPrecision' },
    tag('defs', {}, defs), back, texts);
  return { svg, width, height, boxes };
}

/** Text widths as this browser draws them. */
export function canvasMeasure(font = FONT) {
  const context = document.createElement('canvas').getContext('2d');
  context.textRendering = 'geometricPrecision';
  return (text, { size, weight, italic }) => {
    context.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
    const m = context.measureText(text);
    return { width: m.width, ascent: m.fontBoundingBoxAscent, descent: m.fontBoundingBoxDescent };
  };
}
