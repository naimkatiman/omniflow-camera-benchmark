// The shared OmniFlow shell lives in three places and must be the same bytes in each:
//   public/            the concourse, console and evidence pages (this repo)
//   live/site/         the mobile trial (this repo)
//   <twin>/public/shell/   the checkout analysis page and the store twin (the twin repo)
// Prints the SHA-256 of every copy and exits 1 when a file differs or is missing.
//
// usage: node scripts/check-shell.mjs            compare
//        node scripts/check-shell.mjs --write    copy public/ over the other two, then compare
// The twin repo is expected beside this one as ../omniflow; set OMNIFLOW_TWIN to point elsewhere.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const FILES = ['omniflow.css', 'omniflow-switch.js', 'favicon.svg', 'plus-jakarta-sans-latin-wght-normal.woff2']
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const twin = resolve(process.env.OMNIFLOW_TWIN || join(repo, '..', 'omniflow'))
const SOURCE = join(repo, 'public')
const COPIES = [SOURCE, join(repo, 'live', 'site'), join(twin, 'public', 'shell')]

if (process.argv.includes('--write')) {
  for (const dir of COPIES.slice(1)) {
    mkdirSync(dir, { recursive: true })
    for (const file of FILES) copyFileSync(join(SOURCE, file), join(dir, file))
  }
}

const sha = (path) => (existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : null)
let failed = false
for (const file of FILES) {
  const sums = COPIES.map((dir) => sha(join(dir, file)))
  const same = sums.every((s) => s !== null && s === sums[0])
  if (!same) failed = true
  console.log(`${same ? 'same  ' : 'DIFFER'} ${file}`)
  COPIES.forEach((dir, i) => console.log(`  ${sums[i] ?? 'missing'.padEnd(64)}  ${join(dir, file)}`))
}
console.log(failed ? 'check-shell: FAIL, the copies differ. Edit public/ and run with --write.' : `check-shell: PASS, ${FILES.length} files identical in ${COPIES.length} places`)
process.exitCode = failed ? 1 : 0
