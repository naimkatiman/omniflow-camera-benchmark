// Open one position of the built deck and print the result of a JavaScript expression evaluated in the page.
//   node scripts/shell/probe.mjs "#/2/3" "document.querySelector('.rail').className" [query]
//   REDUCED=1 node scripts/shell/probe.mjs ...   (prefers-reduced-motion)
//   NOWAIT=1 node scripts/shell/probe.mjs ...    (do not wait for the deck to settle first)
// Uses dist/ (run a build first) through the gate helper's in-process server, and stops everything it starts.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serveDist } from '../gates/lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const [hash = '#/1/0', expr = 'document.title', query = 'still=1'] = process.argv.slice(2)

const server = await serveDist()
const base = server.url
let browser = null
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
  // REDUCED=1 emulates prefers-reduced-motion.
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: process.env.REDUCED === '1' ? 'reduce' : 'no-preference' })
  page.on('console', (m) => console.log(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`))
  await page.goto(`${base}?${query}${hash}`, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__deck === 'object', null, { timeout: 60000 })
  await page.evaluate(() => window.__deck.ready)
  // NOWAIT=1 evaluates as soon as the deck is ready, before motion finishes (for example the title hero).
  if (process.env.NOWAIT !== '1') await page.waitForFunction(() => window.__deck.settled(), null, { timeout: 30000 }).catch(() => console.log('never settled'))
  console.log(JSON.stringify(await page.evaluate(expr), null, 1))
} finally {
  if (browser) await browser.close()
  await server.close()
}
