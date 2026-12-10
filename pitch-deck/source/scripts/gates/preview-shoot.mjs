// Screenshot the last step of every slide (or every step with --all) from the build in DECK_DIST or dist.
// node scripts/gates/preview-shoot.mjs [--all] [outDir]
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, loadSlides, serveDist, launch, openDeck, gotoStep } from './lib.mjs'

const args = process.argv.slice(2)
const all = args.includes('--all')
const outDir = path.resolve(args.find((a) => !a.startsWith('--')) ?? path.join(ROOT, '.tmp', 'shots', 'preview'))
fs.mkdirSync(outDir, { recursive: true })

const { SLIDES } = await loadSlides()
const server = await serveDist()
const baseUrl = server.url
const browser = await launch()
const lines = []
try {
  const { page, problems } = await openDeck(browser, baseUrl)
  for (const slide of SLIDES) {
    const steps = all ? slide.steps.map((_, i) => i) : [slide.steps.length - 1]
    for (const step of steps) {
      const before = problems.length
      try {
        await gotoStep(page, slide.n, step)
        const file = path.join(outDir, `s${String(slide.n).padStart(2, '0')}-${step}.png`)
        await page.screenshot({ path: file })
        lines.push(`ok   ${slide.n}/${step} ${path.basename(file)}${problems.length > before ? '  problems: ' + problems.slice(before).join(' | ') : ''}`)
      } catch (error) {
        lines.push(`FAIL ${slide.n}/${step} ${error.message.split('\n')[0]}`)
      }
    }
  }
  if (problems.length) lines.push(`problems total: ${problems.length}`, ...[...new Set(problems)].slice(0, 20))
} catch (error) {
  lines.push(`FAIL open: ${error.message.split('\n')[0]}`)
} finally {
  await browser.close()
  await server.close()
}
console.log(lines.join('\n'))
console.log(`shots in ${outDir}`)
