// The site in Chromium, for the browser tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
export const shots = process.env.SHOTS;

const serve = (folder) => createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(new URL(`../${folder}/`, import.meta.url).pathname, path.endsWith('/') ? `${path}index.html` : path));
    res.writeHead(200, { 'content-type': types[extname(path) || '.html'] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const servers = ['dist', 'dist-preview'].map(serve);
// the site, and a preview of a branch
export const [home, preview] = servers.map((server) => `http://localhost:${server.address().port}/`);

const browser = await chromium.launch();
// what went wrong in any page
export const errors = [];
export async function page(url, options = {}) {
  const p = await (await browser.newContext({ deviceScaleFactor: 2, ...options })).newPage();
  p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${url}: ${m.text()}`));
  p.setDefaultTimeout(8000);
  await p.goto(url);
  return p;
}

export const clipboard = { permissions: ['clipboard-read', 'clipboard-write'] };

export async function stop() {
  await browser.close();
  servers.forEach((server) => server.close());
}
