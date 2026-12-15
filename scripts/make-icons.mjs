// Renders public/icons/icon.svg to the PNG sizes the web manifest and iOS need.
// Uses the preinstalled Playwright Chromium, so no image library is required.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const out = (f) => new URL(`../public/icons/${f}`, import.meta.url).pathname;
const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, pad, bg } of [
  { file: 'icon-192.png', size: 192, pad: 0, bg: 'transparent' },
  { file: 'icon-512.png', size: 512, pad: 0, bg: 'transparent' },
  { file: 'icon-maskable-512.png', size: 512, pad: 0.12, bg: '#087466' },
  { file: 'apple-touch-icon.png', size: 180, pad: 0.06, bg: '#087466' },
]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  await page.setContent(`<html><body style="margin:0;background:${bg};display:grid;place-items:center;height:${size}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</body></html>`);
  await page.screenshot({ path: out(file), omitBackground: bg === 'transparent' });
  console.log('wrote', file);
}
await browser.close();
