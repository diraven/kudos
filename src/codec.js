// Link format: "<version>.<data>[.<signature>]"
//   data      = base64url(deflate-raw(JSON badge))
//   signature = base64url(Ed25519 signature over the UTF-8 bytes of "<version>.<data>")
// The whole thing goes in the URL fragment, so it never reaches the server.

export const VERSION = '1';
export const TIERS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique'];
export const SIGNED_ONLY = new Set(['unique']);

const MAX_LINK = 8000; // characters in the fragment
const MAX_JSON = 4096; // bytes after decompression
const LIMITS = { t: 60, d: 200, to: 40, by: 40 };
const DATE = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
const KEY_ID = /^[a-z0-9-]{1,16}$/;

// code names the problem for translation (see i18n.js); the message stays English for logs and tools.
export class BadgeError extends Error {
  constructor(code, message, params = {}) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

// ---- base64url ----

export function toB64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(str) {
  if (!/^[A-Za-z0-9_-]*$/.test(str)) throw new BadgeError('broken_link', 'Broken link.');
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

// ---- compression ----

async function pipe(bytes, stream, cap = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > cap) {
      reader.cancel();
      throw new BadgeError('too_big', 'This badge is too big.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

const deflate = (bytes) => pipe(bytes, new CompressionStream('deflate-raw'));
const inflate = (bytes) => pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON);

// ---- validation ----

function graphemes(str) {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(str)].length;
}

// Returns a clean badge with only known fields, or throws BadgeError.
export function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadgeError('broken_badge', 'Broken badge.');
  const badge = {};
  for (const key of ['t', 'd', 'i', 'r', 'to', 'by', 'on', 'k']) {
    const value = input[key];
    if (value === undefined || value === '') continue;
    if (typeof value !== 'string') throw new BadgeError('not_text', `Field "${key}" must be text.`, { field: key });
    badge[key] = value.trim();
    if (badge[key] === '') delete badge[key];
  }
  if (!badge.t) throw new BadgeError('no_title', 'The badge needs a title.');
  for (const [key, max] of Object.entries(LIMITS)) {
    if (badge[key] && graphemes(badge[key]) > max) throw new BadgeError('too_long', `Field "${key}" is longer than ${max} characters.`, { field: key, max });
  }
  if (badge.i && (graphemes(badge.i) > 2 || badge.i.length > 24)) throw new BadgeError('bad_icon', 'The icon is one emoji or up to two letters.');
  badge.r ??= 'common';
  if (!TIERS.includes(badge.r)) throw new BadgeError('bad_tier', `Unknown tier "${badge.r}".`, { tier: badge.r });
  if (badge.on && !DATE.test(badge.on)) throw new BadgeError('bad_date', 'The date must look like 2026, 2026-12 or 2026-12-13.');
  if (badge.k && !KEY_ID.test(badge.k)) throw new BadgeError('bad_key_id', 'Broken key id.');
  return badge;
}

// ---- encode / decode ----

export async function encode(input) {
  const badge = validate(input);
  if (badge.r === 'common') delete badge.r; // the default; keeps links short
  const json = new TextEncoder().encode(JSON.stringify(badge));
  return `${VERSION}.${toB64url(await deflate(json))}`;
}

// Parses a fragment (with or without "#"). Returns { badge, payload, signature }.
export async function decode(fragment) {
  const link = fragment.replace(/^#/, '');
  if (link.length > MAX_LINK) throw new BadgeError('link_too_long', 'This link is too long.');
  const parts = link.split('.');
  if (parts.length < 2 || parts.length > 3) throw new BadgeError('broken_link', 'Broken link.');
  const [version, data, sig] = parts;
  if (version !== VERSION) throw new BadgeError('newer_version', 'This badge was made by a newer version of kudos.');
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await inflate(fromB64url(data))));
  } catch (e) {
    if (e instanceof BadgeError) throw e;
    throw new BadgeError('broken_link', 'Broken link.');
  }
  return { badge: validate(parsed), payload: `${version}.${data}`, signature: sig ? fromB64url(sig) : null };
}

// ---- signatures ----

export async function importPublicKey(b64url) {
  return crypto.subtle.importKey('raw', fromB64url(b64url), { name: 'Ed25519' }, false, ['verify']);
}

export async function sign(payload, privateKey) {
  const sig = await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, new TextEncoder().encode(payload));
  return `${payload}.${toB64url(new Uint8Array(sig))}`;
}

// keys: [{ id, owner, publicKey }]. Returns { badge, issuer } where issuer is
// the key owner for a valid signature, or null for an unsigned badge.
export async function open(fragment, keys) {
  const { badge, payload, signature } = await decode(fragment);
  if (!signature) {
    if (SIGNED_ONLY.has(badge.r)) throw new BadgeError('unsigned', `This ${badge.r} badge isn't signed, so it isn't real.`, { tier: badge.r });
    return { badge, issuer: null };
  }
  const key = keys.find((k) => k.id === badge.k);
  if (!key) throw new BadgeError('unknown_key', "This badge is signed with a key kudos doesn't know.");
  if (!globalThis.crypto?.subtle) throw new BadgeError('no_crypto', "This browser can't check signatures yet. Try an up-to-date Chrome, Firefox or Safari.");
  let ok = false;
  try {
    ok = await crypto.subtle.verify({ name: 'Ed25519' }, await importPublicKey(key.publicKey), signature, new TextEncoder().encode(payload));
  } catch (e) {
    if (e?.name === 'NotSupportedError') throw new BadgeError('no_crypto', "This browser can't check signatures yet. Try an up-to-date Chrome, Firefox or Safari.");
  }
  if (!ok) throw new BadgeError('bad_signature', 'Achievement signature is not verified.');
  return { badge, issuer: key.owner };
}
