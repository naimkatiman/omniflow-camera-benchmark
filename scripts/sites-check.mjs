// Checks that the public OmniFlow pages are one product: the shared shell is byte-identical in every deployment,
// and each page loads clean, stays inside its word limit, fits a phone, and uses the shared type, colours and switcher.
// usage: node scripts/sites-check.mjs [--live] [--sites <sites worktree>] [--shots <dir>]
//   default: serves the page files from this repo and the sites worktree on local ports
//   --live:  checks the published URLs instead (the shell copies are fetched and compared too)
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const value = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const live = flag('--live')
const twinRoot = process.cwd()
const sitesRoot = resolve(value('--sites', join(twinRoot, '..', 'omniflow-sites')))
const shots = value('--shots', null)

const LIVE = {
  // One address: the concourse pages and the trial are folders of the twin's deployment.
  pages: 'https://omniflow.m-naim.workers.dev/concourse',
  twin: 'https://omniflow.m-naim.workers.dev',
  trial: 'https://omniflow.m-naim.workers.dev/trial',
}
// The chrome, then the shared 3D world and interface parts every page draws with.
const SHELL_FILES = [
  'omniflow.css', 'omniflow-switch.js', 'favicon.svg',
  'omniflow-ui.js', 'omniflow-world.js', 'figures.glb', 'figures.json', 'sky.png', 'sky.json', 'vendor/three.module.js', 'vendor/three.core.js',
]
const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.csv': 'text/csv', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
  '.gz': 'application/gzip', '.webp': 'image/webp',
}
// The type and colour every page must share (src/theme/tokens.ts).
const FONT = 'plus jakarta sans'
const SYSTEM = 'rgb(47, 91, 234)'
const BANNED_FONT = /georgia|times|serif(?!\w)|consolas|courier|mono/i

function serve(root) {
  const base = resolve(root)
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let file = resolve(base, `.${path}`)
    if (file !== base && !file.startsWith(base + sep)) { res.writeHead(403).end(); return }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`
    if (!existsSync(file)) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${server.address().port}` })))
}
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16)

const servers = []
let origin = LIVE
if (!live) {
  const pages = await serve(join(sitesRoot, 'public'))
  const trial = await serve(join(sitesRoot, 'live', 'site'))
  const twin = await serve(join(twinRoot, 'public'))
  servers.push(pages.server, trial.server, twin.server)
  origin = { pages: pages.url, twin: twin.url, trial: trial.url }
}

// Two displays since 9 December: the simulation (the store twin) and the dashboard. The camera evidence and the mobile
// trial are in the switcher as the evidence behind them; concourse, console and analysis are out of the navigation.
const PAGES = [
  // 610 since round 6: the first screen gained the line for this run, each card's medians, each action's two moments
  // and its checked outcome; the evidence band under it grew by the measured relay run, the camera frame's key, the
  // re-run with the camera's error (six rows and its sentence), the video column of the link table and what it is
  // for, and the workings of the data figure. 720 since rounds 8 and 9: the benefit card's rows for a manager who acts
  // late, its line on the first screen, and the simulated 5G run of the trial's counts under the measured one. 735
  // since round 10: why that run is in milliseconds and the table beside it in seconds. 990 since 10 December: the
  // evidence became five cards, one per row of the organiser's scoring sheet, with five chips over them; the new
  // blocks read surge.json's ledger, space and outage sweep (978 words with the recorded keys), after the simulated
  // 5G relay block and other repeated lines were cut. 1200 since 10 December (rubric final): added the three real
  // measured 5G datasets (5g-dataset.json: Ookla H1 2026 U Mobile 5G, IFIP 2024, SIGCOMM 2022), the three brief
  // failure checks, and the labelled Malaysia retail cooling sustainability hypothesis (1169 words). 1250 since
  // round 14: an overclaim audit of the published page asked for what each figure rests on to be said beside it (the
  // saving against the same advice acted on late, that forecast accuracy is not yet measured, how often staff were
  // sent to look in each outage, that the who-list is assumed and the link settings are not measured). Those lines
  // came to about 90 words; about 45 were cut elsewhere (1242 words).
  // 1360 since 10 December (5G trace replay + live-video floor-check pass): adds the SIGCOMM 2022 engine/trial trace
  // replay summary in #ev-link and the floor-check impact sentence on 0-camera links.
  { key: 'dashboard', url: `${origin.twin}/dashboard/`, limit: 1360 },
]
// The twin is a built app: it is checked only against the published site. Its limit is on the words of the interface
// (.of). The 3D floor's own marks (staff tags S1 to S6, distance units, gauge counts: up to 28 tokens) are reported
// beside it and not limited: how many have mounted when the check reads depends on how fast the scene loads, so with
// them in the count the same build read 71 on one load and 88 on the next.
if (live) PAGES.push({ key: 'twin', url: `${origin.twin}/`, limit: 80, wordsIn: '.of' })

const failures = []
const fail = (msg) => { failures.push(msg); console.log(`  FAIL ${msg}`) }

// 1. The shared shell is the same bytes everywhere.
const copies = live
  ? [['pages', origin.pages], ['trial', origin.trial], ['twin', `${origin.twin}/shell`]]
  : [['pages', join(sitesRoot, 'public')], ['trial', join(sitesRoot, 'live', 'site')], ['twin', join(twinRoot, 'public', 'shell')]]
for (const file of SHELL_FILES) {
  const hashes = []
  for (const [name, base] of copies) {
    try {
      let buf
      if (live) {
        const res = await fetch(`${base}/${file}`)
        buf = Buffer.from(await res.arrayBuffer())
        // An error page or an empty body is not a copy of the file; name it instead of hashing it.
        if (!res.ok || buf.length === 0) { hashes.push([name, `HTTP ${res.status}, ${buf.length} bytes`]); continue }
      } else buf = readFileSync(join(base, file))
      hashes.push([name, sha(buf)])
    } catch { hashes.push([name, 'missing']) }
  }
  const same = hashes.every(([, h]) => h === hashes[0][1] && h !== 'missing')
  console.log(`shell ${file}: ${hashes.map(([n, h]) => `${n} ${h}`).join(', ')}`)
  if (!same) fail(`shell file ${file} differs between deployments`)
}

// 1b. One address: every tile of the page switcher points into the twin's deployment, and when published, answers.
const switcher = live
  ? await (await fetch(`${LIVE.twin}/shell/omniflow-switch.js`)).text()
  : readFileSync(join(twinRoot, 'public', 'shell', 'omniflow-switch.js'), 'utf8')
const tiles = [...switcher.matchAll(/href: '([^']+)'/g)].map((m) => m[1])
if (tiles.length !== 4) fail(`page switcher lists ${tiles.length} pages, expected the 2 displays and their 2 evidence pages`)
for (const href of tiles) {
  if (!href.startsWith(`${LIVE.twin}/`)) { fail(`switcher tile ${href} leaves the one address ${LIVE.twin}`); continue }
  if (!live) continue
  const res = await fetch(href, { redirect: 'manual' })
  console.log(`tile ${href}: HTTP ${res.status}`)
  if (res.status !== 200) fail(`switcher tile ${href} answers HTTP ${res.status}`)
}

// 2. Every page, at a desktop and a phone size.
if (shots) mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const page of PAGES) {
  for (const [label, width, height] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
    const tab = await browser.newPage({ viewport: { width, height } })
    const errors = []
    tab.on('pageerror', (e) => errors.push(`page error: ${e.message}`))
    tab.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
    tab.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`) })
    try {
      await tab.goto(page.url, { waitUntil: 'load', timeout: 45000 })
      // The switcher is a module of its own and starts after the page's own script: wait for it, not for a fixed time.
      await tab.waitForFunction(() => {
        const sw = document.querySelector('omniflow-switch')
        return !!(sw && sw.shadowRoot && sw.shadowRoot.querySelector('button'))
      }, null, { timeout: 20000 }).catch(() => {})
      await tab.waitForTimeout(2500)
    } catch (e) {
      fail(`${page.key} ${label}: did not load (${e.message.split('\n')[0]})`)
      await tab.close()
      continue
    }
    const m = await tab.evaluate(({ bannedSource, wordsIn }) => {
      const banned = new RegExp(bannedSource, 'i')
      const count = (text) => text.trim().split(/\s+/).filter(Boolean).length
      const all = count(document.body.innerText)
      const scope = wordsIn ? document.querySelector(wordsIn) : null
      const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 }
      const textEls = [...document.querySelectorAll('body *')].filter((el) => visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      const firstFont = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim().toLowerCase()
      const offFont = textEls.filter((el) => banned.test(firstFont(el)) || !firstFont(el).includes('plus jakarta sans')).map((el) => `${el.tagName.toLowerCase()}.${el.className} (${firstFont(el)})`)
      const upper = textEls.filter((el) => getComputedStyle(el).textTransform === 'uppercase').map((el) => `${el.tagName.toLowerCase()}.${el.className}`)
      const sw = document.querySelector('omniflow-switch')
      const primary = document.querySelector('.of-btn--primary')
      const unnamed = [...document.querySelectorAll('a[href], button, input, select, summary, [tabindex]')].filter(visible)
        .filter((el) => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.getAttribute('title') || (el.labels && el.labels.length))).length
      return {
        words: scope ? count(scope.innerText) : all,
        outside: scope ? all - count(scope.innerText) : 0,
        scopeMissing: !!wordsIn && !scope,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        offFont: [...new Set(offFont)].slice(0, 6), upper: [...new Set(upper)].slice(0, 6),
        switchCurrent: sw ? sw.getAttribute('current') : null,
        switchReady: !!(sw && sw.shadowRoot && sw.shadowRoot.querySelector('button')),
        brand: !!document.querySelector('.of-brand'),
        primaryBg: primary ? getComputedStyle(primary).backgroundColor : null,
        unnamed,
      }
    }, { bannedSource: BANNED_FONT.source, wordsIn: page.wordsIn ?? null })
    const tag = `${page.key} ${label}`
    console.log(`${tag}: words ${m.words}/${page.limit}${page.wordsIn ? ` in the interface, ${m.outside} floor marks outside it` : ''}, switch ${m.switchCurrent ?? 'none'}, errors ${errors.length}`)
    if (m.scopeMissing) fail(`${tag}: no ${page.wordsIn} element to count words in`)
    if (m.words > page.limit) fail(`${tag}: ${m.words} words visible, limit ${page.limit}`)
    if (errors.length) fail(`${tag}: ${errors.slice(0, 3).join(' | ')}`)
    if (m.overflow) fail(`${tag}: page is wider than the screen`)
    if (m.offFont.length) fail(`${tag}: text not in the shared typeface: ${m.offFont.join(', ')}`)
    if (m.upper.length) fail(`${tag}: uppercase text: ${m.upper.join(', ')}`)
    if (m.switchCurrent !== page.key) fail(`${tag}: page switcher missing or marks "${m.switchCurrent}" instead of "${page.key}"`)
    else if (!m.switchReady) fail(`${tag}: page switcher element did not start`)
    if (!m.brand) fail(`${tag}: no shared brand lockup (.of-brand)`)
    if (m.primaryBg && m.primaryBg !== SYSTEM) fail(`${tag}: primary button is ${m.primaryBg}, not ${SYSTEM}`)
    if (m.unnamed) fail(`${tag}: ${m.unnamed} controls without an accessible name`)
    if (shots) await tab.screenshot({ path: join(shots, `${page.key}-${label}.png`) })
    await tab.close()
  }
}
await browser.close()
for (const s of servers) s.close()

if (failures.length) {
  console.error(`SITES CHECK FAILED: ${failures.length} problems`)
  process.exit(1)
}
console.log(`sites check passed: ${PAGES.length} pages at 2 sizes, shell identical in ${copies.length} places${live ? ' (published)' : ''}`)
