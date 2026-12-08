// Renders the Cycles reference of each judged shot into cook/refs/T01_overview.png ... T08_enter.png.
// usage: node scripts/blender-targets.mjs [--only S02,S05] [--samples 160] [--reuse] [--export-only] [--base http://localhost:5273]
//
// For each shot: opens the fixture state in the page, exports every solid in the frame, the floor pattern, the
// shader-drawn layers and the camera (blender/work/shots/<id>/), then runs blender/render_targets.py on it.
// The camera is read from the running page at export time, so a reframed shot only needs this script run again.
// --reuse renders the exports already on disk; --export-only stops before Blender.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_BASE, ROOT, parseArgs, readShots, rel, selectShots } from './harness-lib.mjs'
import { WORK, ensureWork, exportShot, launchBrowser, runBlender } from './blender-lib.mjs'

const USAGE = 'usage: node scripts/blender-targets.mjs [--only S02,S05] [--samples 160] [--reuse] [--export-only] [--base http://localhost:5273]'

let args
let shots
try {
  args = parseArgs(process.argv.slice(2), ['reuse', 'export-only'])
  shots = selectShots(readShots(), args.only)
} catch (e) {
  console.error(`blender-targets: ${e.message}\n${USAGE}`)
  process.exit(1)
}
const base = String(args.base ?? DEFAULT_BASE).replace(/\/+$/, '')
const samples = Number(args.samples ?? 160)
const shotsDir = join(WORK, 'shots')
ensureWork()

try {
  if (!args.reuse) {
    const browser = await launchBrowser()
    try {
      for (const shot of shots) {
        const started = Date.now()
        const meta = await exportShot(browser, shot.id, shotsDir, base)
        const c = meta.counts
        console.log(
          `${shot.id} exported in ${((Date.now() - started) / 1000).toFixed(0)} s: ${c.solids} solid meshes, ${c.figures} figures, ${c.overlay} shader-drawn, `
          + `${(meta.bytes / 1e6).toFixed(1)} MB, camera ${meta.camera.preset ?? '?'} fov ${meta.camera.fov.toFixed(1)}`
          + `${meta.pageErrors ? `, page errors: ${meta.pageErrors.slice(0, 2).join(' | ')}` : ''}`,
        )
      }
    } finally {
      await browser.close()
    }
  }
  if (!args['export-only']) {
    for (const shot of shots) {
      const dir = join(shotsDir, shot.id)
      if (!existsSync(join(dir, 'shot.json'))) throw new Error(`${shot.id}: no export in ${rel(dir)} (run without --reuse)`)
      const out = join(ROOT, 'cook/refs', `T${shot.id.slice(1)}_${shot.name}.png`)
      runBlender('render_targets.py', ['--dir', dir, '--out', out, '--samples', String(samples)], { quiet: true })
      const stats = JSON.parse(readFileSync(join(dir, 'render.json'), 'utf8'))
      console.log(`${shot.id} rendered ${rel(out)} in ${stats.renderSeconds} s (${stats.samples} samples, f/${stats.fstop}, ${(statSync(out).size / 1e6).toFixed(1)} MB) at ${new Date().toTimeString().slice(0, 5)}`)
    }
  }
} catch (e) {
  console.error(`blender-targets: ${e.message}`)
  process.exit(1)
}
