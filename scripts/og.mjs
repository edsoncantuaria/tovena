// Gera web/public/og.png (1280×640) de forma determinística a partir da identidade do produto.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const font = readFileSync('web/public/fonts/inter-latin.woff2').toString('base64');
const logo = readFileSync('web/public/favicon.svg', 'utf8');
const channels = [
  ['WhatsApp', '#1f7a4d'],
  ['Site', '#1a1d21'],
  ['Voz', '#5f6b7a'],
  ['Telegram', '#5f6b7a'],
  ['Instagram', '#5f6b7a'],
];

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Inter; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; }
body { margin: 0; width: 1280px; height: 640px; box-sizing: border-box; padding: 72px 80px;
  background-color: #ffffff; color: #1a1d21; font-family: Inter; display: flex; flex-direction: column;
  justify-content: space-between;  }
header { display: flex; align-items: center; gap: 18px; font-size: 40px; font-weight: 600; }
header svg { width: 56px; height: 56px; }
h1 { margin: 0; font-size: 54px; font-weight: 600; line-height: 1.1; letter-spacing: -0.028em; max-width: 18ch; }
ul { display: flex; gap: 1px; margin: 0; padding: 0; list-style: none; background: #e3e6ea;
  border-radius: 6px; border: 1px solid #e3e6ea; overflow: hidden; }
li { position: relative; flex: 1; padding: 28px 22px 24px; background: #f7f8fa; color: #1a1d21;
  font-size: 24px; font-weight: 500; }
i { position: absolute; top: 0; left: 0; right: 0; height: 2px; }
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
