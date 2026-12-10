// Open a deployed copy of the demo video page and prove it plays by itself, and that its sound works.
// node scripts/gates/demo-check.mjs <deck url> [outDir]
// First pass: Chrome's strictest autoplay policy and nothing clicked, so a playing video is a real
// autoplay. It must start silent with the invitation to turn the sound on showing; one click on that
// must give sound that Chrome is really decoding. Second pass: a browser that allows sound from the
// start (as Chrome does for sites a person visits often) must start with the sound already on.
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { ROOT } from './lib.mjs'

const url = process.argv[2]
if (!url) throw new Error('usage: demo-check.mjs <deck url> [outDir]')
const pageUrl = `${url.endsWith('/') ? url : `${url}/`}demo/`
const outDir = path.resolve(process.argv[3] ?? path.join(ROOT, '.tmp', 'shots', 'live'))
fs.mkdirSync(outDir, { recursive: true })
const MAX_SECONDS = 30
const VIEWS = [
  { name: 'desktop', width: 1920, height: 1080 },
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'phone sideways', width: 844, height: 390 },
]

const lines = []
let failed = false
const check = (ok, text) => {
  if (!ok) failed = true
  lines.push(`${ok ? 'ok  ' : 'FAIL'} ${text}`)
}

const state = () => {
  const v = document.querySelector('video')
  const sound = document.getElementById('sound')
  const root = document.documentElement
  const box = v.getBoundingClientRect().toJSON()
  const bar = document.querySelector('.bar').getBoundingClientRect().toJSON()
  return {
    paused: v.paused,
    muted: v.muted,
    loop: v.loop,
    time: v.currentTime,
    duration: v.duration,
    size: `${v.videoWidth}x${v.videoHeight}`,
    src: v.currentSrc,
    audioBytes: v.webkitAudioDecodedByteCount ?? -1,
    scrolls: root.scrollHeight > root.clientHeight || root.scrollWidth > root.clientWidth,
    box,
    invite: sound.classList.contains('is-inviting') && sound.getBoundingClientRect().width > 0,
    // The controls must be on screen and beside the picture (under it, or next to it on a sideways phone), never on it.
    barClear: (bar.top >= box.bottom - 1 || bar.left >= box.right - 1) && bar.top >= 0 && bar.bottom <= window.innerHeight + 1 && bar.left >= 0 && bar.right <= window.innerWidth + 1,
    soundLabel: sound.textContent.trim(),
    fullscreen: document.fullscreenElement?.id ?? '',
  }
}

async function open(browser, view) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const problems = []
  page.on('console', (msg) => msg.type() === 'error' && problems.push(`console error: ${msg.text()}`))
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`))
  page.on('requestfailed', (req) => problems.push(`request failed: ${req.url()}`))
  const response = await page.goto(pageUrl, { waitUntil: 'load' })
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 1, null, { timeout: 60_000 }).catch(() => {})
  return { context, page, problems, status: response?.status() }
}

try {
  const strict = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=document-user-activation-required'] })
  try {
    for (const view of VIEWS) {
      const { context, page, problems, status } = await open(strict, view)
      check(status === 200, `${view.name}: page ${status} ${pageUrl}`)
      const a = await page.evaluate(state)
      await page.waitForTimeout(1500)
      const later = await page.evaluate(() => document.querySelector('video').currentTime)
      check(!a.paused && later > a.time, `${view.name}: playing with no click (paused ${a.paused}, ${a.time.toFixed(2)} s then ${later.toFixed(2)} s)`)
      check(a.muted && a.loop && a.invite && a.barClear, `${view.name}: starts silent, loops ${a.loop}, "${a.soundLabel}" showing ${a.invite}, controls beside the picture and on screen ${a.barClear}`)
      check(a.duration > 20 && a.duration <= MAX_SECONDS, `${view.name}: length ${a.duration.toFixed(2)} s (limit ${MAX_SECONDS}), ${a.size}, ${a.src.split('/').pop()}`)
      check(!a.scrolls, `${view.name}: fits the ${view.width}x${view.height} window without scrolling`)
      // The picture uses most of the screen's limiting side: its width, or on a sideways phone its height.
      const roomy = a.box.width > view.width * 0.8 || a.box.height > view.height * 0.75
      check(roomy && a.box.left >= 0 && a.box.top >= 0 && a.box.right <= view.width + 1 && a.box.bottom <= view.height + 1, `${view.name}: video is ${Math.round(a.box.width)}x${Math.round(a.box.height)} on screen`)
      await page.screenshot({ path: path.join(outDir, `demo-${view.name}.png`) })

      // One real click on the invitation.
      await page.click('#sound')
      await page.waitForTimeout(2000)
      const b = await page.evaluate(state)
      check(!b.muted && !b.paused && !b.invite, `${view.name}: after one tap the sound is on (muted ${b.muted}, paused ${b.paused}, invitation gone ${!b.invite}, button now says "${b.soundLabel}")`)
      check(b.time > 1 && b.time < 4, `${view.name}: the film restarted for the sound (${b.time.toFixed(2)} s in, 2 s after the tap)`)
      check(b.audioBytes > 10_000, `${view.name}: Chrome decoded ${b.audioBytes} bytes of audio`)
      await page.click('#sound')
      await page.waitForTimeout(300)
      const c = await page.evaluate(state)
      check(c.muted && !c.paused && c.invite, `${view.name}: "Mute" silences it and keeps it playing`)

      // Sound back on a second time carries on from where it was: only the first time starts the film again.
      await page.waitForTimeout(1200)
      await page.keyboard.press('m')
      await page.waitForTimeout(500)
      const d = await page.evaluate(state)
      check(!d.muted && !d.paused && d.time > c.time + 1, `${view.name}: the M key turns sound back on without starting again (${c.time.toFixed(2)} s then ${d.time.toFixed(2)} s)`)

      // Paused part-way, muted, then sound on again: it stays paused until Play.
      await page.click('#sound')
      await page.click('#toggle')
      await page.click('#sound')
      await page.waitForTimeout(300)
      const e = await page.evaluate(state)
      await page.click('#toggle')
      await page.waitForTimeout(600)
      const f = await page.evaluate(state)
      check(e.paused && !e.muted && !f.paused && !f.muted && f.time > e.time, `${view.name}: sound turned on while paused leaves it paused (${e.paused}); Play then carries on with sound (${e.time.toFixed(2)} s then ${f.time.toFixed(2)} s)`)

      // Full screen takes the controls along.
      await page.click('#full')
      await page.waitForTimeout(700)
      const g = await page.evaluate(state)
      check(g.fullscreen === 'stage' && g.barClear && !g.paused, `${view.name}: full screen shows the picture with its controls (element "${g.fullscreen}", controls clear ${g.barClear})`)
      await page.click('#full')
      await page.waitForTimeout(500)
      const h = await page.evaluate(state)
      check(h.fullscreen === '', `${view.name}: the same button leaves full screen`)
      check(problems.length === 0, `${view.name}: browser problems ${problems.length}${problems.length ? `: ${[...new Set(problems)].slice(0, 5).join(' | ')}` : ''}`)
      await context.close()
    }
  } finally {
    await strict.close()
  }

  const open_ = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] })
  try {
    const { context, page, problems } = await open(open_, VIEWS[0])
    await page.waitForTimeout(1000)
    const a = await page.evaluate(state)
    check(!a.paused && !a.muted && !a.invite && a.audioBytes > 10_000, `where sound is allowed from the start: playing ${!a.paused}, sound on ${!a.muted}, no invitation ${!a.invite}, ${a.audioBytes} bytes of audio decoded`)
    check(problems.length === 0, `where sound is allowed from the start: browser problems ${problems.length}`)
    await context.close()
  } finally {
    await open_.close()
  }

  // A phone asks for the file in pieces: the host must answer a byte range with 206 and the video type.
  const mp4 = `${pageUrl}omniflow-demo.mp4`
  const range = await fetch(mp4, { headers: { Range: 'bytes=0-1' } })
  await range.arrayBuffer()
  check(range.status === 206 && /video\/mp4/.test(range.headers.get('content-type') ?? ''), `range request: ${range.status} ${range.headers.get('content-type')} ${range.headers.get('content-range')}`)
} catch (error) {
  failed = true
  lines.push(`FAIL ${error.message.split('\n')[0]}`)
}
console.log(lines.join('\n'))
console.log(failed ? 'demo check FAILED' : `demo check passed: ${pageUrl}`)
process.exitCode = failed ? 1 : 0
