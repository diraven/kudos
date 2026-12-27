// Answers what isn't a file of the site: /api/v/<id> (sync) and unknown addresses.
//   GET /api/v/<id>?have=<version>   200 with the encrypted collection, 204 if that version is still the latest, or 404
//   PUT /api/v/<id>                  saves one over the version in X-Version (0 for a new collection), or answers 409.
//                                    With X-Last, nothing can be saved there again
// Both answer with the version in X-Version. A refusal says why in X-Why (new, busy, day, full) and when to ask again in Retry-After.

import { cleanUp, read, save } from './store.js';
import { MAX_BYTES } from '../src/secret.js';

const refuse = (status, why, retryAfter) => new Response(null, { status, headers: { ...(why && { 'x-why': why }), ...(retryAfter && { 'retry-after': String(retryAfter) }) } });
const found = (version, data = null, status = 200) => new Response(data, { status, headers: { 'x-version': String(version), 'cache-control': 'no-store', 'content-type': 'application/octet-stream' } });

// One home connection: an IPv4 address, or the /64 that an IPv6 one can change its address within.
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::').map((part) => part.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':');
}

async function get(id, url, env) {
  const row = await read(env.DB, id, Number(url.searchParams.get('have')));
  if (!row) return refuse(404);
  return row.data ? found(row.version, new Uint8Array(row.data)) : found(row.version, null, 204);
}

async function put(id, request, env) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1];
  const expect = request.headers.get('x-version');
  const size = request.headers.get('content-length');
  if (!token || !/^\d{1,9}$/.test(expect ?? '') || !(size > 0)) return refuse(400);
  if (size > MAX_BYTES) return refuse(413, 'full');
  const from = network(request.headers.get('cf-connecting-ip') ?? '');
  // new collections are counted per network, saves per collection, so people who share an address don't slow each other down
  const { success } = await env.SAVES.limit({ key: expect === '0' ? `new ${from}` : id });
  if (!success) return refuse(429, 'busy', 60);
  const result = await save(env.DB, { id, token, expect: Number(expect), data: await request.arrayBuffer(), from, last: request.headers.has('x-last') });
  return result.version ? found(result.version) : refuse(result.status, result.why, result.retryAfter);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const id = url.pathname.match(/^\/api\/v\/([\w-]{22})$/)?.[1];
    if (!id) return new Response('Not found', { status: 404 });
    if (request.method === 'GET') return get(id, url, env);
    if (request.method === 'PUT') return put(id, request, env);
    return refuse(405);
  },
  scheduled(event, env) {
    return cleanUp(env.DB);
  },
};
