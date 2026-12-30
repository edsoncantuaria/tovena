import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const PORT = Number(process.env.SHOTS_PORT ?? 18794);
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
mkdirSync(PERSIST_DIR, { recursive: true });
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
    '--var',
    'SESSION_SECRET:screenshots-local-session-secret',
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

    // Configura sandbox e dispara um lead.ganho assinado para capturar Integrações (configurada + log)
    {
      const setupCtx = await browser.newContext();
      const loginSetup = await setupCtx.request.post(`${BASE}/api/auth/login`, {
        data: { email: 'demo@tovena.test', password: 'demo-tovena-2026' },
      });
      if (!loginSetup.ok()) throw new Error(`Demo login failed (${loginSetup.status()})`);
      const rawKey = randomBytes(24);
      const demoSecret = `whsec_${rawKey.toString('base64')}`;
      const tenantRef = 'emp_vento_ostiva_sandbox';
      const saveCfg = await setupCtx.request.put(`${BASE}/api/ecossistema/config`, {
        data: {
          environment: 'sandbox',
          source_app: 'ostiva',
          tenant_ref: tenantRef,
          secret: demoSecret,
        },
      });
      if (!saveCfg.ok()) throw new Error(`Ecosystem config setup failed (${saveCfg.status()})`);
      const rawBody = JSON.stringify({
        id: 'evt_shot_001',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'sandbox',
        tenant_ref: tenantRef,
        correlation_id: 'corr_ostiva_vento_001',
        idempotency_key: 'idem_shot_001',
        data: {
          lead_ref: 'ost_vento_42',
          nome: 'Camila Rocha',
          contato: '+55 11 98111-2233',
          valor_estimado_centavos: 185000,
          resumo: 'Negócio ganho vindo do Ostiva para acompanhamento inicial.',
        },
      });
      const whId = 'wh_shot_001';
      const ts = String(Math.floor(Date.now() / 1000));
      const sig = createHmac('sha256', rawKey).update(`${whId}.${ts}.${rawBody}`).digest('base64');
      const ingest = await setupCtx.request.post(`${BASE}/api/ecossistema/eventos`, {
        headers: {
          'content-type': 'application/json',
          'webhook-id': whId,
          'webhook-timestamp': ts,
          'webhook-signature': `v1,${sig}`,
        },
        data: rawBody,
      });
      if (!ingest.ok()) throw new Error(`Ecosystem event setup failed (${ingest.status()})`);
      const moduleKey = await setupCtx.request.post(`${BASE}/api/ecossistema/modulo/chaves`, {
        data: { environment: 'sandbox', scopes: ['followups:read', 'followups:write'] },
      });
      if (!moduleKey.ok()) throw new Error(`Module key setup failed (${moduleKey.status()})`);
      const intPage = await setupCtx.newPage();
      for (const vp of WIDTHS) {
        await intPage.setViewportSize(vp);
        await intPage.goto(`${BASE}/integracoes`, { waitUntil: 'domcontentloaded' });
        await intPage.locator('#integracoes-aba-eventos').click();
        await intPage.waitForSelector('.eco-evento-linha', { timeout: 15_000 });
        await intPage.waitForTimeout(300);
        await intPage.screenshot({ path: `capturas/integracoes-${vp.width}.png`, fullPage: true });
      }
      await setupCtx.close();
    }

    // capturas curadas que o README exibe
    mkdirSync('docs/screenshots', { recursive: true });
    const curated = {
      'landing-1440': 'landing',
      'funil-1440': 'funil',
      'conversas-1440': 'conversas',
      'agenda-1440': 'agenda',
      'conversa-aberta-390': 'conversas-mobile',
      'integracoes-1440': 'integracoes',
      'integracoes-390': 'integracoes-mobile',
    };
    for (const [from, to] of Object.entries(curated)) {
      copyFileSync(`capturas/${from}.png`, `docs/screenshots/${to}.png`);
    }
  } finally {
    await browser.close();
  }
} finally {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    // já encerrado
  }
}
