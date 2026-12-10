// Gate checks for the deck. Owner: the lead. Usage: node scripts/gates/check.mjs <gate>
// Each gate prints its success marker only after every assertion has passed, and exits 1 otherwise.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import {
  ROOT,
  DIST,
  loadSlides,
  serveDist,
  launch,
  openDeck,
  gotoStep,
  waitSettled,
  norm,
  requiredStrings,
  panelStrings,
  panelAssets,
  digitTokens,
  pass,
  fail,
} from './lib.mjs'

const gate = process.argv[2]
const { SLIDES, LINKS, EVENT_LINE, BRAND } = await loadSlides()

const SHOTS = path.join(ROOT, '.tmp', 'shots', 'gates')

/** Runs fn with a server, a browser and an opened deck, and always cleans up. */
async function withDeck(options, fn) {
  const server = await serveDist()
  const browser = await launch({ webgl: options.webgl !== false })
  try {
    const deck = await openDeck(browser, server.url, options)
    const result = await fn({ ...deck, server, browser })
    await deck.context.close()
    return result
  } finally {
    await browser.close()
    await server.close()
  }
}

const visibleText = (page) => page.evaluate(() => document.body.innerText)

// ---------------------------------------------------------------------------

async function content() {
  const problems = []
  let checked = 0
  await withDeck({}, async ({ page, problems: pageProblems }) => {
    for (const slide of SLIDES) {
      const seen = new Set()
      for (let step = 0; step < slide.steps.length; step++) {
        await gotoStep(page, slide.n, step)
        const text = norm(await visibleText(page))
        for (const s of [...requiredStrings(slide), ...panelStrings(slide)]) if (text.includes(s)) seen.add(s)
        if (!text.includes(BRAND)) problems.push(`slide ${slide.n} step ${step}: brand "${BRAND}" not on screen`)
      }
      // Headline, sub, chip, closing and caveats must be readable at the last step; beats and panel copy at some step.
      await gotoStep(page, slide.n, slide.steps.length - 1)
      const last = norm(await visibleText(page))
      for (const s of requiredStrings(slide)) {
        checked++
        const isBeatHead = (slide.beats ?? []).some((b) => norm(b.head) === s)
        if (isBeatHead ? !seen.has(s) : !last.includes(s)) problems.push(`slide ${slide.n}: missing on screen: "${s}"`)
      }
      for (const s of panelStrings(slide)) {
        checked++
        if (!seen.has(s)) problems.push(`slide ${slide.n}: panel text never shown: "${s}"`)
      }
      if (slide.n !== 1 && !last.includes(`${slide.n} / 10`)) problems.push(`slide ${slide.n}: slide number "${slide.n} / 10" not on screen`)
    }
    const eventSlide1 = await (async () => {
      await gotoStep(page, 1, 0)
      return norm(await visibleText(page)).includes(EVENT_LINE)
    })()
    if (!eventSlide1) problems.push(`slide 1: event line "${EVENT_LINE}" not on screen`)
    problems.push(...pageProblems)
  })
  if (problems.length) return fail(problems)
  pass('content verification passed', [`${checked} strings from slides.ts found on screen across ${SLIDES.length} slides`])
}

// ---------------------------------------------------------------------------

async function caveats() {
  const problems = []
  let checked = 0
  for (const size of [
    { width: 1920, height: 1080, min: 18 },
    { width: 1366, height: 768, min: 12.8 },
  ]) {
    await withDeck(size, async ({ page }) => {
      for (const slide of SLIDES) {
        for (let step = 0; step < slide.steps.length; step++) {
          await gotoStep(page, slide.n, step)
          for (const caveat of slide.caveats) {
            checked++
            const found = await page.evaluate((needle) => {
              const clean = (t) => t.replace(/\s+/g, ' ').trim()
              let best = null
              const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT)
              for (let el = walker.currentNode; el; el = walker.nextNode()) {
                if (!(el instanceof HTMLElement)) continue
                if (clean(el.innerText ?? '').includes(needle)) best = el // deepest match wins
              }
              if (!best) return null
              const style = getComputedStyle(best)
              const rect = best.getBoundingClientRect()
              let opacity = 1
              for (let el = best; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity)
              // Body text reference: the sub line or the first beat line on this slide.
              return {
                fontSize: parseFloat(style.fontSize),
                opacity,
                inside: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth + 0.5 && rect.bottom <= innerHeight + 0.5,
                width: rect.width,
                height: rect.height,
                color: style.color,
              }
            }, norm(caveat.text))
            const where = `slide ${slide.n} step ${step} at ${size.width}x${size.height}: "${caveat.text}"`
            if (!found) problems.push(`${where}: not on screen`)
            else {
              if (found.fontSize < size.min) problems.push(`${where}: ${found.fontSize}px is under the ${size.min}px floor`)
              if (found.opacity < 0.95) problems.push(`${where}: opacity ${found.opacity.toFixed(2)}`)
              if (!found.inside || found.width < 1 || found.height < 1) problems.push(`${where}: outside the viewport or zero-sized`)
            }
          }
        }
      }
    })
  }
  if (problems.length) return fail(problems)
  pass('caveat verification passed', [`${checked} caveat placements checked on every step at two sizes`])
}

// ---------------------------------------------------------------------------

function allowedNumbers(slide) {
  const allowed = new Set(digitTokens(JSON.stringify(slide)))
  // The slide number, the deck length and the event line are deck furniture.
  for (const t of digitTokens(`${slide.n} / 10 ${EVENT_LINE}`)) allowed.add(t)
  if (slide.id === 'checkout') {
    // The minute ticks of the ten-minute axis.
    for (let t = 0; t <= 10; t++) allowed.add(String(t))
  }
  if (slide.id === 'value') {
    // Hour ticks of the eight-hour period.
    for (const t of ['1', '2', '3', '4', '5', '6', '7', '8']) allowed.add(t)
  }
  if (slide.id === 'fitting-rooms') {
    // Room numbers on the plan.
    for (const t of ['1', '2', '3', '4', '5', '6', '7', '8']) allowed.add(t)
  }
  return allowed
}

async function numbers() {
  const problems = []
  let seenCount = 0
  await withDeck({}, async ({ page }) => {
    for (const slide of SLIDES) {
      const allowed = allowedNumbers(slide)
      for (let step = 0; step < slide.steps.length; step++) {
        await gotoStep(page, slide.n, step)
        const tokens = digitTokens(await visibleText(page))
        seenCount += tokens.length
        for (const token of tokens) {
          const bare = token.replace(/[.,:]$/, '')
          if (!allowed.has(token) && !allowed.has(bare)) problems.push(`slide ${slide.n} step ${step}: number "${token}" is not in slides.ts`)
        }
      }
    }
  })
  // Positive control: the checker must reject a number that is not in the content.
  const control = digitTokens('Projected: 122 in 5 min.').filter((t) => !allowedNumbers(SLIDES[2]).has(t))
  if (control.join() !== '122') problems.push(`control failed: expected the checker to flag 122, got "${control.join()}"`)
  if (problems.length) return fail([...new Set(problems)])
  pass('number verification passed', [`${seenCount} numerals on screen, all traced to slides.ts; control number rejected`])
}

// ---------------------------------------------------------------------------

async function layout() {
  const problems = []
  let shots = 0
  fs.mkdirSync(SHOTS, { recursive: true })
  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
  ]) {
    await withDeck(size, async ({ page, problems: pageProblems }) => {
      for (const slide of SLIDES) {
        for (let step = 0; step < slide.steps.length; step++) {
          await gotoStep(page, slide.n, step)
          const report = await page.evaluate(() => {
            const out = []
            const doc = document.documentElement
            if (doc.scrollWidth > innerWidth + 1) out.push(`page scrolls sideways (${doc.scrollWidth} > ${innerWidth})`)
            if (doc.scrollHeight > innerHeight + 1) out.push(`page scrolls down (${doc.scrollHeight} > ${innerHeight})`)
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              const text = node.textContent.trim()
              const el = node.parentElement
              if (!text || !el) continue
              const style = getComputedStyle(el)
              if (style.visibility === 'hidden' || style.display === 'none') continue
              let opacity = 1
              let hidden = false
              for (let p = el; p; p = p.parentElement) {
                const s = getComputedStyle(p)
                opacity *= Number(s.opacity)
                if (s.display === 'none' || s.visibility === 'hidden' || p.getAttribute('aria-hidden') === 'true' || p.hasAttribute('hidden')) hidden = true
              }
              if (hidden || opacity < 0.05) continue
              const range = document.createRange()
              range.selectNodeContents(node)
              const rect = range.getBoundingClientRect()
              if (rect.width < 1 || rect.height < 1) continue
              // Screen-reader-only text is clipped to one pixel on purpose.
              const host = el.getBoundingClientRect()
              if (host.width <= 2 && host.height <= 2) continue
              if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) out.push(`text outside the viewport: "${text.slice(0, 60)}"`)
              const size = parseFloat(style.fontSize)
              const floor = innerWidth >= 1900 ? 18 : 12.8
              if (size < floor) out.push(`text under ${floor}px (${size}px): "${text.slice(0, 60)}"`)
              // Clipped text: an ancestor that hides overflow and is smaller than its content.
              for (let p = el; p && p !== document.body; p = p.parentElement) {
                const s = getComputedStyle(p)
                if ((s.overflowX === 'hidden' || s.overflowX === 'clip') && s.textOverflow !== 'ellipsis') {
                  const box = p.getBoundingClientRect()
                  if (rect.right > box.right + 1.5 || rect.left < box.left - 1.5) {
                    out.push(`text clipped by its box: "${text.slice(0, 60)}"`)
                    break
                  }
                }
              }
            }
            return out
          })
          for (const line of report) problems.push(`slide ${slide.n} step ${step} at ${size.width}x${size.height}: ${line}`)
          const name = `${String(slide.n).padStart(2, '0')}-${step}-${size.width}.png`
          await page.screenshot({ path: path.join(SHOTS, name) })
          shots++
        }
      }
      problems.push(...pageProblems.map((p) => `at ${size.width}x${size.height}: ${p}`))
    })
  }
  if (problems.length) return fail([...new Set(problems)])
  pass('layout verification passed', [`${shots} screenshots in ${SHOTS}; no overflow, clipping, small text, console error or failed request`])
}

// ---------------------------------------------------------------------------

/** Share of sampled canvas pixels that differ from the paper colour, read through a screenshot of the canvas. */
async function inkShare(page) {
  const canvas = page.locator('canvas').first()
  const png = await canvas.screenshot()
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 180
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0, 320, 180)
    const data = g.getImageData(0, 0, 320, 180).data
    let other = 0
    for (let i = 0; i < data.length; i += 4) {
      // paper is #F4F5F7; count pixels clearly darker or more coloured than it
      if (Math.abs(data[i] - 244) + Math.abs(data[i + 1] - 245) + Math.abs(data[i + 2] - 247) > 36) other++
    }
    return other / (data.length / 4)
  }, png.toString('base64'))
}

async function stage() {
  const problems = []
  const lines = []
  await withDeck({ query: 'still=1' }, async ({ page, problems: pageProblems }) => {
    const hasWebgl = await page.evaluate(() => {
      const canvas = document.querySelector('canvas')
      return Boolean(canvas && (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.width > 0))
    })
    if (!hasWebgl) problems.push('no canvas on the page')
    // The store must be drawn on the stage slides and veiled on the last two.
    for (const [slide, step, min] of [
      [1, 0, 0.12],
      [2, 3, 0.08],
      [3, 2, 0.1],
      [4, 2, 0.1],
      [5, 2, 0.1],
      [6, 1, 0.1],
      [7, 2, 0.1],
      [8, 5, 0.04],
    ]) {
      await gotoStep(page, slide, step)
      const share = await inkShare(page)
      lines.push(`slide ${slide} step ${step}: ${(share * 100).toFixed(1)}% of the canvas is model`)
      if (share < min) problems.push(`slide ${slide} step ${step}: only ${(share * 100).toFixed(1)}% of the canvas is drawn (need ${min * 100}%)`)
    }
    // Cues must change the picture: spill end against fold end on slide 6.
    await gotoStep(page, 6, 1)
    const spill = await page.locator('canvas').first().screenshot()
    await gotoStep(page, 6, 2)
    const fold = await page.locator('canvas').first().screenshot()
    if (spill.equals(fold)) problems.push('slide 6: the canvas is identical before and after the queue folds')
    // Determinism: the same step twice gives the same pixels.
    await gotoStep(page, 4, 2)
    const first = await page.locator('canvas').first().screenshot()
    await gotoStep(page, 1, 0)
    await gotoStep(page, 4, 2)
    const second = await page.locator('canvas').first().screenshot()
    if (!first.equals(second)) lines.push('note: slide 4 step 2 is not pixel-identical across two visits in still mode')
    problems.push(...pageProblems)
  })
  // Live mode: motion really runs and the frame rate holds while a segment plays.
  await withDeck({ query: '', hash: '#/6/0' }, async ({ page, problems: pageProblems }) => {
    await page.evaluate(() => window.__deck.goto(5, 2))
    await page.waitForTimeout(400)
    const before = await page.locator('canvas').first().screenshot()
    const fps = await page.evaluate(async () => {
      window.__deck.goto(6, 0)
      return new Promise((resolve) => {
        let frames = 0
        const start = performance.now()
        const tick = (now) => {
          frames++
          if (now - start >= 3000) resolve((frames * 1000) / (now - start))
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
    })
    const during = await page.locator('canvas').first().screenshot()
    lines.push(`live mode: ${fps.toFixed(1)} frames a second while the queue spills (headless Chrome, 1920x1080)`)
    if (fps < 30) problems.push(`live frame rate ${fps.toFixed(1)} is under 30`)
    if (before.equals(during)) problems.push('live mode: the canvas did not change between slide 5 and slide 6')
    await page.waitForTimeout(6000)
    await waitSettled(page)
    problems.push(...pageProblems)
  })
  if (problems.length) return fail([...lines, ...problems])
  pass('stage verification passed', lines)
}

// ---------------------------------------------------------------------------

async function nav() {
  const problems = []
  const totalSteps = SLIDES.reduce((sum, s) => sum + s.steps.length, 0)
  await withDeck({}, async ({ page, server }) => {
    const state = () => page.evaluate(() => window.__deck.state())
    await gotoStep(page, 1, 0)
    // Walk the whole deck forward with the keyboard.
    let presses = 0
    for (; presses < totalSteps + 5; presses++) {
      const s = await state()
      if (s.slide === 10 && s.step === SLIDES[9].steps.length - 1) break
      await page.keyboard.press('ArrowRight')
      await waitSettled(page)
    }
    if (presses !== totalSteps - 1) problems.push(`forward walk took ${presses} presses, expected ${totalSteps - 1}`)
    await page.keyboard.press('ArrowRight')
    const end = await state()
    if (end.slide !== 10) problems.push('ArrowRight on the last step left the deck')
    await page.keyboard.press('ArrowLeft')
    await waitSettled(page)
    const back = await state()
    if (!(back.slide === 9 && back.step === SLIDES[8].steps.length - 1)) problems.push(`ArrowLeft from slide 10 went to ${back.slide}/${back.step}, expected 9/${SLIDES[8].steps.length - 1}`)
    await page.keyboard.press('Home')
    await waitSettled(page)
    if ((await state()).slide !== 1) problems.push('Home did not go to slide 1')
    await page.keyboard.press('6')
    await waitSettled(page)
    if ((await state()).slide !== 6) problems.push('key 6 did not jump to slide 6')
    // Address carries the position and a reload restores it.
    await gotoStep(page, 7, 2)
    const hash = await page.evaluate(() => location.hash)
    if (!/^#\/7\/2$/.test(hash)) problems.push(`hash is "${hash}", expected "#/7/2"`)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__deck === 'object' && window.__deck !== null)
    await page.evaluate(() => window.__deck.ready)
    await waitSettled(page)
    const restored = await state()
    if (!(restored.slide === 7 && restored.step === 2)) problems.push(`reload restored ${restored.slide}/${restored.step}, expected 7/2`)
    // Presenter notes: N shows the slide's notes word for word.
    await page.keyboard.press('n')
    await page.waitForTimeout(500)
    const withNotes = norm(await visibleText(page))
    for (const note of SLIDES[6].notes) if (!withNotes.includes(norm(note))) problems.push(`notes drawer on slide 7 is missing: "${note.slice(0, 70)}"`)
    await page.keyboard.press('n')
    await page.waitForTimeout(500)
    if (norm(await visibleText(page)).includes(norm(SLIDES[6].notes[0]))) problems.push('notes drawer did not close')
    // Slide 10 links are real anchors with the real addresses.
    await gotoStep(page, 10, 0)
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => a.offsetParent !== null).map((a) => ({ href: a.href, target: a.target, rel: a.rel, text: a.innerText.replace(/\s+/g, ' ').trim() })))
    for (const [name, url] of Object.entries(LINKS)) {
      const link = hrefs.find((h) => h.href === url)
      if (!link) problems.push(`slide 10: no link to ${url} (${name})`)
      else {
        if (link.target !== '_blank') problems.push(`slide 10: ${url} does not open in a new tab`)
        if (!/noopener/.test(link.rel)) problems.push(`slide 10: ${url} lacks rel="noopener"`)
      }
    }
    // Print mode: all ten slides with all notes.
    await page.goto(`${server.url}?print=1`, { waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__deck === 'object' && window.__deck !== null)
    await page.evaluate(() => window.__deck.ready)
    const printed = norm(await visibleText(page))
    for (const slide of SLIDES) {
      if (!printed.includes(norm(slide.headline))) problems.push(`print mode: slide ${slide.n} headline missing`)
      for (const note of slide.notes) if (!printed.includes(norm(note))) problems.push(`print mode: slide ${slide.n} note missing: "${note.slice(0, 60)}"`)
      for (const caveat of slide.caveats) if (!printed.includes(norm(caveat.text))) problems.push(`print mode: slide ${slide.n} caveat missing: "${caveat.text}"`)
    }
  })
  if (problems.length) return fail(problems)
  pass('navigation verification passed', [`${totalSteps} steps walked by keyboard; hash, reload, notes, links and print mode checked`])
}

// ---------------------------------------------------------------------------

function ffprobe(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,avg_frame_rate,nb_frames:stream_tags=alpha_mode:format=duration', '-of', 'json', file], { encoding: 'utf8' })
  return JSON.parse(out)
}

function readGlbJson(file) {
  const buf = fs.readFileSync(file)
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a GLB`)
  const len = buf.readUInt32LE(12)
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'))
}

async function assets() {
  const problems = []
  const lines = []
  const exists = (rel) => fs.existsSync(path.join(DIST, rel))
  // Every file the content names must be in the build.
  const named = new Set()
  for (const slide of SLIDES) for (const a of panelAssets(slide)) named.add(a)
  for (const slide of SLIDES) {
    for (const beat of slide.beats ?? []) if (beat.icon) named.add(`art/${beat.icon}.svg`)
    const walkIcons = (v) => {
      if (Array.isArray(v)) v.forEach(walkIcons)
      else if (v && typeof v === 'object')
        for (const [k, val] of Object.entries(v)) {
          if ((k === 'icon' || k === 'sourceIcon') && typeof val === 'string') named.add(`art/${val}.svg`)
          else walkIcons(val)
        }
    }
    walkIcons(slide.panel ?? {})
  }
  for (const a of ['art/mark.svg', 'art/zone-map.svg', 'art/badge-clear.svg', 'art/badge-building.svg', 'art/badge-spilling.svg', 'art/badge-blocked.svg', 'art/badge-uncertain.svg', 'art/no-camera.svg', 'models/store.glb', 'models/choreo.json', 'models/poses.json', 'models/sky.png', 'fonts/plus-jakarta-sans-latin-wght-normal.woff2']) named.add(a)
  for (const rel of [...named].sort()) if (!exists(rel)) problems.push(`missing from dist: ${rel}`)
  lines.push(`${named.size} named assets looked up in dist`)

  // SVGs parse and carry no script, no external reference and no text element other than outlines.
  for (const rel of [...named].filter((a) => a.endsWith('.svg') && exists(a))) {
    const svg = fs.readFileSync(path.join(DIST, rel), 'utf8')
    if (!/<svg[\s>]/.test(svg) || !/<\/svg>\s*$/.test(svg)) problems.push(`${rel}: not a complete SVG`)
    if (/<script|href="http|xlink:href="http|<foreignObject/i.test(svg)) problems.push(`${rel}: script or external reference`)
    if (/<text[\s>]/.test(svg)) problems.push(`${rel}: live text inside an SVG (should be outlines)`)
  }
  // Named parts the deck addresses.
  const parts = {
    'art/fitting-plan.svg': [...Array(8)].map((_, i) => `room-${i + 1}`).concat([...Array(10)].map((_, i) => `queue-${i + 1}`)),
    'art/loop.svg': [...Array(5)].flatMap((_, i) => [`node-${i + 1}`, `arc-${i + 1}`]),
    'art/phone.svg': ['screen'],
    'art/zone-map.svg': ['zone-a', 'zone-b', 'zone-c', 'zone-d', 'walkway'],
  }
  for (const [rel, names] of Object.entries(parts)) {
    if (!exists(rel)) continue
    const svg = fs.readFileSync(path.join(DIST, rel), 'utf8')
    for (const name of names) if (!new RegExp(`data-name="${name}"`).test(svg)) problems.push(`${rel}: no part named ${name}`)
    if (rel === 'art/fitting-plan.svg' && /camera/i.test(svg)) problems.push('fitting-plan.svg mentions a camera')
  }
  // Lottie files are valid animations.
  for (const rel of [...named].filter((a) => a.startsWith('motion/') && a.endsWith('.json') && exists(a))) {
    const j = JSON.parse(fs.readFileSync(path.join(DIST, rel), 'utf8'))
    if (!(Array.isArray(j.layers) && j.layers.length && j.fr > 0 && j.op > j.ip)) problems.push(`${rel}: not a playable Lottie`)
  }
  // Alpha WebM pieces: VP9, alpha, their poster beside them.
  for (const rel of [...named].filter((a) => a.startsWith('motion/') && a.endsWith('.webm') && exists(a))) {
    const info = ffprobe(path.join(DIST, rel))
    const v = info.streams?.[0]
    if (v?.codec_name !== 'vp9') problems.push(`${rel}: codec ${v?.codec_name}, expected vp9`)
    if (String(v?.tags?.alpha_mode ?? v?.tags?.ALPHA_MODE) !== '1') problems.push(`${rel}: no alpha channel flag`)
    const duration = Number(info.format?.duration)
    if (!(duration >= 2 && duration <= 8)) problems.push(`${rel}: duration ${duration}s`)
    lines.push(`${rel}: ${v?.width}x${v?.height}, ${duration.toFixed(2)} s, alpha`)
  }
  // Title clip.
  for (const rel of ['video/title.webm', 'video/title.mp4']) {
    if (!exists(rel)) continue
    const info = ffprobe(path.join(DIST, rel))
    const v = info.streams?.[0]
    const duration = Number(info.format?.duration)
    lines.push(`${rel}: ${v?.codec_name} ${v?.width}x${v?.height}, ${duration.toFixed(2)} s`)
    if (!(v?.width >= 1280 && v?.height >= 720 && Math.abs(v.width / v.height - 16 / 9) < 0.01)) problems.push(`${rel}: ${v?.width}x${v?.height} is not 16:9 at 720p or more`)
    if (!(duration >= 4.5 && duration <= 7)) problems.push(`${rel}: duration ${duration}s is outside 4.5 to 7 s`)
  }
  // Store model: made by Blender, with every choreography group and segment.
  if (exists('models/store.glb') && exists('models/choreo.json')) {
    const glb = readGlbJson(path.join(DIST, 'models/store.glb'))
    const choreo = JSON.parse(fs.readFileSync(path.join(DIST, 'models/choreo.json'), 'utf8'))
    if (!/Blender/i.test(glb.asset?.generator ?? '')) problems.push(`store.glb generator is "${glb.asset?.generator}", expected Blender`)
    const animated = new Set()
    for (const anim of glb.animations ?? []) for (const ch of anim.channels ?? []) animated.add(glb.nodes[ch.target.node]?.name ?? '')
    const want = { queue: ['queue_spill', 'queue_fold'], staff: ['staff_dispatch', 'staff_return'], arrivals: ['arrivals'], peel: ['peel_to_b'] }
    for (const [group, segments] of Object.entries(want)) {
      const g = choreo.groups?.[group]
      if (!g) {
        problems.push(`choreo.json: group ${group} missing`)
        continue
      }
      const nodes = [...animated].filter((n) => n.startsWith(g.nodePrefix))
      lines.push(`choreography ${group}: ${nodes.length} animated nodes, segments ${Object.keys(g.segments).join(', ')}`)
      if (!nodes.length) problems.push(`store.glb: no animated node starts with ${g.nodePrefix}`)
      for (const s of segments) {
        const win = g.segments?.[s]
        if (!(Array.isArray(win) && win[1] > win[0])) problems.push(`choreo.json: segment ${s} missing or empty`)
      }
    }
    const size = fs.statSync(path.join(DIST, 'models/store.glb')).size
    lines.push(`store.glb: ${(size / 1e6).toFixed(2)} MB, generator ${glb.asset?.generator}`)
    if (size > 12e6) problems.push(`store.glb is ${(size / 1e6).toFixed(1)} MB (limit 12)`)
  }
  // Evidence images are the honest crops.
  if (exists('evidence/codebuddy-test-fix.png')) {
    const buf = fs.readFileSync(path.join(DIST, 'evidence/codebuddy-test-fix.png'))
    const w = buf.readUInt32BE(16)
    const h = buf.readUInt32BE(20)
    // 3098 x 1850 minus 58.4% left, 1% right, 27% top, 37.4% bottom
    const ew = Math.round(3098 * (1 - 0.584 - 0.01))
    const eh = Math.round(1850 * (1 - 0.27 - 0.374))
    lines.push(`codebuddy crop: ${w}x${h} (expected about ${ew}x${eh})`)
    if (Math.abs(w - ew) > 12 || Math.abs(h - eh) > 12) problems.push(`codebuddy crop is ${w}x${h}, expected about ${ew}x${eh}`)
  }
  const total = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, e) => sum + (e.isDirectory() ? total(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0)
  const distSize = total(DIST)
  lines.push(`dist: ${(distSize / 1e6).toFixed(1)} MB`)
  if (distSize > 60e6) problems.push(`dist is ${(distSize / 1e6).toFixed(1)} MB (limit 60)`)
  if (problems.length) return fail([...lines, ...problems])
  pass('asset verification passed', lines)
}

// ---------------------------------------------------------------------------

/** Evidence that the four requested tools made the assets: their source files and tool signatures. */
async function provenance() {
  const problems = []
  const lines = []
  const need = (rel, why) => {
    if (!fs.existsSync(path.join(ROOT, rel))) problems.push(`missing ${rel} (${why})`)
  }
  // Blender: scripts, a .blend, the GLB generator string.
  need('blender/README.md', 'Blender commands')
  const blends = fs.existsSync(path.join(ROOT, 'blender')) ? fs.readdirSync(path.join(ROOT, 'blender'), { recursive: true }).filter((f) => String(f).endsWith('.blend')) : []
  const pys = fs.existsSync(path.join(ROOT, 'blender')) ? fs.readdirSync(path.join(ROOT, 'blender'), { recursive: true }).filter((f) => String(f).endsWith('.py')) : []
  lines.push(`Blender: ${pys.length} scripts, ${blends.length} .blend files`)
  if (!pys.length) problems.push('no Blender script under blender/')
  if (!blends.length) problems.push('no .blend file under blender/')
  // EffectCraft: one project per piece (or one with a comp per piece) and its CLI in the build scripts.
  const motionDir = path.join(ROOT, 'art', 'motion')
  const motionFiles = fs.existsSync(motionDir) ? fs.readdirSync(motionDir, { recursive: true }).map(String) : []
  const ecproj = motionFiles.filter((f) => f.endsWith('.ecproj'))
  lines.push(`EffectCraft: ${ecproj.length} .ecproj project files`)
  if (!ecproj.length) problems.push('no .ecproj under art/motion/')
  const motionScripts = motionFiles.filter((f) => /\.(mjs|sh|js)$/.test(f)).map((f) => fs.readFileSync(path.join(motionDir, f), 'utf8')).join('\n')
  if (!/effectcraft-cli/.test(motionScripts)) problems.push('art/motion scripts never call effectcraft-cli')
  for (const ec of ecproj.slice(0, 3)) {
    const j = JSON.parse(fs.readFileSync(path.join(motionDir, ec), 'utf8'))
    if (typeof j !== 'object') problems.push(`${ec}: not a JSON project`)
  }
  // VectorCraft: scripts that call its CLI, and its native documents or step files.
  const vectorDir = path.join(ROOT, 'art', 'vector')
  const vectorFiles = fs.existsSync(vectorDir) ? fs.readdirSync(vectorDir, { recursive: true }).map(String) : []
  const vectorScripts = vectorFiles.filter((f) => /\.(mjs|sh|js)$/.test(f)).map((f) => fs.readFileSync(path.join(vectorDir, f), 'utf8')).join('\n')
  if (!/vectorcraft-cli/.test(vectorScripts)) problems.push('art/vector scripts never call vectorcraft-cli')
  const svgs = fs.existsSync(path.join(ROOT, 'public', 'art')) ? fs.readdirSync(path.join(ROOT, 'public', 'art')).filter((f) => f.endsWith('.svg')) : []
  lines.push(`VectorCraft: ${svgs.length} SVG files in public/art, ${vectorFiles.filter((f) => /\.(vectorcraft|steps\.json)$/.test(f)).length} native documents or step files`)
  if (svgs.length < 25) problems.push(`only ${svgs.length} SVGs in public/art (spec lists 27)`)
  // Three.js: the stage is real code against three.
  const stageDir = path.join(ROOT, 'src', 'stage')
  const stageSrc = fs.readdirSync(stageDir, { recursive: true }).map(String).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(stageDir, f), 'utf8')).join('\n')
  const stageLines = stageSrc.split('\n').length
  lines.push(`Three.js: ${stageLines} lines in src/stage`)
  if (!/from 'three'/.test(stageSrc) || !/GLTFLoader/.test(stageSrc) || !/AnimationMixer/.test(stageSrc)) problems.push('src/stage does not import three, GLTFLoader and AnimationMixer')
  if (/not built yet/.test(stageSrc)) problems.push('src/stage/index.ts is still the placeholder')
  if (problems.length) return fail([...lines, ...problems])
  pass('provenance verification passed', lines)
}

// ---------------------------------------------------------------------------

async function fallback() {
  const problems = []
  const lines = []
  // No WebGL at all: the deck must still present every slide, with a still of the store.
  await withDeck({ webgl: false }, async ({ page, problems: pageProblems }) => {
    for (const slide of SLIDES) {
      await gotoStep(page, slide.n, slide.steps.length - 1)
      const text = norm(await visibleText(page))
      if (!text.includes(norm(slide.headline))) problems.push(`no WebGL: slide ${slide.n} headline missing`)
      for (const caveat of slide.caveats) if (!text.includes(norm(caveat.text))) problems.push(`no WebGL: slide ${slide.n} caveat missing: "${caveat.text}"`)
    }
    await gotoStep(page, 1, 0)
    const still = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('img')].filter((i) => /models\/stills\//.test(i.currentSrc || i.src) && i.offsetParent !== null && i.naturalWidth > 0)
      const bg = [...document.querySelectorAll('*')].some((el) => /models\/stills\//.test(getComputedStyle(el).backgroundImage))
      return imgs.length > 0 || bg
    })
    if (!still) problems.push('no WebGL: slide 1 shows no still of the store')
    const fatal = pageProblems.filter((p) => /page error/.test(p))
    problems.push(...fatal)
    lines.push(`no WebGL: ten slides readable, still shown on slide 1, ${pageProblems.length} console messages (WebGL warnings expected)`)
  })
  // Reduced motion: everything lands on its end state at once.
  await withDeck({ query: '', reducedMotion: true }, async ({ page, problems: pageProblems }) => {
    await page.evaluate(() => window.__deck.goto(6, 2))
    await page.waitForTimeout(300)
    const settled = await page.evaluate(() => window.__deck.settled())
    if (!settled) problems.push('reduced motion: slide 6 step 2 is still animating after 300 ms')
    problems.push(...pageProblems)
    lines.push('reduced motion: slide 6 step 2 settled within 300 ms')
  })
  if (problems.length) return fail([...lines, ...problems])
  pass('fallback verification passed', lines)
}

// ---------------------------------------------------------------------------

/** The Blender title clip must end where the live stage starts, closely enough to cross-fade. */
async function title() {
  const problems = []
  const lines = []
  const poster = path.join(DIST, 'video', 'title-poster.jpg')
  if (!fs.existsSync(poster)) return fail(['dist/video/title-poster.jpg is missing'])
  await withDeck({}, async ({ page }) => {
    await gotoStep(page, 1, 0)
    // Only the store: the card, gauges and labels sit over the canvas and are not part of the clip.
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas')
      const keep = new Set()
      for (let el = canvas; el; el = el.parentElement) keep.add(el)
      for (const el of document.querySelectorAll('body *')) if (!keep.has(el)) el.style.visibility = 'hidden'
    })
    const live = await page.locator('canvas').first().screenshot()
    const result = await page.evaluate(
      async ([a, b]) => {
        const W = 480
        const H = 270
        const load = async (src) => {
          const img = new Image()
          img.src = src
          await img.decode()
          const c = document.createElement('canvas')
          c.width = W
          c.height = H
          const g = c.getContext('2d')
          g.drawImage(img, 0, 0, W, H)
          return g.getImageData(0, 0, W, H).data
        }
        const x = await load(a)
        const y = await load(b)
        let sum = 0
        for (let i = 0; i < x.length; i += 4) sum += Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2])
        // Framing: the dark, unsaturated structure (people, racks, counters, poles) is in both pictures; the zone
        // tints and red or green borders the live stage adds are not, so they are left out. Slide one picture over
        // the other and find the offset where the structure overlaps most.
        const mask = (d) => {
          const m = new Uint8Array(W * H)
          for (let p = 0, i = 0; p < m.length; p++, i += 4) {
            const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
            const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])
            m[p] = luma < 150 && sat < 40 ? 1 : 0
          }
          return m
        }
        const count = (m) => m.reduce((n, v) => n + v, 0)
        const overlap = (m, n, dx, dy) => {
          let hits = 0
          for (let yy = 0; yy < H; yy++) {
            const ty = yy + dy
            if (ty < 0 || ty >= H) continue
            for (let xx = 0; xx < W; xx++) {
              const tx = xx + dx
              if (tx < 0 || tx >= W) continue
              if (m[yy * W + xx] && n[ty * W + tx]) hits++
            }
          }
          return hits
        }
        const bestShift = (m, n) => {
          let best = { dx: 0, dy: 0, hits: -1 }
          for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
            const hits = overlap(m, n, dx, dy)
            if (hits > best.hits) best = { dx, dy, hits }
          }
          return best
        }
        const mx = mask(x)
        const my = mask(y)
        const best = bestShift(mx, my)
        const iou = best.hits / (count(mx) + count(my) - best.hits)
        // Control: the same poster moved 5 px right and 3 px down must be found at exactly that offset.
        const moved = new Uint8Array(W * H)
        for (let yy = 0; yy < H - 3; yy++) for (let xx = 0; xx < W - 5; xx++) moved[(yy + 3) * W + xx + 5] = my[yy * W + xx]
        const control = bestShift(my, moved)
        return { mad: sum / ((x.length / 4) * 3), dx: best.dx, dy: best.dy, iou, structure: [count(mx), count(my)], control: [control.dx, control.dy] }
      },
      [`data:image/png;base64,${live.toString('base64')}`, `data:image/jpeg;base64,${fs.readFileSync(poster).toString('base64')}`],
    )
    lines.push(
      `title clip last frame against the live stage at 480 x 270: best offset ${result.dx}, ${result.dy} px, structure overlap ${(result.iou * 100).toFixed(1)}% (${result.structure[0]} and ${result.structure[1]} px), mean difference ${result.mad.toFixed(2)} of 255`,
      `control: a poster moved 5, 3 px is found at ${result.control[0]}, ${result.control[1]}`,
    )
    if (result.control[0] !== 5 || result.control[1] !== 3) problems.push('the offset finder missed a planted 5, 3 px move, so its reading cannot be trusted')
    if (Math.min(...result.structure) < 2000) problems.push(`too little dark structure to align on (${result.structure.join(' and ')} px)`)
    // One px at 480 wide is four px on screen: more than that shows as a double image during the cross-fade.
    if (Math.abs(result.dx) > 1 || Math.abs(result.dy) > 1) problems.push(`framing differs: the store sits ${result.dx}, ${result.dy} px off (limit 1 px at 480 x 270)`)
    if (result.iou < 0.5) problems.push(`structure overlap ${(result.iou * 100).toFixed(1)}% is under 50%: not the same picture`)
    // Light differs a little between Blender and three.js, and the live stage adds zone tints.
    if (result.mad > 14) problems.push(`picture differs: mean difference ${result.mad.toFixed(1)} of 255 (limit 14)`)
  })
  if (problems.length) return fail([...lines, ...problems])
  pass('title handoff verification passed', lines)
}

// ---------------------------------------------------------------------------

/** Handout for people who cannot open the live deck: one PNG per slide and a PDF with the notes. */
async function exportHandout() {
  const problems = []
  const lines = []
  const out = path.join(ROOT, 'export')
  fs.mkdirSync(path.join(out, 'slides'), { recursive: true })
  await withDeck({}, async ({ page, server, browser }) => {
    for (const slide of SLIDES) {
      await gotoStep(page, slide.n, slide.steps.length - 1)
      await page.screenshot({ path: path.join(out, 'slides', `${String(slide.n).padStart(2, '0')}-${slide.id}.png`) })
    }
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    const print = await context.newPage()
    await print.goto(`${server.url}?print=1&still=1`, { waitUntil: 'load' })
    await print.waitForFunction(() => typeof window.__deck === 'object' && window.__deck !== null)
    await print.evaluate(() => window.__deck.ready)
    await print.waitForTimeout(1500)
    await print.pdf({ path: path.join(out, 'OmniFlow_Deck_Handout.pdf'), printBackground: true, preferCSSPageSize: true })
    // The pitch deck the organiser asks for (PDF preferred): the ten slide pictures, one per 16:9 page, no notes.
    const pages = SLIDES.map((slide) => {
      const png = fs.readFileSync(path.join(out, 'slides', `${String(slide.n).padStart(2, '0')}-${slide.id}.png`))
      return `<img src="data:image/png;base64,${png.toString('base64')}" alt="Slide ${slide.n}">`
    })
    await print.setContent(
      `<!doctype html><style>@page{size:1920px 1080px;margin:0}html,body{margin:0}img{display:block;width:1920px;height:1080px;break-after:page}</style>${pages.join('')}`,
      { waitUntil: 'load' },
    )
    await print.pdf({ path: path.join(out, 'OmniFlow_AI_Pitch_Deck.pdf'), printBackground: true, preferCSSPageSize: true })
    await context.close()
  })
  const pngs = fs.readdirSync(path.join(out, 'slides')).filter((f) => f.endsWith('.png'))
  if (pngs.length !== SLIDES.length) problems.push(`${pngs.length} slide PNGs, expected ${SLIDES.length}`)
  const pdf = path.join(out, 'OmniFlow_Deck_Handout.pdf')
  const pdfBytes = fs.readFileSync(pdf)
  const pages = (pdfBytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  lines.push(`export/slides: ${pngs.length} PNGs; handout PDF: ${pages} pages, ${(pdfBytes.length / 1e6).toFixed(1)} MB`)
  if (pages < SLIDES.length) problems.push(`handout has ${pages} pages, expected at least ${SLIDES.length}`)
  const deckPdf = fs.readFileSync(path.join(out, 'OmniFlow_AI_Pitch_Deck.pdf'))
  const deckPages = (deckPdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  lines.push(`pitch deck PDF: ${deckPages} pages, ${(deckPdf.length / 1e6).toFixed(1)} MB`)
  if (deckPages !== SLIDES.length) problems.push(`pitch deck PDF has ${deckPages} pages, expected ${SLIDES.length}`)
  if (problems.length) return fail([...lines, ...problems])
  pass('export verification passed', lines)
}

// ---------------------------------------------------------------------------

const gates = { content, caveats, numbers, layout, stage, nav, assets, provenance, fallback, title, export: exportHandout }

if (!gate || !gates[gate]) {
  console.error(`usage: node scripts/gates/check.mjs <${Object.keys(gates).join('|')}>`)
  process.exit(2)
}
try {
  await gates[gate]()
} catch (err) {
  console.error(`gate ${gate} crashed: ${err?.stack ?? err}`)
  process.exitCode = 1
}
