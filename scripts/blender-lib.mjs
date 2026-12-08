// Shared by blender-bake.mjs and blender-targets.mjs: drives the dev-only export in the page
// (src/scene/bake/exportScene.ts) with the same headless Chrome as the capture scripts, and runs Blender.
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_BASE, ROOT, SEED, launchBrowser, newPage, watchErrors } from './harness-lib.mjs'

export const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
/**
 * Temp files of Chrome, Playwright and Blender stay inside the project: the system drive on the build machine
 * has no room for them. Set before any browser or Blender starts.
 */
export const TEMP_DIR = join(ROOT, '.tmp')
mkdirSync(TEMP_DIR, { recursive: true })
process.env.TEMP = TEMP_DIR
process.env.TMP = TEMP_DIR
process.env.TMPDIR = TEMP_DIR
/** Exports and intermediate renders. Ignored by git: everything in it can be made again. */
export const WORK = join(ROOT, 'blender/work')
export const BAKE_DIR = join(ROOT, 'public/bake')

const READY_TIMEOUT_MS = 240_000
const EXPORT_TIMEOUT_MS = 180_000

export function ensureWork() {
  mkdirSync(WORK, { recursive: true })
  const ignore = join(WORK, '.gitignore')
  if (!existsSync(ignore)) writeFileSync(ignore, '*\n')
}

/** A page whose export calls write their files into `dir`, chunk by chunk. */
async function exportPage(browser, dir) {
  const page = await newPage(browser)
  const errors = watchErrors(page)
  mkdirSync(dir, { recursive: true })
  const started = new Set()
  await page.exposeFunction('__omniSave', (name, base64) => {
    if (!/^[\w.-]+$/.test(name)) throw new Error(`export: bad file name ${name}`)
    const file = join(dir, name)
    if (!started.has(name)) {
      rmSync(file, { force: true })
      started.add(name)
    }
    appendFileSync(file, Buffer.from(base64, 'base64'))
  })
  return { page, errors }
}

async function callExport(page, method) {
  await page.waitForFunction(() => window.__omniExport !== undefined, null, { timeout: READY_TIMEOUT_MS })
  return page.evaluate((m) => Promise.race([
    window.__omniExport[m](),
    new Promise((_, reject) => setTimeout(() => reject(new Error(`export ${m} timed out`)), 170_000)),
  ]), method, { timeout: EXPORT_TIMEOUT_MS })
}

/** The code-built store with lightmap coordinates. Returns its metadata, including the geometry hash. */
export async function exportStatic(dir, base = DEFAULT_BASE) {
  const browser = await launchBrowser()
  try {
    const { page, errors } = await exportPage(browser, dir)
    await page.goto(`${base}/?only=scene&fixture=1&export=1&ready=1&nobake=1`, { waitUntil: 'load' })
    await page.waitForFunction(() => window.__ready === true, null, { timeout: READY_TIMEOUT_MS })
    const meta = await callExport(page, 'staticModel')
    if (errors.length) meta.pageErrors = errors
    writeFileSync(join(dir, 'static.json'), `${JSON.stringify(meta, null, 2)}\n`)
    return meta
  } finally {
    await browser.close()
  }
}

/** Everything in one judged shot (fixture state) plus its camera, into `dir/<id>/`. */
export async function exportShot(browser, id, dir, base = DEFAULT_BASE) {
  const out = join(dir, id)
  const { page, errors } = await exportPage(browser, out)
  try {
    await page.goto(`${base}/?shot=${id}&seed=${SEED}&fixture=1&export=1`, { waitUntil: 'load' })
    await page.waitForFunction((want) => window.__ready === true && window.__shot?.id === want, id, { timeout: READY_TIMEOUT_MS })
    // A few frames more, so the camera cut, the shadow fit and late text glyphs have all landed.
    await page.waitForTimeout(1200)
    const meta = await callExport(page, 'shot')
    meta.shot = id
    meta.exportedAt = new Date().toISOString()
    if (errors.length) meta.pageErrors = errors
    writeFileSync(join(out, 'shot.json'), `${JSON.stringify(meta, null, 2)}\n`)
    return meta
  } finally {
    await page.close()
  }
}

export { launchBrowser }

/** Runs a Blender Python script headless. Throws when Blender exits non-zero. */
export function runBlender(script, args, { quiet = false } = {}) {
  if (!existsSync(BLENDER)) throw new Error(`Blender not found at ${BLENDER} (set BLENDER to its path)`)
  const result = spawnSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', join(ROOT, 'blender', script), '--', ...args], {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, OMNI_TEMP: TEMP_DIR },
  })
  const text = `${result.stdout ?? ''}${result.stderr ?? ''}`
  // Blender narrates every sample; keep the lines the scripts print themselves.
  const lines = text.split(/\r?\n/).filter((l) => l.startsWith('[omni]') || /Error|Traceback|^\s+File "/.test(l))
  if (!quiet || result.status !== 0) for (const l of lines) console.log(l)
  if (result.status !== 0) {
    writeFileSync(join(WORK, 'blender-last.log'), text)
    throw new Error(`blender ${script} failed with exit code ${result.status} (full log: blender/work/blender-last.log)`)
  }
  return lines
}
