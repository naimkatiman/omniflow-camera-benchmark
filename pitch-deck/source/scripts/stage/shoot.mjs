// Screenshots the stage harness (stage.html) for the stage builder's look-and-fix passes, and writes the fallback stills.
//
//   node scripts/stage/shoot.mjs                     everything below
//   node scripts/stage/shoot.mjs steps [--only 6/1,4/2] [--clean]
//                                                    every slide and step of slides.ts, still=1, 1920x1080
//   node scripts/stage/shoot.mjs poses               every pose bare, at 1920x1080 and 1366x768, with the overlay guides
//   node scripts/stage/shoot.mjs motion              a frame mid-glide, a frame mid-playback, fps over 5 s of playback
//   node scripts/stage/shoot.mjs stills              public/models/stills/<pose>.jpg, 1920x1080, one per pose
//   node scripts/stage/shoot.mjs determinism         the same step twice in still mode must give the same pixels
//
// Starts Vite on a free loopback port (5383 if free), drives headless Chrome through playwright from this folder's
// node_modules, prints console errors and failed requests, then closes the browser and stops the server.
// Pictures go to .tmp/shots/stage/. Set TEMP and TMP to the deck's .tmp folder first.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const optAt = args.indexOf('--only')
const only = optAt >= 0 ? new Set(args[optAt + 1].split(',')) : null
// --model blender/work/out/ : check the stage against a model the Blender builder has not installed yet.
const modelAt = args.indexOf('--model')
const model = modelAt >= 0 ? args[modelAt + 1] : null
const values = new Set([optAt, modelAt].filter((i) => i >= 0).map((i) => i + 1))
const modes = args.filter((a, i) => !a.startsWith('--') && !values.has(i))
const want = (m) => modes.length === 0 || modes.includes(m)
// Pictures of another model go to their own folder; the fallback stills are only ever written from the installed one.
const outDir = join(root, '.tmp', 'shots', model ? 'stage-model' : 'stage')
mkdirSync(outDir, { recursive: true })
if (model && modes.includes('stills')) throw new Error('stills come from the installed model only')

const STILL_CUES = {
  overview: [1, 0], journey: [2, 6], enter: [3, 2], browse: [4, 2], fit: [5, 1], pay: [6, 1], staff: [7, 0], loop: [8, 0], backdrop: [9, 0],
}
const POSES = Object.keys(STILL_CUES)

// Own dependency cache, so this server never waits on another builder's Vite holding node_modules/.vite.
const server = await createServer({ root, logLevel: 'error', cacheDir: join(root, '.tmp', 'vite-stage'), server: { port: 5383, strictPort: false, host: '127.0.0.1' } })
await server.listen()
const base = server.resolvedUrls.local[0]
console.log(`server ${base}`)
const report = { base, errors: [], shots: [] }
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
  })

  async function open(query, size = [1920, 1080]) {
    const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`) })
    page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`))
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`) })
    await page.goto(`${base}stage.html?${query}${model ? `&model=${model}` : ''}`, { waitUntil: 'load', timeout: 120000 })
    await page.waitForFunction(() => window.__stage !== undefined, null, { timeout: 120000 })
    await page.evaluate(() => window.__stage.ready)

    return { page, context, errors }
  }

  function note(name, errors, extra = {}) {
    for (const e of errors) report.errors.push(`${name}: ${e}`)
    report.shots.push({ name, ...extra })
    console.log(`${name}${errors.length ? `  ERRORS: ${errors.join(' | ')}` : ''}${Object.keys(extra).length ? `  ${JSON.stringify(extra)}` : ''}`)
  }

  if (want('steps')) {
    const clean = flag('--clean')
    const { page, context, errors } = await open(`still=1&${clean ? 'clean=1' : 'guides=1'}`)
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
    })
    console.log(`gpu ${gpu}`)
    console.log(`stage ${JSON.stringify(await page.evaluate(() => window.__stage.debug()))}`)
    const steps = await page.evaluate(() => window.__stage.steps())
    for (const s of steps) {
      const key = `${s.slide}/${s.step}`
      if (only && !only.has(key)) continue
      await page.evaluate(([a, b]) => window.__stage.goto(a, b, true), [s.slide, s.step])
      await page.waitForTimeout(80)
      const name = `step-${String(s.slide).padStart(2, '0')}-${s.step}`
      await page.screenshot({ path: join(outDir, `${name}.png`) })
      note(name, errors.splice(0), { pose: s.pose, label: s.label })
    }
    await context.close()
  }

  if (want('poses')) {
    for (const size of [[1920, 1080], [1366, 768]]) {
      const { page, context, errors } = await open('still=1&guides=1', size)
      for (const pose of POSES) {
        const [slide, step] = STILL_CUES[pose]
        await page.evaluate(([a, b]) => window.__stage.goto(a, b, true), [slide, step])
        await page.waitForTimeout(80)
        const name = `pose-${pose}-${size[0]}`
        await page.screenshot({ path: join(outDir, `${name}.png`) })
        note(name, errors.splice(0))
      }
      await context.close()
    }
  }

  if (want('stills') && !model) {
    const stillDir = join(root, 'public', 'models', 'stills')
    mkdirSync(stillDir, { recursive: true })
    const { page, context, errors } = await open('still=1&clean=1')
    for (const pose of POSES) {
      const [slide, step] = STILL_CUES[pose]
      await page.evaluate(([a, b]) => window.__stage.goto(a, b, true), [slide, step])
      await page.waitForTimeout(80)
      await page.screenshot({ path: join(stillDir, `${pose}.jpg`), type: 'jpeg', quality: 86 })
      note(`still-${pose}`, errors.splice(0), { from: `${slide}/${step}` })
    }
    await context.close()
  }

  if (want('motion')) {
    // Live mode, the way a presenter sees it: glide from the title to checkout, then the queue spills.
    {
      const { page, context, errors } = await open('slide=1&step=0')
      await page.waitForTimeout(500)
      await page.evaluate(() => {
        // In-page clock: when the step was applied, when the stage first said it had settled, the longest frame.
        const m = { start: performance.now(), settledAt: 0, longest: 0 }
        window.__motion = m
        let last = m.start
        const tick = (now) => {
          m.longest = Math.max(m.longest, now - last)
          last = now
          if (!m.settledAt && window.__stage.settled()) m.settledAt = now - m.start
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
        void window.__stage.goto(6, 0, false)
      })
      await page.waitForTimeout(600)
      await page.screenshot({ path: join(outDir, 'motion-mid-glide.png') })
      await page.waitForTimeout(600 + 2000)
      await page.screenshot({ path: join(outDir, 'motion-mid-playback.png') })
      // isSettled() must turn true once the segment and the hatch that follows it are done, and not before.
      await page.waitForFunction(() => window.__motion.settledAt > 0, null, { timeout: 30000, polling: 50 })
      const m = await page.evaluate(() => window.__motion)
      console.log(`settled ${(m.settledAt / 1000).toFixed(2)} s after the step was applied (glide 1.2 s + segment); longest frame ${m.longest.toFixed(0)} ms`)
      await page.screenshot({ path: join(outDir, 'motion-after-playback.png') })
      note('motion', errors)
      await context.close()
    }
    // The staff member half way to counter 3: the route ahead of them solid, the way walked a quiet trail.
    {
      const { page, context, errors } = await open('slide=7&step=1')
      await page.waitForTimeout(500)
      await page.evaluate(() => { void window.__stage.goto(7, 2, false) })
      await page.waitForTimeout(1200 + 2600)
      await page.screenshot({ path: join(outDir, 'motion-dispatch.png') })
      note('motion dispatch', errors)
      await context.close()
    }
    // Frame rate over 5 s that start the moment the step is applied: the glide, then the queue spilling.
    for (const [from, to, what] of [[[5, 2], [6, 0], 'glide + queue_spill'], [[2, 0], [2, 5], 'journey'], [[1, 0], [1, 0], 'overview idle']]) {
      const { page, context, errors } = await open(`slide=${from[0]}&step=${from[1]}`)
      await page.waitForTimeout(1500)
      const fps = await page.evaluate(async ([a, b]) => {
        void window.__stage.goto(a, b, false)
        return window.__stage.fps(5000)
      }, to)
      const dbg = await page.evaluate(() => window.__stage.debug())
      note(`fps ${what}`, errors, { fps: Number(fps.toFixed(1)), drawCalls: dbg.drawCalls, pixelRatio: dbg.pixelRatio })
      await context.close()
    }
  }

  if (want('determinism')) {
    const { page, context, errors } = await open('still=1&clean=1')
    await page.evaluate(() => window.__stage.goto(4, 2, true))
    const a = await page.screenshot()
    await page.evaluate(() => window.__stage.goto(1, 0, true))
    await page.evaluate(() => window.__stage.goto(4, 2, true))
    const b = await page.screenshot()
    await page.evaluate(() => window.__stage.goto(6, 1, true))
    const c = await page.screenshot()
    await page.evaluate(() => window.__stage.goto(6, 2, true))
    const d = await page.screenshot()
    note('determinism', errors, { sameStepSamePixels: a.equals(b), spillDiffersFromFold: !c.equals(d) })
    await context.close()
  }
} finally {
  if (browser) await browser.close()
  await server.close()
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2))
  console.log(`errors: ${report.errors.length}`)
  console.log('browser closed, server stopped')
}
