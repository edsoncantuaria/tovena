// Gera web/public/og.png (1280×640) de forma determinística a partir da identidade do produto.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const woff = (pkg, file) =>
  readFileSync(`node_modules/@fontsource-variable/${pkg}/files/${file}`).toString('base64');
const ui = woff('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-normal.woff2');
const mono = woff('jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2');
const logo = readFileSync('web/public/favicon.svg', 'utf8');
const channels = [
  ['Site', '#3B4BC8'],
  ['WhatsApp', '#1F7A3D'],
  ['Voz', '#8A5100'],
  ['Telegram', '#1D6FA5'],
  ['Instagram', '#9B2C7A'],
];

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Ui; src: url(data:font/woff2;base64,${ui}); font-weight: 200 800; }
@font-face { font-family: Mono; src: url(data:font/woff2;base64,${mono}); font-weight: 100 800; }
body { margin: 0; width: 1280px; height: 640px; box-sizing: border-box; padding: 72px 80px;
  background: #F6F7F9; color: #12141C; font-family: Ui; display: flex; flex-direction: column;
  justify-content: space-between; }
header { display: flex; align-items: center; gap: 18px; font: 600 36px Ui; letter-spacing: -0.02em; }
header svg { width: 56px; height: 56px; }
h1 { margin: 0; font: 700 74px/1.04 Ui; letter-spacing: -0.035em; max-width: 16ch; }
ul { display: flex; margin: 0; padding: 0; list-style: none; background: #FFFFFF;
  border: 1px solid rgb(18 20 28 / 0.1); border-radius: 4px; }
li { flex: 1; display: flex; align-items: center; gap: 12px; padding: 22px 24px; font: 500 22px Mono;
  border-left: 1px solid rgb(18 20 28 / 0.1); }
li:first-child { border-left: 0; }
i { width: 12px; height: 12px; border-radius: 50%; }
</style>
<header>${logo}Tovena</header>
<h1>O vendedor com IA de quem vive de hora marcada.</h1>
<ul>${channels.map(([name, cor]) => `<li><i style="background:${cor}"></i>${name}</li>`).join('')}</ul>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await page.setContent(html);
await page.evaluate('document.fonts.ready');
await page.screenshot({ path: 'web/public/og.png' });
await browser.close();
