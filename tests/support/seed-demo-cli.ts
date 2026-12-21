import { getPlatformProxy } from 'wrangler';
import { createDb } from '../../src/db/client.js';
import { assertDemoSeedAllowed, seedDemo } from './seed-demo.js';

assertDemoSeedAllowed();

const proxy = await getPlatformProxy<{ DB: D1Database }>({
  configPath: 'wrangler.toml',
  persist: process.env.TOVENA_PERSIST_TO ? { path: process.env.TOVENA_PERSIST_TO } : true,
});

try {
  const db = createDb(proxy.env.DB);
  const result = await seedDemo(db);
  process.stdout.write(
    `Negócio de demonstração criado (${result.tenantSlug}).\n  e-mail: ${result.email}\n  senha:  ${result.password}\n`,
  );
} finally {
  await proxy.dispose();
}
