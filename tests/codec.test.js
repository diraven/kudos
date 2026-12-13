import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, open, sign, toB64url, BadgeError } from '../src/codec.js';

const base = { t: 'First Steps', d: 'Make a badge.', i: '🏆', r: 'epic', to: 'Ana', by: 'Max', on: '2026-12-13' };

async function keypair(id = 'test') {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const publicKey = toB64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  return { privateKey: pair.privateKey, entry: { id, owner: 'tester', publicKey } };
}

test('round-trips a badge', async () => {
  const fragment = await encode(base);
  assert.match(fragment, /^1\.[A-Za-z0-9_-]+$/);
  const { badge, issuer } = await open(`#${fragment}`, []);
  assert.deepEqual(badge, base);
  assert.equal(issuer, null);
});

test('defaults to common and drops unknown or empty fields', async () => {
  const { badge } = await decode(await encode({ t: '  Hi  ', d: '', x: 'nope' }));
  assert.deepEqual(badge, { t: 'Hi', r: 'common' });
});

test('rejects bad input', async () => {
  for (const bad of [{}, { t: 'x'.repeat(61) }, { t: 'a', r: 'mythic' }, { t: 'a', i: '🏆🏆🏆' }, { t: 'a', on: '2026-13' }, { t: 7 }]) {
    await assert.rejects(encode(bad), BadgeError, JSON.stringify(bad));
  }
});

test('counts emoji as single characters', async () => {
  await encode({ t: '👩‍👩‍👧'.repeat(60), i: '🏳️‍🌈' });
});

test('rejects broken links', async () => {
  for (const bad of ['', '1', '2.abc', '1.!!!', '1.AAAA', '1.a.b.c', `1.${'A'.repeat(9000)}`]) {
    await assert.rejects(decode(bad), BadgeError, bad);
  }
});

test('refuses decompression bombs', async () => {
  const huge = new TextEncoder().encode(JSON.stringify({ t: 'a', d: ' '.repeat(100000) }));
  const packed = new Uint8Array(await new Response(new Blob([huge]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  await assert.rejects(decode(`1.${toB64url(packed)}`), /too big/);
});

test('unique needs a valid signature', async () => {
  const { privateKey, entry } = await keypair();
  const unsigned = await encode({ t: 'Only Me', r: 'unique', k: 'test' });
  await assert.rejects(open(unsigned, [entry]), /isn't signed/);

  const signed = await sign(unsigned, privateKey);
  const { badge, issuer } = await open(signed, [entry]);
  assert.equal(badge.r, 'unique');
  assert.equal(issuer, 'tester');
});

test('rejects tampered, unknown-key and wrong-key signatures', async () => {
  const mine = await keypair();
  const theirs = await keypair();
  const signed = await sign(await encode({ t: 'Only Me', r: 'unique', k: 'test' }), mine.privateKey);
  const sig = signed.split('.')[2];

  const other = await encode({ t: 'Fake', r: 'unique', k: 'test' });
  await assert.rejects(open(`${other}.${sig}`, [mine.entry]), /doesn't match/);
  await assert.rejects(open(signed, []), /doesn't know/);
  await assert.rejects(open(signed, [theirs.entry]), /doesn't match/);
});

test('a signature on an ordinary tier names the issuer', async () => {
  const { privateKey, entry } = await keypair();
  const signed = await sign(await encode({ t: 'Vouched', r: 'rare', k: 'test' }), privateKey);
  assert.equal((await open(signed, [entry])).issuer, 'tester');
});
