// Renders the product favicon at the wordmark's mark size next to m01's last frame (lottie-web), to compare geometry.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { MOTION_DIR, OUT_DIR, BUILD_DIR } from '../lib/ec.mjs';

const svg = readFileSync('E:/Ai/ainxt-research/omniflow/public/shell/favicon.svg', 'utf8').replace('<svg ', '<svg width="136" height="136" ');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--allow-file-access-from-files'] });
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 400 } });
  await page.goto(pathToFileURL(path.join(MOTION_DIR, 'verify', 'player.html')).href);
  await page.evaluate((d) => window.loadLottie(d), JSON.parse(readFileSync(path.join(OUT_DIR, 'm01-wordmark.json'), 'utf8')));
  await page.evaluate(() => window.showFrame(47));
  await page.evaluate((s) => {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:24px;top:232px';
    d.innerHTML = s;
    document.body.appendChild(d);
    document.body.style.background = '#fff';
  }, svg);
  await page.screenshot({ path: path.join(BUILD_DIR, '_probe', 'favicon-compare.png') });
} finally {
  await browser.close();
}
