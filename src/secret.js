// Sync without accounts: everything comes from one 32-byte secret that never leaves the user's devices.
//   storage ID  = where the server keeps the data
//   write token = proves we may overwrite it (the server keeps only its hash)
//   AES-GCM key = encrypts the data before it is sent; the server never sees it
// The secret can be written as a pairing link or as 24 words.

import { toB64url, fromB64url } from './codec.js';

// The most one collection may take on the server, encrypted: about 1,000 ordinary kudos. The server (worker/) uses this too.
export const MAX_BYTES = 256 * 1024;

const utf8 = new TextEncoder();
const sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));

export const newSecret = () => toB64url(crypto.getRandomValues(new Uint8Array(32)));

export async function derive(secret) {
  const base = await crypto.subtle.importKey('raw', fromB64url(secret), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const how = (use) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: utf8.encode(`kudos-sync-1 ${use}`) });
  const bits = async (use, n) => toB64url(new Uint8Array(await crypto.subtle.deriveBits(how(use), base, n)));
  return {
    id: await bits('id', 128),
    token: await bits('write', 256),
    key: await crypto.subtle.deriveKey(how('encrypt'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
  };
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// Packed before it is encrypted: encrypted data no longer gets smaller.
export async function seal(data, key) {
  const packed = await through(utf8.encode(JSON.stringify(data)), new CompressionStream('deflate-raw'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, packed));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return out;
}

export async function unseal(bytes, key) {
  const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(await through(new Uint8Array(body), new DecompressionStream('deflate-raw'))));
}

// ---- the secret as 24 words (BIP39: 256 bits plus an 8-bit checksum, 11 bits a word) ----

// only needed on this one screen, so not loaded with the page
const words = async () => (await import('./words.js')).wordlist;
const bits = (bytes) => [...bytes].map((b) => b.toString(2).padStart(8, '0')).join('');

export async function toWords(secret) {
  const bytes = fromB64url(secret);
  const wordlist = await words();
  const all = bits(bytes) + bits((await sha256(bytes)).slice(0, 1));
  return all.match(/.{11}/g).map((n) => wordlist[parseInt(n, 2)]);
}

// Reads whatever the user pastes: the pairing link, or the 24 words. Returns the secret, or null.
export async function readPairing(text) {
  const link = text.trim().match(/#?pair\.([A-Za-z0-9_-]{43})$/);
  if (link) return fromB64url(link[1]).length === 32 ? link[1] : null;
  const wordlist = await words();
  const at = text.toLowerCase().split(/[^a-z]+/).filter(Boolean).map((word) => wordlist.indexOf(word));
  if (at.length !== 24 || at.includes(-1)) return null;
  const all = at.map((n) => n.toString(2).padStart(11, '0')).join('');
  const bytes = Uint8Array.from(all.slice(0, 256).match(/.{8}/g), (b) => parseInt(b, 2));
  return bits((await sha256(bytes)).slice(0, 1)) === all.slice(256) ? toB64url(bytes) : null;
}
