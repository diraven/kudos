// Runs the site the way Cloudflare serves it: the site's files are there, the rest of the repo isn't.
import { execFileSync } from 'node:child_process';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker } from 'wrangler';

const root = new URL('..', import.meta.url).pathname;
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const built = async (path) => (await readdir(root + path, { recursive: true, withFileTypes: true })).filter((file) => file.isFile()).map((file) => relative(root + path, join(file.parentPath, file.name)));

// Files that a deploy from a working copy could have in the folder that is served.
const strays = ['dist/hosting-test.pem', 'dist/.hosting-test'];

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
  for (const path of (await built('dist/')).filter((path) => !/^[._]|\.pem$/.test(path))) {
    const response = await get(path.replace(/index\.html$/, ''));
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('access-control-allow-origin'), '*', path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(`${root}dist/${path}`), path);
  }
});

test('serves the SDK as it is in the repo, with every file it reaches', async () => {
  const seen = new Set();
  const follow = async (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const source = await (await get(path)).text();
    assert.equal(source, await readFile(root + path, 'utf8'), path);
    for (const [, next] of source.matchAll(/(?:from |new URL\()'\.\/([^']+)'/g)) await follow(`src/${next}`);
  };
  await follow('src/sdk.js');
  assert.deepEqual([...seen].sort(), (await built('dist/src/')).map((path) => `src/${path}`).sort());
});

test('serves nothing else from the folder', async () => {
  const others = tracked.filter((path) => !path.startsWith('public/') && !/^(index|emoji\/index)\.html$/.test(path) && !strays.includes(path));
  assert.ok(others.includes('tools/kudos.mjs'));
  const site = new Set((await built('dist/')));
  for (const path of [...others.filter((path) => !site.has(path)), 'hosting-test.pem', '.hosting-test', '.git/config', '.git/HEAD', 'node_modules/wrangler/package.json']) {
    assert.equal((await get(path)).status, 404, path);
  }
});

test('trusts only the owner’s key', async () => {
  const { key } = JSON.parse(await readFile(`${root}tests/fixture.json`, 'utf8'));
  for (const path of (await built('dist/')).filter((path) => path.endsWith('.js'))) {
    assert.ok(!(await readFile(`${root}dist/${path}`, 'utf8')).includes(key.id), path);
  }
});

test('/emoji goes to /emoji/, and /api/ has nothing but sync', async () => {
  const emoji = await get('emoji');
  assert.equal(emoji.status, 307);
  assert.equal(new URL(emoji.headers.get('location'), 'http://localhost').pathname, '/emoji/');
  assert.equal((await get('api/v/x')).status, 404);
});
