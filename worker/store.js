// Sync's database: encrypted collections, and the counts that keep anyone from using it all up.

import limits from './limits.js';

const today = () => new Date().toISOString().slice(0, 10);
const monthsAgo = (n) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };
const untilTomorrow = () => 86400 - Math.floor(Date.now() / 1000) % 86400;

async function hash(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// { version, data }, without the data when it's the version the device already has.
export async function read(db, id, have) {
  const row = await db.prepare('SELECT version, opened, CASE WHEN version = ? THEN NULL ELSE data END AS data FROM collections WHERE id = ?').bind(have, id).first();
  const month = monthsAgo(0);
  if (row && row.opened !== month) await db.prepare('UPDATE collections SET opened = ? WHERE id = ?').bind(month, id).run();
  return row;
}

async function startDay(db, day) {
  await db.prepare('INSERT INTO days (day, salt) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(day, crypto.randomUUID()).run();
  return db.prepare('SELECT * FROM days WHERE day = ?').bind(day).first();
}

// Resolves with the new { version }, or with why not: { status, why, retryAfter }.
// last: nobody can save there again, whatever token they have.
export async function save(db, { id, token, expect, data, from, last }) {
  const day = today();
  const total = await db.prepare('SELECT * FROM days WHERE day = ?').bind(day).first() ?? await startDay(db, day);
  // salted with a value that is deleted with the day, so nobody can work the address out later
  const network = await hash(`${total.salt} ${from}`);
  const [{ results: [now] }, { results: [near] }] = await db.batch([
    db.prepare('SELECT token, version, size, day, saves FROM collections WHERE id = ?').bind(id),
    db.prepare('SELECT created, saves FROM networks WHERE day = ? AND network = ?').bind(day, network),
  ]);
  const tokenHash = await hash(token);
  if ((now?.version ?? 0) !== expect) return { status: 409 };
  if (now && now.token !== tokenHash) return { status: 403 };

  const tomorrow = (status, why) => ({ status, why, retryAfter: untilTomorrow() });
  const grown = data.byteLength - (now?.size ?? 0);
  if ((now?.day === day && now.saves >= limits.saves) || near?.saves >= limits.savesPerNetwork) return tomorrow(429, 'busy');
  if (!now && near?.created >= limits.newPerNetwork) return tomorrow(429, 'new');
  if (total.saves >= limits.siteSaves || (grown > 0 && total.bytes + grown > limits.siteBytes) || (!now && total.created >= limits.siteNew)) return tomorrow(503, 'day');

  // One transaction. The first statement does nothing if another device saved since the check above, and
  // each one after it only counts if the one before it changed something.
  const kept = last ? '' : tokenHash;
  const created = now ? 0 : 1;
  const [{ results: [saved] }] = await db.batch([
    now
      ? db.prepare('UPDATE collections SET token = ?7, version = version + 1, day = ?1, saves = CASE day WHEN ?1 THEN saves + 1 ELSE 1 END, opened = ?2, size = ?3, data = ?4 WHERE id = ?5 AND version = ?6 RETURNING version')
        .bind(day, day.slice(0, 7), data.byteLength, data, id, expect, kept)
      : db.prepare('INSERT INTO collections (id, token, version, day, saves, opened, size, data) VALUES (?, ?, 1, ?, 1, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING version')
        .bind(id, kept, day, day.slice(0, 7), data.byteLength, data),
    db.prepare('UPDATE days SET saves = saves + 1, created = created + ?, bytes = bytes + ? WHERE day = ? AND changes() > 0').bind(created, grown, day),
    db.prepare('INSERT INTO networks (day, network, created, saves) SELECT ?, ?, ?, 1 WHERE changes() > 0 ON CONFLICT DO UPDATE SET created = created + excluded.created, saves = saves + 1').bind(day, network, created),
  ]);
  return saved ?? { status: 409 };
}

// Every night: yesterday's counts and addresses, and collections nobody has opened in a long time.
export async function cleanUp(db) {
  await db.batch([
    db.prepare('DELETE FROM days WHERE day < ?').bind(today()),
    db.prepare('DELETE FROM networks WHERE day < ?').bind(today()),
    db.prepare('DELETE FROM collections WHERE opened < ?').bind(monthsAgo(limits.keepMonths)),
  ]);
}
