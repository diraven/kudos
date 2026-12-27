// The site as Cloudflare runs it, with an empty sync database of its own.
import { createTestHarness } from 'wrangler';

export async function serve() {
  const server = createTestHarness({ workers: [{ configPath: new URL('../wrangler.jsonc', import.meta.url).pathname }] });
  const { url } = await server.listen();
  const worker = server.getWorker();
  await worker.applyD1Migrations('DB');
  const { DB } = await worker.getEnv();
  return { url, worker, db: DB, close: () => server.close() };
}
