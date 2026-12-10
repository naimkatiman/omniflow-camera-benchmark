// Debug: load one WebM in the verify player and report what Chrome sees.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { MOTION_DIR, OUT_DIR } from '../lib/ec.mjs';

const file = process.argv[2] ?? 'm03-entrance-forecast.webm';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 520 } });
  page.on('console', (m) => console.log('console', m.type(), m.text()));
  await page.goto(pathToFileURL(path.join(MOTION_DIR, 'verify', 'player.html')).href);
  console.log(await page.evaluate(([s]) => window.loadVideo(s, 720, 520), [pathToFileURL(path.join(OUT_DIR, file)).href]));
  console.log(await page.evaluate((t) => window.seekVideo(t), 2));
  console.log(await page.evaluate((t) => window.seekVideo(t), 0.5 / 30));
  console.log(await page.evaluate(() => window.playToEnd()));
} finally {
  await browser.close();
}
