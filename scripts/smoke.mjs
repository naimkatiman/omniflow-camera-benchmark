// Loads the product as a visitor who pressed play and checks that it is alive.
// usage: node scripts/smoke.mjs [--base http://localhost:5273]
// Passes when, after 8 s: nothing errored, the 3D canvas is not blank, and simulated time moved forward.
import { DEFAULT_BASE, decodePng, launchBrowser, luminanceStdDev, newPage, parseArgs, watchErrors } from './harness-lib.mjs'

const READY_TIMEOUT_MS = 30_000
const RUN_MS = 8000
/** Luma standard deviation under which the canvas is one flat colour: nothing was drawn. */
const BLANK_BELOW = 4

let args
try {
  args = parseArgs(process.argv.slice(2))
} catch (e) {
  console.error(`smoke: ${e.message}\nusage: node scripts/smoke.mjs [--base http://localhost:5273]`)
  process.exit(1)
}
const base = String(args.base ?? DEFAULT_BASE).replace(/\/+$/, '')
const failures = []
const browser = await launchBrowser()
try {
  const page = await newPage(browser)
  const errors = watchErrors(page)
  let loads = 0
  page.on('load', () => loads++)
  await page.goto(`${base}/?autostart=1`, { waitUntil: 'load', timeout: READY_TIMEOUT_MS })
  await page.waitForFunction(() => window.__ready === true, null, { timeout: READY_TIMEOUT_MS }).catch(() => failures.push('page never became ready'))
  const readTime = () => page.evaluate(() => window.__app?.getState().snap.timeS ?? null)
  const before = await readTime()
  await page.waitForTimeout(RUN_MS)
  const after = await readTime()
  // The shared dev server reloads the page when another file is saved; the readings below would then be of a half-loaded page.
  if (loads > 1) failures.push('page reloaded during the run (dev server hot reload): run again')
  if (before === null || after === null) failures.push('window.__app is missing')
  else if (!(after > before)) failures.push(`simulated time did not advance (${before} s to ${after} s)`)

  const canvas = page.locator('canvas').first()
  if ((await canvas.count()) === 0) {
    failures.push('no canvas on the page')
  } else {
    const spread = luminanceStdDev(decodePng(await canvas.screenshot({ type: 'png' })))
    if (!(spread >= BLANK_BELOW)) failures.push(`canvas looks blank (luminance std dev ${spread.toFixed(2)})`)
  }

  const appErrors = await page.evaluate(() => window.__errors ?? [])
  const all = [...new Set([...appErrors.map((e) => `app: ${e}`), ...errors])]
  if (all.length) failures.push(`${all.length} page errors: ${all.slice(0, 5).join(' | ')}`)
  if (!failures.length) console.log(`smoke passed: simulated time ${before.toFixed(0)} s to ${after.toFixed(0)} s in ${RUN_MS / 1000} s, no page errors, canvas drawn`)
} catch (e) {
  failures.push(String(e.message ?? e).split('\n')[0])
} finally {
  await browser.close()
}
if (failures.length) {
  console.error(`smoke FAILED:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
