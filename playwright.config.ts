import { defineConfig, devices } from '@playwright/test';

const PORT = 18791;
const PROVIDER_PORT = 18792;
const VARS = [
  `APP_URL:http://127.0.0.1:${PORT}`,
  'SESSION_SECRET:e2e-session-secret-tovena',
  'WAHA_WEBHOOK_SECRET:e2e-waha-secret',
  'META_APP_SECRET:e2e-meta-secret',
  'TELEGRAM_WEBHOOK_SECRET:e2e-tg-secret',
  'INSTAGRAM_APP_SECRET:e2e-ig-secret',
  'STRIPE_WEBHOOK_SECRET:e2e-stripe-secret',
  'MERCADOPAGO_WEBHOOK_SECRET:e2e-mp-secret',
  'MERCADOPAGO_ACCESS_TOKEN:e2e-mp-token',
  `MERCADOPAGO_API_BASE:http://127.0.0.1:${PROVIDER_PORT}`,
]
  .map((v) => `--var ${v}`)
  .join(' ');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node e2e/support/fake-mercadopago-server.mjs',
      url: `http://127.0.0.1:${PROVIDER_PORT}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npm run e2e:prepare && npx wrangler dev --local --port ${PORT} --persist-to .wrangler/e2e ${VARS}`,
      url: `http://127.0.0.1:${PORT}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
