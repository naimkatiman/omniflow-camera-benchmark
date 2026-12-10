// Films the closing shot of the demo video: the live twin's analytics dashboard, read only.
// node scripts/video/capture-dashboard.mjs
//
// The dashboard is still once it has loaded, so the camera move is made by the browser itself: each frame
// scales and shifts the page with a CSS transform and takes one screenshot. Text is drawn again at every
// zoom, so it stays sharp, where enlarging a single screenshot would blur it.
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, launch } from '../gates/lib.mjs'
import { DASHBOARD_AT, DASHBOARD_CAMERA, DASHBOARD_URL, END } from './cues.mjs'

const OUT = path.join(ROOT, '.tmp', 'demo')
const FRAMES = path.join(OUT, 'dashboard')
const FPS = 30
const W = 1920
const H = 1080
/** Frames beyond the shot's own length, so the transition into it has picture to use. */
const SPARE_S = 1
const length = (END - DASHBOARD_AT) / 1000 + SPARE_S
const count = Math.round(length * FPS)

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const mix = (a, b, p) => a + (b - a) * p
/** The part of the page in view at time t, as x, y and width in page pixels (height follows at 16:9). */
function view(t) {
  const { hold, move, frame } = DASHBOARD_CAMERA
  // A slow push on the whole page while it is read, then the glide in, then it holds: any drift after the
  // glide would push the "Medians of 30 simulated runs" caption out of the top-left corner.
  const startW = W * mix(1, 0.98, Math.min(1, t / hold))
  const start = { x: (W - startW) / 2, y: (H - (startW * H) / W) / 2, width: startW }
  const p = ease((t - hold) / move)
  return { x: mix(start.x, frame.x, p), y: mix(start.y, frame.y, p), width: mix(start.width, frame.width, p), glide: p }
}

fs.mkdirSync(FRAMES, { recursive: true })
for (const name of fs.readdirSync(FRAMES)) fs.unlinkSync(path.join(FRAMES, name))

const browser = await launch()
const problems = []
try {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'no-preference' })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`))
  const response = await page.goto(DASHBOARD_URL, { waitUntil: 'networkidle' })
  if (!response || response.status() !== 200) throw new Error(`dashboard answered ${response?.status()}`)
  await page.mouse.move(W - 2, H - 2)
  await page.waitForTimeout(3000)
  const text = await page.evaluate(() => document.body.innerText)
  for (const needed of ['Simulation', 'Walkway blocked', 'with OmniFlow', 'without']) {
    if (!text.includes(needed)) throw new Error(`the dashboard no longer shows "${needed}": check the page before filming it`)
  }
  await page.addStyleTag({ content: 'html,body{overflow:hidden!important}html{transform-origin:0 0!important;will-change:transform}' })

  // The final view ends between the third and fourth result cards and just above the "Evidence" heading, so
  // slivers of both would sit on its right and bottom edges. They are shown whole in the opening view, then
  // fade as the camera glides past them.
  const tagged = await page.evaluate(() => {
    const card = document.querySelector('.db-figs__grid > :nth-child(4)')
    const heading = document.querySelector('.ev__head')
    if (!card || !heading || !card.textContent.includes('Shoppers served') || heading.textContent.trim() !== 'Evidence') return false
    card.setAttribute('data-film-fade', '')
    heading.setAttribute('data-film-fade', '')
    return true
  })
  if (!tagged) throw new Error('could not find the "Shoppers served" card and the "Evidence" heading to fade: check the page before filming it')

  for (let i = 0; i < count; i++) {
    const v = view(i / FPS)
    const z = W / v.width
    await page.evaluate(([x, y, s, fade]) => {
      document.documentElement.style.transform = `scale(${s}) translate(${-x}px, ${-y}px)`
      // A filter, not the opacity property: the page's own entrance animation holds opacity at 1.
      for (const el of document.querySelectorAll('[data-film-fade]')) el.style.filter = `opacity(${fade})`
    }, [v.x, v.y, z, 1 - v.glide])
    await page.screenshot({ path: path.join(FRAMES, `d${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 })
  }
  const last = view(length)
  console.log(`dashboard: ${count} frames, ${length.toFixed(2)} s at ${FPS} fps, final view ${Math.round(last.width)} px wide at ${Math.round(last.x)},${Math.round(last.y)} (zoom ${(W / last.width).toFixed(2)})`)
  console.log(`page shows: ${text.split('\n').filter(Boolean).slice(3, 4).join(' ').slice(0, 160)}`)
  console.log(`browser problems: ${problems.length}`)
  for (const p of [...new Set(problems)].slice(0, 10)) console.log(p)
} finally {
  await browser.close()
}
