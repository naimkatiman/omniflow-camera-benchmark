// Copies the concourse, console and camera evidence pages into the built twin, so one deployment serves them all.
// usage: node scripts/assemble-site.mjs [--sites ../omniflow-sites] [--dist dist]
// Run after `npm run build`. The pages land in <dist>/concourse/ with the files they load beside them.
import { cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

const args = process.argv.slice(2)
const value = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const sites = resolve(value('--sites', join(process.cwd(), '..', 'omniflow-sites')))
const dist = resolve(value('--dist', 'dist'))
const from = join(sites, 'public')
const to = join(dist, 'concourse')

// Builders' sample sheets: not pages of the product.
const SKIP = [/^shell-demo(\.html|[\\/]|$)/, /^world-demo\./]
const MUST = ['index.html', 'console.html', 'benchmark.html', 'omniflow.css', 'omniflow-switch.js', 'favicon.svg']

const stop = (msg) => { console.error(`ASSEMBLE FAILED: ${msg}`); process.exit(1) }
if (!existsSync(join(dist, 'index.html'))) stop(`${dist} holds no built twin; run npm run build first`)
if (!existsSync(from)) stop(`no pages at ${from}`)

rmSync(to, { recursive: true, force: true })
cpSync(from, to, { recursive: true, filter: (src) => !SKIP.some((re) => re.test(relative(from, src))) })

for (const file of MUST) if (!existsSync(join(to, file))) stop(`${file} is missing from ${to}`)
const count = (dir) => readdirSync(dir).reduce((n, name) => {
  const path = join(dir, name)
  return n + (statSync(path).isDirectory() ? count(path) : 1)
}, 0)
console.log(`assembled: ${count(to)} files from ${from} into ${to.split(sep).slice(-2).join('/')}`)
