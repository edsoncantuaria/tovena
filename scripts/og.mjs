// Gera web/public/og.png (1280×640) de forma determinística a partir da identidade do produto.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const woff = (pkg, file) =>
  readFileSync(`node_modules/@fontsource-variable/${pkg}/files/${file}`).toString('base64');
const titulo = woff('bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal.woff2');
const ui = woff('hanken-grotesk', 'hanken-grotesk-latin-wght-normal.woff2');
const logo = readFileSync('web/public/favicon.svg', 'utf8');
const channels = ['Site', 'WhatsApp', 'Voz', 'Telegram', 'Instagram'];

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Titulo; src: url(data:font/woff2;base64,${titulo}); font-weight: 200 800; }
@font-face { font-family: Ui; src: url(data:font/woff2;base64,${ui}); font-weight: 100 900; }
body { margin: 0; width: 1280px; height: 640px; box-sizing: border-box; padding: 72px 80px;
  background: #241433; color: #f4eefa; font-family: Ui; display: flex; flex-direction: column;
  justify-content: space-between; }
header { display: flex; align-items: center; gap: 18px; font: 700 40px Titulo; letter-spacing: -0.02em; }
header svg { width: 56px; height: 56px; }
h1 { margin: 0; font: 800 76px/0.98 Titulo; letter-spacing: -0.035em; max-width: 15ch; }
ul { display: flex; gap: 12px; margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: 10px; padding: 12px 20px; border: 1px solid rgba(244,238,250,.22);
  border-radius: 999px; font-size: 24px; font-weight: 500; }
i { width: 10px; height: 10px; border-radius: 50%; background: #b7e04a; }
</style>
<header>${logo}Tovena</header>
<h1>O vendedor com IA de quem vive de hora marcada.</h1>
<ul>${channels.map((name) => `<li><i></i>${name}</li>`).join('')}</ul>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await page.setContent(html);
await page.evaluate('document.fonts.ready');
await page.screenshot({ path: 'web/public/og.png' });
await browser.close();
