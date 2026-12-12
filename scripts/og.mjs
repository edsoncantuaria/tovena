// Gera web/public/og.png (1280×640) de forma determinística a partir da identidade do produto.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const font = readFileSync('web/public/fonts/onest-var.woff2').toString('base64');
const logo = readFileSync('web/public/favicon.svg', 'utf8');
const channels = [
  ['WhatsApp', '#147a3a'],
  ['Site', '#17241f'],
  ['Voz', '#6a4fa0'],
  ['Telegram', '#146e96'],
  ['Instagram', '#b8226f'],
];

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Onest; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; }
body { margin: 0; width: 1280px; height: 640px; box-sizing: border-box; padding: 72px 80px;
  background: #2f5d50; color: #f7f5ec; font-family: Onest; display: flex; flex-direction: column;
  justify-content: space-between; }
header { display: flex; align-items: center; gap: 18px; font-size: 48px; font-weight: 800; }
header svg { width: 68px; height: 68px; }
h1 { margin: 0; font-size: 76px; line-height: 1.04; letter-spacing: -0.035em; max-width: 15ch; }
ul { display: flex; gap: 20px; margin: 0; padding: 0; list-style: none; }
li { position: relative; flex: 1; padding: 26px 20px; background: #f4f1e6; color: #17241f;
  border: 2px solid #f7f5ec; border-radius: 12px; font-size: 26px; font-weight: 700; }
i { position: absolute; top: 10px; right: 10px; width: 16px; height: 16px; border-radius: 50%; }
</style>
<header>${logo}Kavren</header>
<h1>O vendedor com IA de quem vive de hora marcada.</h1>
<ul>${channels.map(([name, color]) => `<li>${name}<i style="background:${color}"></i></li>`).join('')}</ul>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await page.setContent(html);
await page.evaluate('document.fonts.ready');
await page.screenshot({ path: 'web/public/og.png' });
await browser.close();
