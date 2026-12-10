// Open a deployed copy of the deck in Chrome and screenshot the last step of every slide.
// node scripts/gates/live-check.mjs <url> [outDir]
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, loadSlides, launch, openDeck, gotoStep } from './lib.mjs'

const url = process.argv[2]
if (!url) throw new Error('usage: live-check.mjs <url> [outDir]')
const baseUrl = url.endsWith('/') ? url : `${url}/`
const outDir = path.resolve(process.argv[3] ?? path.join(ROOT, '.tmp', 'shots', 'live'))
fs.mkdirSync(outDir, { recursive: true })

const { SLIDES } = await loadSlides()
const browser = await launch()
const lines = []
let failed = false
try {
  const { page, problems } = await openDeck(browser, baseUrl, { readyTimeout: 120_000 })
  for (const slide of SLIDES) {
    const step = slide.steps.length - 1
    try {
      await gotoStep(page, slide.n, step)
      await page.screenshot({ path: path.join(outDir, `s${String(slide.n).padStart(2, '0')}-${step}.png`) })
      const headline = await page.evaluate(() => document.querySelector('h1')?.textContent ?? '')
      lines.push(`ok   ${slide.n}/${step} "${headline.trim().slice(0, 60)}"`)
    } catch (error) {
      failed = true
      lines.push(`FAIL ${slide.n}/${step} ${error.message.split('\n')[0]}`)
    }
  }
  const unique = [...new Set(problems)]
  lines.push(`browser problems: ${unique.length}`, ...unique.slice(0, 20))
  if (unique.length) failed = true
} catch (error) {
  failed = true
  lines.push(`FAIL open: ${error.message.split('\n')[0]}`)
} finally {
  await browser.close()
}
console.log(lines.join('\n'))
console.log(failed ? 'live check FAILED' : `live check passed: ${baseUrl}`)
process.exitCode = failed ? 1 : 0
