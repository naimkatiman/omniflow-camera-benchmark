// The shared OmniFlow shell lives in three places and must be the same bytes in each:
//   public/            the concourse, console and evidence pages (this repo)
//   live/site/         the mobile trial (this repo)
//   <twin>/public/shell/   the checkout analysis page and the store twin (the twin repo)
// Prints the SHA-256 of every copy and exits 1 when a file differs or is missing.
//
// Each file has one place it is made in, and --write copies from there to the other two:
//   the page shell (styles, switcher, interface parts, icon, typeface) is written in this repo's public/;
//   the 3D world kit (omniflow-world.js, the figure files, the baked sky light, the three.js build it imports)
//   is built in the twin repo by `npm run build:kit`, into <twin>/public/shell/.
//
// usage: node scripts/check-shell.mjs            compare
//        node scripts/check-shell.mjs --write    copy each file from where it is made over the other two, then compare
// The twin repo is expected beside this one as ../omniflow; set OMNIFLOW_TWIN to point elsewhere.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const twin = resolve(process.env.OMNIFLOW_TWIN || join(repo, '..', 'omniflow'))
const PUBLIC = join(repo, 'public')
const TRIAL = join(repo, 'live', 'site')
const TWIN_SHELL = join(twin, 'public', 'shell')
const COPIES = [PUBLIC, TRIAL, TWIN_SHELL]

const SHELL = ['omniflow.css', 'omniflow-switch.js', 'omniflow-ui.js', 'favicon.svg', 'plus-jakarta-sans-latin-wght-normal.woff2']
const WORLD = ['omniflow-world.js', 'figures.glb', 'figures.json', 'sky.png', 'sky.json', 'vendor/three.module.js', 'vendor/three.core.js', 'vendor/LICENSE']
const FILES = [...SHELL.map((file) => ({ file, source: PUBLIC })), ...WORLD.map((file) => ({ file, source: TWIN_SHELL }))]

if (process.argv.includes('--write')) {
  for (const { file, source } of FILES) {
    const from = join(source, file)
    if (!existsSync(from)) continue
    for (const dir of COPIES) {
      if (dir === source) continue
      const to = join(dir, file)
      mkdirSync(dirname(to), { recursive: true })
      copyFileSync(from, to)
    }
  }
}

const sha = (path) => (existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : null)
let failed = false
for (const { file, source } of FILES) {
  const sums = COPIES.map((dir) => sha(join(dir, file)))
  const same = sums.every((s) => s !== null && s === sums[0])
  if (!same) failed = true
  console.log(`${same ? 'same  ' : 'DIFFER'} ${file}`)
  COPIES.forEach((dir, i) => console.log(`  ${sums[i] ?? 'missing'.padEnd(64)}  ${join(dir, file)}${dir === source ? '  (made here)' : ''}`))
}
console.log(failed
  ? 'check-shell: FAIL, the copies differ. Edit or build each file where it is made (see the top of this script) and run with --write.'
  : `check-shell: PASS, ${FILES.length} files identical in ${COPIES.length} places`)
process.exitCode = failed ? 1 : 0
