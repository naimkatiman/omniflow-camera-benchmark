// Captures frame sequences for the motion dimension, one contact sheet per sequence.
// usage: node scripts/capture-motion.mjs [--round r02] [--only walk-pay,fly-to-pay] [--base http://localhost:5273]
//
// Each sequence loads a judged shot from the real engine, starts something moving (playback, a camera
// move, a decision) and takes a screenshot at a fixed interval. The frames go to
// cook/motion/<round>/<name>/fNN.jpg and a sheet of all of them, in reading order, to
// cook/motion/<round>/<name>.jpg. Every cell is labelled with the real time since the first frame and the
// simulated clock, because screenshots do not land exactly on the interval.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DEFAULT_BASE, ROOT, SEED, launchBrowser, newPage, parseArgs, rel, watchErrors } from './harness-lib.mjs'

const USAGE = 'usage: node scripts/capture-motion.mjs [--round r02] [--only walk-pay,fly-to-pay] [--base http://localhost:5273]'
const LOAD_TIMEOUT_MS = 30_000
const READY_TIMEOUT_MS = 240_000
const FRAMES = 12
const SETTLE_MS = 2500
const SHEET = { cols: 4, gap: 12 }
const FULL = { x: 0, y: 0, width: 1920, height: 1080 }

/**
 * crop is the part of the 1920x1080 page that is kept, cell the size it is drawn at on the sheet.
 * Walking is judged on a crop at full size; camera moves and card changes on the whole page, scaled down.
 */
const SEQUENCES = [
  { name: 'walk-pay', shot: 'S02', about: 'Checkout line and walkway at 1x, a frame every 0.5 s', everyMs: 500, crop: { x: 560, y: 120, width: 800, height: 600 }, cell: { w: 800, h: 600 }, start: { speed: 1 } },
  { name: 'walk-browse', shot: 'S03', about: 'Zone A crowd and the sign at 1x, a frame every 0.5 s', everyMs: 500, crop: { x: 440, y: 420, width: 800, height: 520 }, cell: { w: 800, h: 520 }, start: { speed: 1 } },
  { name: 'store-10x', shot: 'S01', about: 'Whole store at 10x, a frame every 0.1 s', everyMs: 100, crop: FULL, cell: { w: 960, h: 540 }, start: { speed: 10 } },
  { name: 'fly-to-pay', shot: 'S01', about: 'Camera move from the overview to checkout, a frame every 0.15 s, paused', everyMs: 150, crop: FULL, cell: { w: 960, h: 540 }, start: { free: true, stage: 'pay' } },
  { name: 'dispatch', shot: 'S02', about: 'Dispatch pressed on the checkout alert, then 10x, a frame every 0.9 s', everyMs: 900, frames: 16, crop: FULL, cell: { w: 960, h: 540 }, start: { speed: 10, click: 'Dispatch' } },
]

async function captureSequence(browser, seq, base, outDir) {
  const dir = join(outDir, seq.name)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const page = await newPage(browser)
  const errors = watchErrors(page)
  const frames = []
  try {
    await page.goto(`${base}/?shot=${seq.shot}&seed=${SEED}`, { waitUntil: 'load', timeout: LOAD_TIMEOUT_MS })
    await page.waitForFunction((want) => window.__ready === true && window.__shot?.id === want, seq.shot, { timeout: READY_TIMEOUT_MS })
    // A shot preset pins the camera for the stills. A camera move can only be seen once it is let go and has settled.
    if (seq.start.free) {
      await page.evaluate(() => window.__app.getState().setShot(null))
      await page.waitForTimeout(SETTLE_MS)
    }
    if (seq.start.click) await page.getByRole('button', { name: seq.start.click, exact: true }).click()
    await page.evaluate((start) => {
      const app = window.__app.getState()
      if (start.stage) app.setStage(start.stage)
      if (start.speed) {
        app.setSpeed(start.speed)
        app.setPlaying(true)
      }
    }, seq.start)
    const t0 = Date.now()
    for (let i = 0; i < (seq.frames ?? FRAMES); i++) {
      const due = t0 + i * seq.everyMs
      if (Date.now() < due) await page.waitForTimeout(due - Date.now())
      const file = join(dir, `f${String(i).padStart(2, '0')}.jpg`)
      const simS = await page.evaluate(() => window.__app.getState().snap.timeS)
      await page.screenshot({ path: file, type: 'jpeg', quality: 92, clip: seq.crop })
      frames.push({ file: `${seq.name}/f${String(i).padStart(2, '0')}.jpg`, wallMs: Date.now() - t0, simS })
    }
  } catch (e) {
    errors.push(String(e.message ?? e).split('\n')[0])
  }
  await page.close()
  return { frames, errors }
}

async function writeSheet(browser, seq, frames, outDir) {
  const { cols, gap } = SHEET
  const { w, h } = seq.cell
  const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
  const cells = frames.map((f, i) => `<figure><img src="${f.file}" width="${w}" height="${h}"><figcaption><b>${i + 1}</b><span>+${(f.wallMs / 1000).toFixed(2)} s real · store clock ${clock(f.simS)}</span></figcaption></figure>`)
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: ${gap}px; background: #F4F5F7; color: #14171C; font: 500 20px system-ui, sans-serif; }
    h1 { font: 700 24px system-ui, sans-serif; margin: 0 0 ${gap}px; }
    main { display: grid; grid-template-columns: repeat(${cols}, ${w}px); gap: ${gap}px; }
    figure { margin: 0; } img { display: block; border: 1px solid #DDE1E6; }
    figcaption { display: flex; justify-content: space-between; padding: 6px 2px 0; } span { color: #5B6472; }
  </style><h1>${seq.name}: ${seq.about}. Read left to right, top to bottom.</h1><main>${cells.join('')}</main>`
  const tmp = join(outDir, `tmp-${seq.name}.html`)
  writeFileSync(tmp, html)
  const page = await browser.newPage({ viewport: { width: cols * w + (cols + 1) * gap, height: 600 }, deviceScaleFactor: 1 })
  try {
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' })
    await page.screenshot({ path: join(outDir, `${seq.name}.jpg`), type: 'jpeg', quality: 88, fullPage: true })
  } finally {
    await page.close()
    rmSync(tmp, { force: true })
  }
}

let args
try {
  args = parseArgs(process.argv.slice(2))
} catch (e) {
  console.error(`capture-motion: ${e.message}\n${USAGE}`)
  process.exit(1)
}
const only = args.only ? String(args.only).split(',') : null
const wanted = SEQUENCES.filter((s) => !only || only.includes(s.name))
if (wanted.length === 0) {
  console.error(`capture-motion: no sequence named ${args.only}. Known: ${SEQUENCES.map((s) => s.name).join(', ')}`)
  process.exit(1)
}
const outDir = join(ROOT, 'cook/motion', String(args.round ?? 'latest'))
mkdirSync(outDir, { recursive: true })
const browser = await launchBrowser()
let failed = 0
for (const seq of wanted) {
  const { frames, errors } = await captureSequence(browser, seq, String(args.base ?? DEFAULT_BASE), outDir)
  if (frames.length) await writeSheet(browser, seq, frames, outDir)
  const span = frames.length > 1 ? `${((frames[frames.length - 1].wallMs - frames[0].wallMs) / 1000).toFixed(1)} s real, ${(frames[frames.length - 1].simS - frames[0].simS).toFixed(1)} s store` : 'no span'
  console.log(`${seq.name.padEnd(12)} ${frames.length}/${seq.frames ?? FRAMES} frames  ${span}  errors ${errors.length}  ${rel(join(outDir, `${seq.name}.jpg`))}`)
  for (const err of errors.slice(0, 3)) console.log(`      ${err}`)
  if (frames.length < (seq.frames ?? FRAMES) || errors.length) failed++
}
await browser.close()
if (failed) process.exit(1)
