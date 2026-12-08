// Captures the eight judged screen states as stills and measures them.
// usage: node scripts/capture-stills.mjs [--round r01] [--fixture] [--only S02,S05] [--base http://localhost:5273]
//
// Writes cook/stills/<round>/Sxx.png, sheet.jpg, report.json and details.json, and the same under
// cook/stills/latest. report.json is what scripts/gate.mjs reads for the stills, words and perf gates.
// With --only, the other shots already in a folder's report are kept and the report takes the age of its oldest still.
// Exit code: 0 all shots ready, 1 a shot never became ready, 2 all ready but the engine did not reach a shot's state.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  DEFAULT_BASE, ROOT, SEED, decodePng, gpuString, launchBrowser, luminanceStdDev, measureWords, newPage,
  parseArgs, readShots, rel, selectShots, watchErrors,
} from './harness-lib.mjs'

const USAGE = 'usage: node scripts/capture-stills.mjs [--round r01] [--fixture] [--only S02,S05] [--base http://localhost:5273]'
const LOAD_TIMEOUT_MS = 30_000
/** S06 replays 25 simulated minutes on two arms and then runs 30 more seeds on the page before it is ready. */
const READY_TIMEOUT_MS = 240_000
const PERF_TIMEOUT_MS = 30_000
const MAX_ATTEMPTS = 2
/** Long enough for a file that was caught half-written to be finished. */
const RETRY_PAUSE_MS = 4000
/** Errors that come from the shared dev server reloading under another builder's edit, worth one more try. */
const TRANSIENT = /\[vite\]|dynamically imported module|Failed to fetch|ERR_ABORTED|Outdated Optimize Dep|page reloaded during capture|vite error overlay/i
const MAX_ERRORS = 20
const SHEET = { cols: 4, cellW: 960, cellH: 540, gap: 24 }

function shotUrl(base, id, fixture, perf) {
  return `${base}/?shot=${id}&seed=${SEED}${fixture ? '&fixture=1' : ''}${perf ? '&perf=1' : ''}`
}

function tidyErrors(errors) {
  const unique = [...new Set(errors.map((e) => (e.length > 300 ? `${e.slice(0, 300)}...` : e)))]
  return unique.length > MAX_ERRORS ? [...unique.slice(0, MAX_ERRORS), `and ${unique.length - MAX_ERRORS} more`] : unique
}

async function waitForShot(page, url, id) {
  await page.goto(url, { waitUntil: 'load', timeout: LOAD_TIMEOUT_MS })
  await page.waitForFunction((want) => window.__ready === true && window.__shot?.id === want, id, { timeout: READY_TIMEOUT_MS })
}

/** One attempt at one shot. Always leaves a screenshot behind, ready or not, so a failure can be looked at. */
async function attemptShot(browser, shot, opts, file) {
  const page = await newPage(browser)
  const errors = watchErrors(page)
  const startedAt = Date.now()
  let ready = false
  try {
    await waitForShot(page, shotUrl(opts.base, shot.id, opts.fixture, false), shot.id)
    ready = true
  } catch (e) {
    errors.push(`not ready after ${((Date.now() - startedAt) / 1000).toFixed(0)} s: ${String(e.message ?? e).split('\n')[0]}`)
  }
  let state = { shot: null, pageErrors: [], words: { visibleWords: 0, words: [], innerTextWords: 0 } }
  let stable = false
  let png = null
  try {
    const words = await page.evaluate(measureWords)
    const app = await page.evaluate(() => ({
      shot: window.__shot ?? null,
      pageErrors: window.__errors ?? [],
      overlay: document.querySelector('vite-error-overlay') !== null,
    }))
    state = { ...app, words }
    // The dev server draws its compile error over the whole page, in a shadow root the word count cannot see.
    if (app.overlay) errors.push('vite error overlay is covering the page: a source file does not compile')
    png = await page.screenshot({ path: file, type: 'png' })
    // A hot reload between ready and the screenshot would give a frame of a half-loaded page.
    stable = await page.evaluate((want) => window.__ready === true && window.__shot?.id === want, shot.id)
  } catch (e) {
    errors.push(`capture failed: ${String(e.message ?? e).split('\n')[0]}`)
  }
  await page.close()
  if (ready && !stable) errors.push('page reloaded during capture')
  return { ready: ready && stable, state, png, errors: [...state.pageErrors.map((e) => `app: ${e}`), ...errors] }
}

async function captureShot(browser, shot, opts, roundDir) {
  const file = join(roundDir, `${shot.id}.png`)
  let result = null
  let attempts = 0
  while (attempts < MAX_ATTEMPTS) {
    if (attempts > 0) await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS))
    attempts++
    result = await attemptShot(browser, shot, opts, file)
    if (!result.errors.some((e) => TRANSIENT.test(e))) break
  }
  const { ready, state, png, errors } = result
  let width = 0
  let height = 0
  let luminance = 0
  if (png) {
    const decoded = decodePng(png)
    width = decoded.width
    height = decoded.height
    luminance = Number(luminanceStdDev(decoded).toFixed(2))
  }
  if (state.shot && state.shot.wordBudget !== shot.wordBudget) {
    errors.push(`word budget differs: cook/SHOTS.md says ${shot.wordBudget}, src/harness/shots.ts says ${state.shot.wordBudget}`)
  }
  return {
    entry: {
      id: shot.id,
      file: rel(file),
      width,
      height,
      visibleWords: state.words.visibleWords,
      wordBudget: shot.wordBudget,
      luminanceStdDev: luminance,
      pageErrors: tidyErrors(errors),
      timeS: state.shot?.timeS ?? 0,
      reached: state.shot?.reached ?? false,
      capturedAt: new Date().toISOString(),
      fixture: opts.fixture,
    },
    detail: {
      id: shot.id,
      name: shot.name,
      ready,
      attempts,
      note: state.shot?.note ?? '',
      words: state.words.words,
      innerTextWords: state.words.innerTextWords,
      hasPng: png !== null,
    },
  }
}

async function capturePerf(browser, opts) {
  const page = await newPage(browser)
  let perf = null
  let gpu = 'unknown'
  try {
    await waitForShot(page, shotUrl(opts.base, 'S01', opts.fixture, true), 'S01')
    await page.waitForFunction(() => window.__perf !== undefined, null, { timeout: PERF_TIMEOUT_MS })
    perf = await page.evaluate(() => window.__perf)
    gpu = await gpuString(page)
  } catch (e) {
    console.error(`perf  failed: ${String(e.message ?? e).split('\n')[0]}`)
  }
  await page.close()
  return perf ? { frames: perf.frames, meanFrameMs: perf.meanFrameMs, p95FrameMs: perf.p95FrameMs, gpu } : null
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

/**
 * Writes report.json and details.json into one folder. A partial run (--only) keeps the
 * folder's other shots, and the report is dated by its oldest still so the gate's age
 * check cannot be refreshed by recapturing one shot.
 */
function writeReports(dir, captured, perf, opts) {
  const previous = opts.partial ? readJson(join(dir, 'report.json')) : null
  const previousDetails = opts.partial ? readJson(join(dir, 'details.json')) : null
  const entries = new Map()
  const details = new Map()
  for (const s of previous?.shots ?? []) {
    if (existsSync(join(ROOT, s.file))) entries.set(s.id, { ...s, capturedAt: s.capturedAt ?? previous.capturedAt })
  }
  for (const d of previousDetails?.shots ?? []) details.set(d.id, d)
  for (const c of captured) {
    entries.set(c.entry.id, { ...c.entry, file: rel(join(dir, `${c.entry.id}.png`)) })
    details.set(c.detail.id, c.detail)
  }
  const shots = [...entries.values()].sort((a, b) => a.id.localeCompare(b.id))
  const report = {
    capturedAt: shots.map((s) => s.capturedAt).sort()[0] ?? new Date().toISOString(),
    base: opts.base,
    round: opts.round,
    fixture: shots.some((s) => s.fixture),
    shots,
    perf: perf ?? previous?.perf ?? null,
  }
  writeFileSync(join(dir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  const detailList = [...details.values()].sort((a, b) => a.id.localeCompare(b.id))
  writeFileSync(join(dir, 'details.json'), `${JSON.stringify({ shots: detailList }, null, 2)}\n`)
  return report
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Contact sheet: every still of the round in a 4 by 2 grid with its id, composed in a page and saved as one JPEG. */
async function writeSheet(browser, dir, allShots, report) {
  const { cols, cellW, cellH, gap } = SHEET
  const cells = allShots.map((shot) => {
    const entry = report.shots.find((s) => s.id === shot.id)
    const has = entry && existsSync(join(dir, `${shot.id}.png`))
    const flags = !entry ? 'not captured' : [
      `${entry.visibleWords}/${entry.wordBudget} words`,
      entry.fixture ? 'fixture' : entry.reached ? null : 'state not reached',
      entry.pageErrors.length ? `${entry.pageErrors.length} errors` : null,
    ].filter(Boolean).join(' · ')
    const frame = has
      ? `<img src="${shot.id}.png" width="${cellW}" height="${cellH}">`
      : `<div class="missing" style="width:${cellW}px;height:${cellH}px"></div>`
    return `<figure>${frame}<figcaption><b>${shot.id} ${escapeHtml(shot.name)}</b><span>${escapeHtml(flags)}</span></figcaption></figure>`
  })
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: ${gap}px; background: #F4F5F7; color: #14171C; font: 500 22px system-ui, sans-serif; }
    main { display: grid; grid-template-columns: repeat(${cols}, ${cellW}px); gap: ${gap}px; }
    figure { margin: 0; }
    img, .missing { display: block; box-sizing: border-box; border: 1px solid #DDE1E6; background: #FFFFFF; }
    .missing { border-style: dashed; }
    figcaption { display: flex; justify-content: space-between; padding: 10px 2px 0; }
    b { font-weight: 700; } span { color: #5B6472; }
  </style><main>${cells.join('')}</main>`
  const tmp = join(dir, 'tmp-sheet.html')
  writeFileSync(tmp, html)
  const page = await browser.newPage({ viewport: { width: cols * cellW + (cols + 1) * gap, height: 600 }, deviceScaleFactor: 1 })
  try {
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' })
    await page.screenshot({ path: join(dir, 'sheet.jpg'), type: 'jpeg', quality: 90, fullPage: true })
  } finally {
    await page.close()
    rmSync(tmp, { force: true })
  }
}

function printShot(c) {
  const e = c.entry
  const status = !c.detail.ready ? 'NOT READY' : e.reached ? 'reached' : e.fixture ? 'fixture' : 'NOT REACHED'
  const over = e.visibleWords > e.wordBudget ? ' OVER' : ''
  const blank = e.luminanceStdDev > 12 ? '' : ' BLANK'
  console.log(
    `${e.id} ${c.detail.name.padEnd(9)} ${status.padEnd(11)} t=${Math.round(e.timeS)}s  words ${e.visibleWords}/${e.wordBudget}${over}  `
    + `lum ${e.luminanceStdDev.toFixed(1)}${blank}  errors ${e.pageErrors.length}  ${e.file}${c.detail.note ? `  (${c.detail.note})` : ''}`,
  )
  for (const err of e.pageErrors.slice(0, 3)) console.log(`      ${err}`)
}

async function main() {
  let args
  let allShots
  let shots
  try {
    args = parseArgs(process.argv.slice(2), ['fixture'])
    allShots = readShots()
    shots = selectShots(allShots, args.only)
  } catch (e) {
    console.error(`capture-stills: ${e.message}\n${USAGE}`)
    process.exit(1)
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 13)
  const opts = {
    base: String(args.base ?? DEFAULT_BASE).replace(/\/+$/, ''),
    round: String(args.round ?? `run-${stamp}`),
    fixture: args.fixture === true,
    partial: Boolean(args.only),
  }
  const roundDir = join(ROOT, 'cook/stills', opts.round)
  const latestDir = join(ROOT, 'cook/stills/latest')
  mkdirSync(roundDir, { recursive: true })
  mkdirSync(latestDir, { recursive: true })

  const browser = await launchBrowser()
  const captured = []
  let perf = null
  try {
    for (const shot of shots) {
      const c = await captureShot(browser, shot, opts, roundDir)
      if (c.detail.hasPng) copyFileSync(join(roundDir, `${shot.id}.png`), join(latestDir, `${shot.id}.png`))
      captured.push(c)
      printShot(c)
    }
    if (shots.some((s) => s.id === 'S01')) {
      perf = await capturePerf(browser, opts)
      if (perf) console.log(`perf  ${perf.frames} frames  mean ${perf.meanFrameMs.toFixed(1)} ms  p95 ${perf.p95FrameMs.toFixed(1)} ms  on ${perf.gpu}`)
    }
    // Each folder gets its own sheet: after a partial run, latest holds shots the round folder does not.
    await writeSheet(browser, roundDir, allShots, writeReports(roundDir, captured, perf, opts))
    await writeSheet(browser, latestDir, allShots, writeReports(latestDir, captured, perf, opts))
  } finally {
    await browser.close()
  }

  console.log(`wrote ${rel(join(roundDir, 'report.json'))}, ${rel(join(latestDir, 'report.json'))} and ${rel(join(roundDir, 'sheet.jpg'))}`)
  if (opts.fixture) console.log('fixture capture: the frames show the hand-made snapshot, not the engine. Good for testing the pipeline, not for the gates.')
  const notReady = captured.filter((c) => !c.detail.ready).map((c) => c.entry.id)
  const notReached = captured.filter((c) => c.detail.ready && !c.entry.reached && !c.entry.fixture).map((c) => c.entry.id)
  if (notReady.length) {
    console.error(`capture-stills: not ready: ${notReady.join(', ')}`)
    process.exit(1)
  }
  if (notReached.length) {
    console.error(`capture-stills: state not reached: ${notReached.join(', ')}`)
    process.exit(2)
  }
}

await main()
