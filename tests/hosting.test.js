// Runs the site the way Cloudflare serves it: the site's files are there, the rest of the repo isn't.
import { execFileSync } from 'node:child_process';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker } from 'wrangler';

const root = new URL('..', import.meta.url).pathname;
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const isSite = (path) => path === 'index.html' || /^(assets|emoji|src)\//.test(path);

// Files git wouldn't show, in a folder that is served: a deploy from a working copy uploads what is on disk.
const strays = ['src/hosting-test.pem', 'src/.hosting-test'];

let worker;
before(async () => {
  await Promise.all(strays.map((path) => writeFile(root + path, 'private')));
  worker = await unstable_startWorker({ config: `${root}wrangler.jsonc`, dev: { server: { port: 0 }, inspector: false, logLevel: 'error' } });
  await worker.ready;
});
after(async () => {
  await Promise.all(strays.map((path) => rm(root + path, { force: true })));
  await worker?.dispose();
});
const get = (path) => worker.fetch(`http://localhost/${path}`, { redirect: 'manual' });

test('serves every file of the site, unchanged, to any origin', async () => {
  for (const path of tracked.filter(isSite)) {
    const response = await get(path.replace(/index\.html$/, ''));
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('access-control-allow-origin'), '*', path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(root + path), path);
  }
});

test('serves nothing else from the folder', async () => {
  const others = tracked.filter((path) => !isSite(path));
  assert.ok(others.includes('tools/kudos.mjs'));
  for (const path of [...others, ...strays, '.git/config', '.git/HEAD', 'node_modules/wrangler/package.json']) {
    assert.equal((await get(path)).status, 404, path);
  }
});

test('/emoji goes to /emoji/, and /api/ has nothing but sync', async () => {
  const emoji = await get('emoji');
  assert.equal(emoji.status, 307);
  assert.equal(new URL(emoji.headers.get('location'), 'http://localhost').pathname, '/emoji/');
  assert.equal((await get('api/v/x')).status, 404);
});
