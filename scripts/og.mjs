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
  background-color: #2f5d50; color: #f7f5ec; font-family: Onest; display: flex; flex-direction: column;
  justify-content: space-between; background-size: 32px 32px; background-image:
  linear-gradient(to right, rgba(247,245,236,0.045) 1px, transparent 1px),
  linear-gradient(to bottom, rgba(247,245,236,0.045) 1px, transparent 1px); }
header { display: flex; align-items: center; gap: 18px; font-size: 40px; font-weight: 700; }
header svg { width: 56px; height: 56px; }
h1 { margin: 0; font-size: 66px; font-weight: 700; line-height: 1.1; letter-spacing: -0.028em; max-width: 18ch; }
ul { display: flex; gap: 1px; margin: 0; padding: 0; list-style: none; background: #cfcab8;
  border-radius: 8px; overflow: hidden; }
li { position: relative; flex: 1; padding: 28px 22px 24px; background: #f4f1e6; color: #17241f;
  font-size: 24px; font-weight: 650; }
i { position: absolute; top: 0; left: 0; right: 0; height: 5px; }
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
