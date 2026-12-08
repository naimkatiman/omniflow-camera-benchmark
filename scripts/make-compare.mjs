// Builds the reference-against-render images the critics read.
// usage: node scripts/make-compare.mjs [--round r01] [--only S02,S05]
//
// For each shot, writes cook/compare/<round>/Sxx.jpg: one row per reference named for that shot in
// cook/SHOTS.md, the reference (from cook/refs) on the left and the round's still on the right, both
// fitted into cells of the same height. Without --round it reads cook/stills/latest.
// The layout is done by the cook skill's side-by-side.mjs, which needs ffmpeg on PATH.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { ROOT, parseArgs, readShots, rel, selectShots } from './harness-lib.mjs'

const USAGE = 'usage: node scripts/make-compare.mjs [--round r01] [--only S02,S05]'
const SIDE_BY_SIDE = join(homedir(), '.claude/skills/cook/scripts/side-by-side.mjs')
const CELL_HEIGHT = 720

let args
let shots
try {
  args = parseArgs(process.argv.slice(2))
  shots = selectShots(readShots(), args.only)
} catch (e) {
  console.error(`make-compare: ${e.message}\n${USAGE}`)
  process.exit(1)
}
if (!existsSync(SIDE_BY_SIDE)) {
  console.error(`make-compare: cook skill script not found at ${SIDE_BY_SIDE}`)
  process.exit(1)
}

const round = String(args.round ?? 'latest')
const stillsDir = join(ROOT, 'cook/stills', round)
const refsDir = join(ROOT, 'cook/refs')
const outDir = join(ROOT, 'cook/compare', round)
if (!existsSync(stillsDir)) {
  console.error(`make-compare: ${rel(stillsDir)} does not exist: capture the round first`)
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })
const refFiles = readdirSync(refsDir)

let failed = 0
for (const shot of shots) {
  const still = join(stillsDir, `${shot.id}.png`)
  if (!existsSync(still)) {
    console.error(`${shot.id} skipped: ${rel(still)} is missing`)
    failed++
    continue
  }
  const refs = shot.refs.map((id) => ({ id, file: refFiles.find((f) => f.startsWith(`${id}_`)) }))
  const missing = refs.filter((r) => !r.file).map((r) => r.id)
  if (missing.length || refs.length === 0) {
    console.error(`${shot.id} skipped: no reference image in cook/refs for ${missing.join(', ') || 'this shot'}`)
    failed++
    continue
  }
  const out = join(outDir, `${shot.id}.jpg`)
  const pairs = refs.flatMap((r) => [join(refsDir, r.file), still])
  const run = spawnSync(process.execPath, [SIDE_BY_SIDE, '--out', out, '--height', String(CELL_HEIGHT), ...pairs], { encoding: 'utf8' })
  if (run.status !== 0) {
    console.error(`${shot.id} failed: ${(run.stderr || run.stdout || String(run.error ?? '')).trim().split('\n')[0]}`)
    failed++
    continue
  }
  console.log(`${shot.id} ${rel(out)}  ${refs.map((r) => r.id).join(', ')} against ${rel(still)}`)
}
if (failed) process.exit(1)
