// Builds the web-sized brand images and app icons from the owner's master
// artwork in design/brand/ (the masters are not served).
//
//   src/assets/brand/*.webp  shield, logos and splash art used by the screens
//   public/icons/*.png       PWA, maskable, Apple touch and favicon icons
//
// Uses the preinstalled Playwright Chromium (canvas WebP/PNG encoding), so no
// image library is required. Run with: npm run icons
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const root = new URL('..', import.meta.url);
const src = (f) => `data:image/png;base64,${readFileSync(new URL(`design/brand/${f}`, root)).toString('base64')}`;
const out = (f) => new URL(f, root).pathname;

/** width/height: output box (one may be omitted to keep the aspect ratio);
 *  trim: crop to the visible artwork first; pad: share of the box kept empty on each side;
 *  bg: fill colour for icons that must be opaque. */
const JOBS = [
  { from: 'app-icon-shield.png', to: 'src/assets/brand/shield.webp', height: 384, trim: true, type: 'image/webp', q: 0.9 },
  { from: 'main-logo.png', to: 'src/assets/brand/logo-main.webp', width: 1200, trim: true, type: 'image/webp', q: 0.88 },
  { from: 'vertical-logo.png', to: 'src/assets/brand/logo-vertical.webp', height: 720, trim: true, type: 'image/webp', q: 0.88 },
  { from: 'desktop-logo.png', to: 'src/assets/brand/logo-desktop.webp', width: 1000, trim: true, type: 'image/webp', q: 0.88 },
  { from: 'splash-screen.png', to: 'src/assets/brand/splash-1600.webp', width: 1600, type: 'image/webp', q: 0.8 },
  { from: 'splash-screen.png', to: 'src/assets/brand/splash-960.webp', width: 960, type: 'image/webp', q: 0.8 },
  { from: 'app-icon-shield.png', to: 'public/icons/icon-192.png', width: 192, height: 192, trim: true, pad: 0.04, type: 'image/png' },
  { from: 'app-icon-shield.png', to: 'public/icons/icon-512.png', width: 512, height: 512, trim: true, pad: 0.04, type: 'image/png' },
  // Maskable: the shield stays inside the 80% safe circle on the brand green.
  { from: 'app-icon-shield.png', to: 'public/icons/icon-maskable-512.png', width: 512, height: 512, trim: true, pad: 0.14, bg: '#06473F', type: 'image/png' },
  { from: 'app-icon-shield.png', to: 'public/icons/apple-touch-icon.png', width: 180, height: 180, trim: true, pad: 0.1, bg: '#06473F', type: 'image/png' },
  { from: 'app-icon-shield.png', to: 'public/icons/favicon-48.png', width: 48, height: 48, trim: true, pad: 0, type: 'image/png' },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const job of JOBS) {
  const dataUrl = await page.evaluate(async ({ url, job }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Read the master, clear near-invisible alpha noise, find the artwork's bounds.
    const c0 = document.createElement('canvas');
    c0.width = img.naturalWidth;
    c0.height = img.naturalHeight;
    const g0 = c0.getContext('2d');
    g0.drawImage(img, 0, 0);
    let sx = 0, sy = 0, sw = c0.width, sh = c0.height;
    if (job.trim) {
      const d = g0.getImageData(0, 0, c0.width, c0.height);
      let x0 = c0.width, y0 = c0.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c0.height; y++)
        for (let x = 0; x < c0.width; x++) {
          const i = (y * c0.width + x) * 4 + 3;
          if (d.data[i] < 24) d.data[i] = 0;
          else {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      g0.putImageData(d, 0, 0);
      sx = x0; sy = y0; sw = x1 - x0 + 1; sh = y1 - y0 + 1;
    }
    const ratio = sw / sh;
    const W = job.width ?? Math.round(job.height * ratio);
    const H = job.height ?? Math.round(job.width / ratio);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (job.bg) {
      g.fillStyle = job.bg;
      g.fillRect(0, 0, W, H);
    }
    const pad = job.pad ?? 0;
    const bw = W * (1 - 2 * pad), bh = H * (1 - 2 * pad);
    const s = Math.min(bw / sw, bh / sh);
    const dw = sw * s, dh = sh * s;
    g.drawImage(c0, sx, sy, sw, sh, (W - dw) / 2, (H - dh) / 2, dw, dh);
    return c.toDataURL(job.type, job.q);
  }, { url: src(job.from), job });
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
  writeFileSync(out(job.to), buf);
  console.log(`wrote ${job.to} (${Math.round(buf.length / 1024)} KB)`);
}
await browser.close();
