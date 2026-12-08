// Builds the world kit and lays out everything a page needs beside it in public/shell:
//   omniflow-world.js            src/kit as one ES module (vite.kit.config.ts)
//   figures.glb, figures.json    the figure crowd's meshes, from public/models
//   sky.png                      the baked sky light of the store, from public/bake
//   vendor/three.module.js, vendor/three.core.js, vendor/LICENSE   the three.js build the module imports
// Then checks the module: it imports three from ./vendor/three.module.js and nothing else, and carries no React.
// The sites repo copies these with its scripts/check-shell.mjs --write.
//
// usage: npm run build:kit
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(repo, 'public', 'shell')
const KIT = 'omniflow-world.js'
const THREE_BESIDE = './vendor/three.module.js'

await build({ configFile: join(repo, 'vite.kit.config.ts'), logLevel: 'warn' })

mkdirSync(join(out, 'vendor'), { recursive: true })
const COPIES = [
  ['public/models/figures.glb', 'figures.glb'],
  ['public/models/figures.json', 'figures.json'],
  ['public/bake/sky.png', 'sky.png'],
  // The bake's manifest: the module reads it to tell whether the bake belongs to the geometry it was built with.
  ['public/bake/manifest.json', 'sky.json'],
  ['node_modules/three/build/three.module.js', 'vendor/three.module.js'],
  ['node_modules/three/build/three.core.js', 'vendor/three.core.js'],
  ['node_modules/three/LICENSE', 'vendor/LICENSE'],
]
for (const [from, to] of COPIES) copyFileSync(join(repo, from), join(out, to))

const code = readFileSync(join(out, KIT), 'utf8')
const problems = []
// Import statements only: a line that begins with the keyword. A warning text may say `from "srgb-linear"` too.
const imports = [...code.matchAll(/^import\s[^\n]*?\bfrom\s*["']([^"']+)["']/gm)].map((m) => m[1])
const sideEffects = [...code.matchAll(/^import\s*["']([^"']+)["']/gm)].map((m) => m[1])
const specifiers = [...new Set([...imports, ...sideEffects])]
if (!specifiers.includes(THREE_BESIDE)) problems.push(`the module does not import ${THREE_BESIDE}`)
for (const s of specifiers) if (s !== THREE_BESIDE) problems.push(`unexpected import "${s}"`)
if (/\bimport\s*\(/.test(code)) problems.push('the module has a dynamic import')
for (const mark of ['react.element', 'react-dom', 'useLayoutEffect', '__SECRET_INTERNALS', 'jsx-runtime']) {
  if (code.includes(mark)) problems.push(`React is in the output (found "${mark}")`)
}
for (const mark of ['eval(', 'new Function(', 'new Worker(']) {
  if (code.includes(mark)) problems.push(`not safe under a strict content security policy: found "${mark}"`)
}
// The bundled glTF loader makes a blob address only for an image embedded in a model. figures.glb has none
// (0 images, 0 textures), so that path never runs and a page needs no `img-src blob:`.
const notes = code.includes('createObjectURL') ? ['createObjectURL is present (glTF loader, embedded images only; figures.glb has none)'] : []

const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16)
for (const file of [KIT, ...COPIES.map(([, to]) => to)]) {
  const path = join(out, file)
  console.log(`${String(statSync(path).size).padStart(9)}  ${sha(path)}  public/shell/${file}`)
}
for (const note of notes) console.log(`build:kit: note, ${note}`)
if (problems.length > 0) {
  for (const p of problems) console.error(`build:kit: ${p}`)
  process.exitCode = 1
} else {
  console.log(`build:kit: PASS, ${KIT} imports only ${THREE_BESIDE}`)
}
