#!/usr/bin/env node
// Make badge links from the command line, and sign the ones only the key owner may grant.
//
//   node tools/kudos.mjs keygen <private-key-file>
//   node tools/kudos.mjs link <badge.json> [--key <private-key-file>]
//
// badge.json uses the link format's keys: {"t": "Title", "d": "...", "i": "🏆", "r": "unique", "to": "...", "by": "...", "on": "2026-12-13"}
// With --key, the badge is signed with the first key in src/config.js, which must match the private key.

import { readFile, writeFile } from 'node:fs/promises';
import config from '../src/config.js';
import { encode, sign, open, toB64url } from '../src/codec.js';

const [command, file, ...rest] = process.argv.slice(2);

function usage() {
  console.error('usage: kudos.mjs keygen <private-key-file>\n       kudos.mjs link <badge.json> [--key <private-key-file>]');
  process.exit(2);
}

async function loadPrivateKey(path) {
  const pem = await readFile(path, 'utf8');
  const der = Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64');
  return crypto.subtle.importKey('pkcs8', der, { name: 'Ed25519' }, false, ['sign']);
}

if (command === 'keygen' && file) {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
  const pem = `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
  await writeFile(file, pem, { mode: 0o600, flag: 'wx' });
  const pub = toB64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  console.log(`Private key saved to ${file}. Keep it secret and back it up.`);
  console.log(`Add this to keys in src/config.js:\n  { id: 'CHOOSE-AN-ID', owner: 'YOUR-NAME', publicKey: '${pub}' },`);
} else if (command === 'link' && file) {
  const badge = JSON.parse(await readFile(file, 'utf8'));
  let fragment;
  const keyIndex = rest.indexOf('--key');
  if (keyIndex !== -1) {
    const key = config.keys[0];
    if (!key) {
      console.error('src/config.js has no public key to sign with. Run keygen and add the key first.');
      process.exit(1);
    }
    fragment = await sign(await encode({ ...badge, k: key.id }), await loadPrivateKey(rest[keyIndex + 1]));
  } else {
    fragment = await encode(badge);
  }
  await open(fragment, config.keys); // fails loudly if the key doesn't match config
  console.log(`${config.baseUrl}#${fragment}`);
} else {
  usage();
}
