// Bakes sky light for the realtime store model, or checks that the bake on disk still fits the geometry.
// usage: node scripts/blender-bake.mjs [--samples 96] [--reuse] [--base http://localhost:5273]
//        node scripts/blender-bake.mjs --check
//
// Bake: exports the code-built store from the running dev server (static.glb with lightmap coordinates),
// runs blender/bake.py, and writes public/bake/sky.png and public/bake/manifest.json.
// --reuse bakes the export already in blender/work instead of asking the page for a new one.
// Check: exports again and compares the geometry hash with the manifest. Prints the single line
// "bake gate passed" and exits 0 only when they match.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_BASE, parseArgs, rel } from './harness-lib.mjs'
import { BAKE_DIR, WORK, ensureWork, exportStatic, runBlender } from './blender-lib.mjs'

const USAGE = 'usage: node scripts/blender-bake.mjs [--check] [--samples 96] [--reuse] [--base http://localhost:5273]'
const TEXTURE = 'sky.png'

function readManifest() {
  try {
    return JSON.parse(readFileSync(join(BAKE_DIR, 'manifest.json'), 'utf8'))
  } catch {
    return null
  }
}

async function check(base) {
  const manifest = readManifest()
  if (!manifest) {
    console.error('bake gate failed: public/bake/manifest.json is missing or unreadable')
    process.exit(1)
  }
  if (!existsSync(join(BAKE_DIR, manifest.file))) {
    console.error(`bake gate failed: public/bake/${manifest.file} is missing`)
    process.exit(1)
  }
  const digest = createHash('sha256').update(readFileSync(join(BAKE_DIR, manifest.file))).digest('hex')
  if (digest !== manifest.textureSha256) {
    console.error('bake gate failed: the texture on disk is not the one the manifest describes')
    process.exit(1)
  }
  const meta = await exportStatic(WORK, base)
  if (meta.hash !== manifest.hash) {
    console.error(`bake gate failed: geometry hash ${meta.hash.slice(0, 12)} differs from the baked ${String(manifest.hash).slice(0, 12)}; run node scripts/blender-bake.mjs`)
    process.exit(1)
  }
  console.log('bake gate passed')
}

async function bake(base, samples, reuse) {
  const started = Date.now()
  const meta = reuse ? JSON.parse(readFileSync(join(WORK, 'static.json'), 'utf8')) : await exportStatic(WORK, base)
  console.log(`${reuse ? 'reusing' : 'exported'} ${rel(join(WORK, 'static.glb'))}: ${meta.triangles} triangles, ${(meta.bytes / 1e6).toFixed(1)} MB, ${meta.lightmapDensity.toFixed(1)} texels per metre, hash ${meta.hash.slice(0, 12)}`)
  const out = join(WORK, TEXTURE)
  runBlender('bake.py', ['--glb', join(WORK, 'static.glb'), '--meta', join(WORK, 'static.json'), '--out', out, '--samples', String(samples)])
  const stats = JSON.parse(readFileSync(`${out}.json`, 'utf8'))
  mkdirSync(BAKE_DIR, { recursive: true })
  copyFileSync(out, join(BAKE_DIR, TEXTURE))
  const manifest = {
    file: TEXTURE,
    hash: meta.hash,
    textureSha256: createHash('sha256').update(readFileSync(out)).digest('hex'),
    size: stats.size,
    samples: stats.samples,
    texelsPerMetre: Number(meta.lightmapDensity.toFixed(2)),
    triangles: meta.triangles,
    device: stats.device,
    bakeSeconds: stats.seconds,
    bakedAt: new Date().toISOString(),
  }
  writeFileSync(join(BAKE_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const bytes = statSync(join(BAKE_DIR, TEXTURE)).size
  console.log(`wrote public/bake/${TEXTURE} (${(bytes / 1e6).toFixed(2)} MB, ${stats.size} px, ${stats.samples} samples) and public/bake/manifest.json in ${((Date.now() - started) / 1000).toFixed(0)} s`)
}

let args
try {
  args = parseArgs(process.argv.slice(2), ['check', 'reuse'])
} catch (e) {
  console.error(`blender-bake: ${e.message}\n${USAGE}`)
  process.exit(1)
}
const base = String(args.base ?? DEFAULT_BASE).replace(/\/+$/, '')
ensureWork()
try {
  if (args.check) await check(base)
  else await bake(base, Number(args.samples ?? 96), args.reuse === true)
} catch (e) {
  console.error(`blender-bake: ${e.message}`)
  process.exit(1)
}
