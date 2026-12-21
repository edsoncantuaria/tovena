import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const PORT = 18792;
const BASE = `http://127.0.0.1:${PORT}`;
const PERSIST_DIR = '.wrangler/shots';

const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
];

const SCREENS = [
  { name: 'landing', path: '/', auth: false },
  { name: 'funil', path: '/painel', auth: true },
  { name: 'conversas', path: '/conversas', auth: true },
  { name: 'agenda', path: '/agenda', auth: true },
  { name: 'agente', path: '/agente', auth: true },
  { name: 'canais', path: '/canais', auth: true },
  { name: 'cobranca', path: '/cobranca', auth: true },
];

async function waitForHealth(timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Timed out waiting for local wrangler server.');
}

rmSync(PERSIST_DIR, { recursive: true, force: true });
execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'tovena-db', '--local', '--persist-to', PERSIST_DIR], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, CI: '1' },
});
execFileSync('npx', ['tsx', 'tests/support/seed-demo-cli.ts'], {
  stdio: 'inherit',
  env: { ...process.env, TOVENA_PERSIST_TO: `${process.cwd()}/${PERSIST_DIR}/v3` },
});

const server = spawn(
  'npx',
  [
    'wrangler',
    'dev',
    '--local',
    '--port',
    String(PORT),
    '--persist-to',
    PERSIST_DIR,
    '--var',
    `APP_URL:${BASE}`,
  ],
  // grupo próprio: encerrar só o npx deixaria wrangler/workerd ocupando a porta
  { stdio: 'ignore', detached: true },
);

try {
  await waitForHealth();
  mkdirSync('capturas', { recursive: true });
  const browser = await chromium.launch();

  try {
    for (const vp of WIDTHS) {
      const context = await browser.newContext({
        viewport: vp,
        reducedMotion: 'reduce',
        locale: 'pt-BR',
      });
      const page = await context.newPage();

      // Capture landing before login
      await page.goto(`${BASE}/`);
      await page.waitForLoadState('networkidle');
      const landingText = await page.locator('body').innerText();
      if (/lorem ipsum|\bundefined\b|\bNaN\b|\[object Object\]/i.test(landingText) && !/Fernand/i.test(landingText.match(/\bNaN\b/)?.[0] ?? '')) {
        if (/lorem ipsum/i.test(landingText) || /\b(undefined|NaN)\b/.test(landingText) || landingText.includes('[object Object]')) {
          throw new Error(`Forbidden placeholder text found on landing at ${vp.width}px`);
        }
      }
      await page.screenshot({ path: `capturas/landing-${vp.width}.png` });

      // Login as demo owner
      const loginRes = await page.request.post(`${BASE}/api/auth/login`, {
        data: { email: 'demo@tovena.test', password: 'demo-tovena-2026' },
      });
      if (!loginRes.ok()) throw new Error(`Demo login failed (${loginRes.status()})`);

      for (const screen of SCREENS.filter((s) => s.auth)) {
        await page.goto(`${BASE}${screen.path}`);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(300);
        const bodyText = await page.locator('body').innerText();
        if (/lorem ipsum/i.test(bodyText) || /\b(undefined|NaN)\b/.test(bodyText) || bodyText.includes('[object Object]')) {
          throw new Error(`Forbidden placeholder text found on ${screen.name} at ${vp.width}px`);
        }
        await page.screenshot({ path: `capturas/${screen.name}-${vp.width}.png` });
        if (screen.name === 'conversas' && vp.width < 960) {
          await page.locator('.item-conversa').first().click();
          await page.waitForSelector('.fio .msg');
          await page.waitForTimeout(300);
          await page.screenshot({ path: `capturas/conversa-aberta-${vp.width}.png` });
        }
      }
      await context.close();
    }
    // capturas curadas que o README exibe
    mkdirSync('docs/screenshots', { recursive: true });
    const curated = {
      'landing-1440': 'landing',
      'funil-1440': 'funil',
      'conversas-1440': 'conversas',
      'agenda-1440': 'agenda',
      'conversa-aberta-390': 'conversas-mobile',
    };
    for (const [from, to] of Object.entries(curated)) {
      copyFileSync(`capturas/${from}.png`, `docs/screenshots/${to}.png`);
    }
  } finally {
    await browser.close();
  }
} finally {
  process.kill(-server.pid, 'SIGTERM');
}
