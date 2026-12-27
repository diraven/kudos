// The owner's private key in this browser, for changing kudos they signed. It is kept so that the browser signs with
// it but never gives it out again, and only here: not in the collection, so neither in a backup nor on other devices.

import { fromB64url, importPublicKey, sign } from './codec.js';
import config from './config.js';

const NAME = 'signer';

async function store(mode, run) {
  const wait = (request) => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });
  const opening = indexedDB.open('kudos', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('keys');
  const db = await wait(opening);
  try { return await wait(run(db.transaction('keys', mode).objectStore('keys'))); } finally { db.close(); }
}

// A signer is { id, owner, privateKey }, the key's id and owner being as in config.js.
const signerOf = (id, privateKey) => {
  const key = config.keys.find((one) => one.id === id);
  return key ? { id, owner: key.owner, privateKey } : null;
};

// Resolves with null when there is no key here, or no storage for one.
export async function loadSigner() {
  try {
    const { id, privateKey } = await store('readonly', (keys) => keys.get(NAME));
    return signerOf(id, privateKey);
  } catch {
    return null;
  }
}

// pem: the text of a private key file, as tools/kudos.mjs makes it. Rejects for anything but the key of a known signer.
export async function importSigner(pem) {
  const der = fromB64url(pem.replace(/-----[^-]+-----|[\s=]/g, '').replace(/\+/g, '-').replace(/\//g, '_'));
  const privateKey = await crypto.subtle.importKey('pkcs8', der, { name: 'Ed25519' }, false, ['sign']);
  const probe = 'which key is it?';
  const signature = fromB64url((await sign(probe, privateKey)).split('.').pop());
  for (const { id, publicKey } of config.keys) {
    if (!await crypto.subtle.verify({ name: 'Ed25519' }, await importPublicKey(publicKey), signature, new TextEncoder().encode(probe))) continue;
    await store('readwrite', (keys) => keys.put({ id, privateKey }, NAME));
    return signerOf(id, privateKey);
  }
  throw new Error('Not a known key');
}

export const forgetSigner = () => store('readwrite', (keys) => keys.delete(NAME));
