// Screenshots of every slide and step of the deck, for the shell builder's look-and-fix passes.
//
//   node scripts/shell/shoot.mjs                 build, then every step at 1920x1080 and 1366x768
//   node scripts/shell/shoot.mjs --no-build      use the existing dist/
//   node scripts/shell/shoot.mjs --only 6        one slide (or --only 6/2 for one step)
//   node scripts/shell/shoot.mjs --sizes 1920x1080
//   node scripts/shell/shoot.mjs --nogl          WebGL off: the fallback path
//   node scripts/shell/shoot.mjs --query motion=off   extra query parameters
//
// Serves dist/ on a free loopback port (in process), opens each step with ?still=1 in system Chrome through
// playwright, waits for window.__deck.ready and settled(), saves PNGs to .tmp/shots/shell/<size>/, and
// reports overflow, text outside the viewport, text under the size floor, overlapping boxes, console
// errors and failed requests. Stops the server and the browser on every exit path.

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { serveDist } from '../gates/lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const opt = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const sizes = opt('--sizes', '1920x1080,1366x768')
  .split(',')
  .map((s) => s.split('x').map(Number))
  .map(([width, height]) => ({ width, height }))
const only = opt('--only', '')
const extraQuery = opt('--query', '')
const nogl = flag('--nogl')
const OUT = path.join(ROOT, '.tmp', 'shots', 'shell' + (nogl ? '-nogl' : ''))

const { SLIDES } = await import(pathToFileURL(path.join(ROOT, 'src', 'content', 'slides.ts')).href)

if (!flag('--no-build')) {
  console.log('building...')
  execFileSync(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' })
}

// In-process static server over dist/ (the lead's gate helper). 'vite preview' is not used: its process-lock
// scan hangs on this host while another builder's preview runs.
const server = await serveDist()
const base = server.url
let browser = null

const steps = []
for (const slide of SLIDES) {
  for (let k = 0; k < slide.steps.length; k++) {
    if (only) {
      const [s, st] = only.split('/').map(Number)
      if (slide.n !== s) continue
      if (st !== undefined && !Number.isNaN(st) && st !== k) continue
    }
    steps.push([slide.n, k])
  }
}

let problems = 0
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: nogl ? ['--disable-3d-apis', '--disable-gpu'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
  })
  for (const size of sizes) {
    const dir = path.join(OUT, `${size.width}`)
    fs.mkdirSync(dir, { recursive: true })
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 })
    const page = await context.newPage()
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
    page.on('pageerror', (e) => errors.push(`page error: ${e.message}`))
    page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url().replace(base, '')}`))
    const [s0, k0] = steps[0] ?? [1, 0]
    const query = ['still=1', extraQuery].filter(Boolean).join('&')
    await page.goto(`${base}?${query}#/${s0}/${k0}`, { waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__deck === 'object', null, { timeout: 60000 })
    await page.evaluate(() => window.__deck.ready)
    for (const [s, k] of steps) {
      await page.evaluate(([a, b]) => window.__deck.goto(a, b), [s, k])
      await page.waitForFunction(() => window.__deck.settled() === true, null, { timeout: 30000 }).catch(() => errors.push(`slide ${s} step ${k}: never settled`))
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
      const report = await page.evaluate(() => {
        const out = []
        const doc = document.documentElement
        if (doc.scrollWidth > innerWidth + 1) out.push(`scrolls sideways ${doc.scrollWidth}`)
        if (doc.scrollHeight > innerHeight + 1) out.push(`scrolls down ${doc.scrollHeight}`)
        const floor = innerWidth >= 1900 ? 18 : 12.8
        const shown = (el) => {
          let op = 1
          for (let p = el; p; p = p.parentElement) {
            const st = getComputedStyle(p)
            if (st.display === 'none' || st.visibility === 'hidden' || p.getAttribute('aria-hidden') === 'true' || p.hasAttribute('hidden')) return 0
            op *= Number(st.opacity)
          }
          return op
        }
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const text = n.textContent.trim()
          const el = n.parentElement
          if (!text || !el || shown(el) < 0.05) continue
          const r = document.createRange()
          r.selectNodeContents(n)
          const rect = r.getBoundingClientRect()
          const host = el.getBoundingClientRect()
          if (rect.width < 1 || (host.width <= 2 && host.height <= 2)) continue
          if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) out.push(`outside viewport: "${text.slice(0, 50)}"`)
          const fs = parseFloat(getComputedStyle(el).fontSize)
          if (fs < floor) out.push(`small text ${fs}px: "${text.slice(0, 50)}"`)
        }
        // Overlap between the boxes that carry words.
        const sel = '.slide:not(.is-leaving) :is(.head__title, .head__sub, .top .brand, .top .meta, .rcol, .foot, .gauge.is-on, .floor-label.is-on, .loop__label, .loop-corner, .stage-cap, .title-card, .title-pills, .journey, .value-chart, .value-side, .proof, .demos, .info)'
        const boxes = [...document.querySelectorAll(sel)]
          .filter((el) => shown(el) > 0.05)
          .map((el) => ({ el, r: el.getBoundingClientRect(), name: el.className.toString().split(' ')[0] }))
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]
            const b = boxes[j]
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue
            const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
            const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
            if (w > 4 && h > 4) out.push(`overlap ${a.name} x ${b.name} (${Math.round(w)}x${Math.round(h)})`)
          }
        return out
      })
      const file = path.join(dir, `${String(s).padStart(2, '0')}-${k}.png`)
      await page.screenshot({ path: file })
      const lines = [...new Set([...report, ...errors.splice(0)])]
      problems += lines.length
      console.log(`${size.width} ${s}/${k} ${lines.length ? 'PROBLEMS' : 'ok'}`)
      for (const l of lines) console.log(`    ${l}`)
    }
    await context.close()
  }
} finally {
  if (browser) await browser.close()
  await server.close()
}
console.log(`${problems} problem line(s). Shots in ${OUT}`)
process.exitCode = problems ? 1 : 0
