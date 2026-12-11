import { getPlatformProxy } from 'wrangler';
import { createDb } from '../src/db/client.js';
import { seedDemo } from '../src/seed/demo.js';

const proxy = await getPlatformProxy<{ DB: D1Database }>({
  configPath: 'wrangler.toml',
  persist: process.env.PRONTO_PERSIST_TO ? { path: process.env.PRONTO_PERSIST_TO } : true,
});

try {
  const db = createDb(proxy.env.DB);
  const result = await seedDemo(db);
  process.stdout.write(
    `Negócio de demonstração pronto (${result.tenantSlug}).\n  e-mail: ${result.email}\n  senha:  ${result.password}\n`,
  );
} finally {
  await proxy.dispose();
}
