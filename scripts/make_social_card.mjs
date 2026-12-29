// Draws the link-sharing picture (Open Graph and Twitter card): what
// WhatsApp, Telegram, Facebook and others show under a pasted link to the
// site. 1200 x 630, the size they all ask for.
//
//     node scripts/make_social_card.mjs
//     python3 scripts/optimise_images.py
//
// The first writes the full-size original to
// docs/design-system/assets/social-card.png, drawn by Chromium with the
// site's own fonts and the transparent mascot, unchanged. The second makes
// the small copy the site serves, public/social-card.png. Run both again if
// the wording or the brand changes, and commit both files.
//
// Only the mascot, the name and "Explore your world.", centred on plain lemon
// that runs to every edge. Previews are small: Safari's start page draws this
// about 170px wide, trims the top and bottom, and colours the panel under it
// from the picture; chat apps often cut a square from the centre (x 285 to
// 915). So nothing but lemon touches an edge, and the words fit that square.
//
// Redrawn 29 December 2026 (Nick's call): the card before it had a white panel
// over a drawn landscape and a black strip, too busy to read at that size. It
// names no course and gives no counts, so it stays true as courses are added.
// Wording follows docs/content/PUBLIC_COPY.md and the video motto.
//
// Set PW_CHROMIUM_PATH to use an installed Chromium instead of Playwright's.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');
const dataUrl = (file, type) => `data:${type};base64,${readFileSync(path.join(root, file)).toString('base64')}`;
const font = (pkg, file) => dataUrl(`node_modules/@fontsource/${pkg}/files/${file}`, 'font/woff2');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: Eczar; font-weight: 500; src: url(${font('eczar', 'eczar-latin-500-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'Funnel Display'; font-weight: 600; src: url(${font('funnel-display', 'funnel-display-latin-600-normal.woff2')}) format('woff2'); }
  html, body { margin: 0; }
  body { width: 1200px; height: 630px; box-sizing: border-box; background: #ffff66; color: #0f0e0e; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; overflow: hidden; }
  img { width: 330px; height: auto; display: block; margin: -34px 0 -12px; }
  .name { font-family: Eczar; font-weight: 500; font-size: 108px; line-height: 1; letter-spacing: -0.01em; }
  .head { font-family: 'Funnel Display'; font-weight: 600; font-size: 50px; line-height: 1.1; letter-spacing: -0.02em; margin-top: 10px; }
</style>
</head>
<body>
  <img src="${dataUrl('docs/design-system/assets/thinkerwell-mascot-transparent.png', 'image/png')}" alt="">
  <div class="name">Thinkerwell</div>
  <div class="head">Explore your world.</div>
</body>
</html>`;

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const out = path.join(root, 'docs', 'design-system', 'assets', 'social-card.png');
await page.screenshot({ path: out });
await browser.close();
console.log(`Wrote ${path.relative(root, out)}`);
