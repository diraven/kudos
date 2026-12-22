// Runs the site the way Cloudflare serves it: the site's files are there, the rest of the repo isn't.
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker } from 'wrangler';

const root = new URL('..', import.meta.url).pathname;
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const isSite = (path) => path === 'index.html' || /^(assets|emoji|src)\//.test(path);

let worker;
before(async () => {
  worker = await unstable_startWorker({ config: `${root}wrangler.jsonc`, dev: { server: { port: 0 }, inspector: false, logLevel: 'error' } });
  await worker.ready;
});
after(() => worker?.dispose());
const get = (path) => worker.fetch(`http://localhost/${path}`, { redirect: 'manual' });

test('serves every file of the site, unchanged, to any origin', async () => {
  for (const path of tracked.filter(isSite)) {
    const response = await get(path.replace(/index\.html$/, ''));
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('access-control-allow-origin'), '*', path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(root + path), path);
  }
});

test('serves nothing else from the repo', async () => {
  const others = tracked.filter((path) => !isSite(path));
  assert.ok(others.includes('tools/kudos.mjs'));
  for (const path of [...others, '_headers', '.assetsignore', 'wrangler.jsonc', 'worker/index.js', '.git/config', '.git/HEAD', 'node_modules/wrangler/package.json']) {
    assert.equal((await get(path)).status, 404, path);
  }
});

test('/emoji goes to /emoji/, and /api/ has nothing yet', async () => {
  const emoji = await get('emoji');
  assert.equal(emoji.status, 307);
  assert.equal(new URL(emoji.headers.get('location'), 'http://localhost').pathname, '/emoji/');
  assert.equal((await get('api/v/x')).status, 404);
});
