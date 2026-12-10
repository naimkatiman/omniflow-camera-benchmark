// Screenshots of the presenter furniture and the special modes: notes drawer, grid, key help, print pages,
// reduced motion and a live (non-still) step. Uses dist/ (build first). Output: .tmp/shots/shell/extras/.
//   node scripts/shell/shoot-extras.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serveDist } from '../gates/lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, '.tmp', 'shots', 'shell', 'extras')
fs.mkdirSync(OUT, { recursive: true })

const server = await serveDist()
let browser = null
const errors = []
const open = async (query, hash, opts = {}) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, ...opts })
  const page = await context.newPage()
  page.on('console', (m) => m.type() === 'error' && errors.push(`${query}${hash}: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`${query}${hash}: ${e.message}`))
  await page.goto(`${server.url}${query ? `?${query}` : ''}${hash}`, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__deck === 'object', null, { timeout: 60000 })
  await page.evaluate(() => window.__deck.ready)
  await page.waitForFunction(() => window.__deck.settled(), null, { timeout: 30000 }).catch(() => errors.push(`${hash}: never settled`))
  return { context, page }
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) })

try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })

  // Notes drawer, grid, help on slide 7 step 2.
  {
    const { context, page } = await open('still=1', '#/7/2')
    await page.keyboard.press('n')
    await page.waitForTimeout(300)
    await shot(page, 'notes.png')
    await page.keyboard.press('n')
    await page.keyboard.press('g')
    await page.waitForTimeout(300)
    await shot(page, 'grid.png')
    await page.keyboard.press('Escape')
    await page.keyboard.press('?')
    await page.waitForTimeout(300)
    await shot(page, 'help.png')
    await context.close()
  }

  // Live mode: step into slide 6 and capture mid-motion and after it settles.
  {
    const { context, page } = await open('', '#/6/0')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(500)
    await shot(page, 'live-6-1-mid.png')
    await page.waitForFunction(() => window.__deck.settled(), null, { timeout: 30000 })
    await page.waitForTimeout(300)
    await shot(page, 'live-6-1-end.png')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(6000)
    await shot(page, 'live-6-2-end.png')
    await context.close()
  }

  // Reduced motion lands on end states.
  {
    const { context, page } = await open('', '#/7/2', { reducedMotion: 'reduce' })
    await shot(page, 'reduced-7-2.png')
    await context.close()
  }

  // Print pages: first and a middle page.
  {
    const { context, page } = await open('print=1&still=1', '')
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(OUT, 'print-full.png'), fullPage: true })
    const pages = await page.evaluate(() => document.querySelectorAll('.page').length)
    console.log(`print pages: ${pages}`)
    await page.pdf({ path: path.join(OUT, 'print.pdf'), printBackground: true, preferCSSPageSize: true })
    await context.close()
  }
} finally {
  if (browser) await browser.close()
  await server.close()
}
for (const e of errors) console.log(`error: ${e}`)
console.log(`done, ${errors.length} error(s). ${OUT}`)
