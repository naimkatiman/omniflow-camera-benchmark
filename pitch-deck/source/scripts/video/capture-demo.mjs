// Records the deck playing a timed run of its own steps, for the short demo video.
// node scripts/video/capture-demo.mjs
//
// The page runs slowed down (DEMO_SCALE, default a sixteenth speed, about seven minutes for the run) so Chrome has time to draw and hand over
// every frame at 1920x1080: script clocks, timers and animation frames are scaled in the page, CSS
// transitions through the DevTools animation rate, and video elements through playbackRate.
// Each frame carries the deck's own clock as sixteen black or white squares in its top-left corner, so
// encode-demo.mjs places every frame by what it shows, not by when Chrome delivered it. (A screencast was
// tried first: Chrome queues its frames, and the picture fell behind the time stamps.)
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, serveDist, launch } from '../gates/lib.mjs'
import { CUES, DASHBOARD_AT, DASHBOARD_TAIL } from './cues.mjs'

/** The deck part of the video ends a little after the cut to the dashboard (capture-dashboard.mjs films that). */
const END = DASHBOARD_AT + DASHBOARD_TAIL

const S = Number(process.env.DEMO_SCALE ?? 0.0625)
/** The Blender title clip runs 5.5 s; the demo plays it faster. */
const HERO_RATE = 2
const OUT = path.join(ROOT, '.tmp', 'demo')
const FRAMES = path.join(OUT, 'frames')
/** Clock squares: BITS squares of CELL px, top-left corner. */
export const BITS = 16
export const CELL = 8


const initScript = `(() => {
  const S = ${S}, HERO = ${HERO_RATE}, BITS = ${BITS}, CELL = ${CELL};
  const realNow = performance.now.bind(performance);
  const p0 = realNow();
  performance.now = () => p0 + (realNow() - p0) * S;
  const realDateNow = Date.now.bind(Date);
  const d0 = realDateNow();
  Date.now = () => d0 + (realDateNow() - d0) * S;
  const raf = window.requestAnimationFrame.bind(window);
  // The frame time Chrome passes is already slowed by the DevTools animation rate, so callbacks get the
  // page's own scaled clock instead: one clock for every script-driven animation.
  window.requestAnimationFrame = (cb) => raf(() => cb(performance.now()));
  const st = window.setTimeout.bind(window);
  window.setTimeout = (fn, ms, ...rest) => st(fn, (ms || 0) / S, ...rest);
  const si = window.setInterval.bind(window);
  window.setInterval = (fn, ms, ...rest) => si(fn, (ms || 0) / S, ...rest);
  const rate = (v) => S * (v.classList.contains('hero') ? HERO : 1);
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.defaultPlaybackRate = rate(this);
    this.playbackRate = rate(this);
    if (this.classList.contains('hero') && !window.__demoT0) {
      this.addEventListener('playing', () => { window.__demoT0 = realDateNow(); window.__demoStart = performance.now(); }, { once: true });
    }
    return play.call(this);
  };
  si(() => {
    for (const v of document.querySelectorAll('video')) {
      const want = rate(v);
      if (Math.abs(v.playbackRate - want) > 1e-6) v.playbackRate = want;
    }
  }, 40);

  // The deck clock, in ms since the title clip started, as BITS squares (most significant first).
  const strip = document.createElement('div');
  strip.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;display:flex;pointer-events:none;contain:strict;width:' + BITS * CELL + 'px;height:' + CELL + 'px';
  const cells = [];
  for (let i = 0; i < BITS; i++) {
    const c = document.createElement('i');
    c.style.cssText = 'display:block;width:' + CELL + 'px;height:' + CELL + 'px;background:#000';
    strip.append(c);
    cells.push(c);
  }
  let shown = -1;
  const paint = () => {
    if (!strip.isConnected && document.documentElement) document.documentElement.append(strip);
    const ms = window.__demoStart === undefined ? 0 : Math.max(0, Math.min(2 ** BITS - 1, Math.round(performance.now() - window.__demoStart)));
    if (ms !== shown) {
      shown = ms;
      for (let i = 0; i < BITS; i++) cells[i].style.background = (ms >> (BITS - 1 - i)) & 1 ? '#fff' : '#000';
    }
    raf(paint);
  };
  raf(paint);
  window.__realDateNow = realDateNow;
  window.__realSetTimeout = st;
})();`

fs.mkdirSync(FRAMES, { recursive: true })
for (const name of fs.readdirSync(FRAMES)) fs.unlinkSync(path.join(FRAMES, name))

const server = await serveDist()
const browser = await launch()
const problems = []
let count = 0
try {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  await context.addInitScript(initScript)
  // The run stops at slide 8 and cuts to the dashboard, so the deck's slide counter would only confuse.
  await context.addInitScript(() => {
    const hide = () => {
      const style = document.createElement('style')
      style.textContent = '.meta__n{display:none!important}.meta__event{border:0!important;padding-left:0!important;margin-left:0!important}'
      document.head.append(style)
    }
    if (document.head) hide()
    else document.addEventListener('DOMContentLoaded', hide, { once: true })
  })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`))

  const cdp = await context.newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: S })
  await page.goto(server.url, { waitUntil: 'load' })
  await cdp.send('Animation.setPlaybackRate', { playbackRate: S })
  await page.waitForFunction(() => typeof window.__demoT0 === 'number', null, { timeout: 180_000 })
  const t0 = await page.evaluate(() => window.__demoT0)
  console.log(`title clip started; recording ${END / 1000} s of deck time at scale ${S}`)

  const cues = CUES.map(([at, slide, step]) => ({ due: t0 + at / S, slide, step }))
  const stopAt = t0 + (END + 250) / S
  while (Date.now() < stopAt) {
    while (cues.length && Date.now() >= cues[0].due) {
      const cue = cues.shift()
      await page.evaluate(([s, k]) => void window.__deck.goto(s, k), [cue.slide, cue.step])
    }
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, fromSurface: true, optimizeForSpeed: true })
    fs.writeFileSync(path.join(FRAMES, `f${String(count++).padStart(5, '0')}.jpg`), Buffer.from(shot.data, 'base64'))
  }

  // Self-check of the slow-down: a 400 ms CSS transition must take 400 / S ms of real time.
  const cssReal = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const el = document.createElement('div')
        el.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:1;transition:opacity 400ms linear'
        document.body.append(el)
        void el.offsetWidth
        const start = window.__realDateNow()
        el.addEventListener('transitionend', () => resolve(window.__realDateNow() - start), { once: true })
        el.style.opacity = '0'
        window.__realSetTimeout(() => resolve(-1), 30000)
      }),
  )
  const state = await page.evaluate(() => window.__deck.state())
  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify({ scale: S, end: END, cues: CUES, count, bits: BITS, cell: CELL }))
  console.log(`frames: ${count} captured, ${(count / (END / 1000)).toFixed(1)} per second of deck time`)
  console.log(`css transition check: 400 ms took ${cssReal} ms real (want about ${400 / S})`)
  console.log(`deck ended on slide ${state.slide} step ${state.step}`)
  console.log(`browser problems: ${problems.length}`)
  for (const p of [...new Set(problems)].slice(0, 10)) console.log(p)
} finally {
  await browser.close()
  await server.close()
}
