// Shared helpers for the gate checks. Owner: the lead.
// Serves dist/ from an in-process static server (nothing is left running), drives the
// deck through its window.__deck hooks in system Chrome, and reads the content file
// directly so every check compares the page with the source of truth.

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
// DECK_DIST points the checks at another build folder (a preview build while builders still own dist).
export const DIST = process.env.DECK_DIST ? path.resolve(process.env.DECK_DIST) : path.join(ROOT, 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
}

export async function loadSlides() {
  const mod = await import(pathToFileURL(path.join(ROOT, 'src', 'content', 'slides.ts')).href)
  return mod
}

/** Static server over dist/ with Range support (Chrome asks for ranges on video). */
export function serveDist() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html is missing: run "npm run build" first')
  }
  const requests = []
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    let rel = decodeURIComponent(url.pathname)
    if (rel.endsWith('/')) rel += 'index.html'
    const file = path.normalize(path.join(DIST, rel))
    if (!file.startsWith(DIST)) {
      res.writeHead(403).end()
      return
    }
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) {
        requests.push({ path: rel, status: 404 })
        res.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
        return
      }
      const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
      if (range) {
        const start = range[1] ? Number(range[1]) : 0
        const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1
        requests.push({ path: rel, status: 206 })
        res.writeHead(206, {
          'content-type': type,
          'content-range': `bytes ${start}-${end}/${stat.size}`,
          'accept-ranges': 'bytes',
          'content-length': end - start + 1,
        })
        fs.createReadStream(file, { start, end }).pipe(res)
        return
      }
      requests.push({ path: rel, status: 200 })
      res.writeHead(200, { 'content-type': type, 'content-length': stat.size, 'accept-ranges': 'bytes' })
      fs.createReadStream(file).pipe(res)
    })
  })
  return new Promise((resolve, reject) => {
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({
        url: `http://127.0.0.1:${port}/`,
        requests,
        close: () => new Promise((done) => server.close(() => done())),
      })
    })
  })
}

export const GPU_ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl']

export async function launch({ webgl = true } = {}) {
  return chromium.launch({
    channel: 'chrome',
    headless: true,
    args: webgl ? GPU_ARGS : ['--disable-3d-apis', '--disable-gpu'],
  })
}

/**
 * Opens the deck and waits for window.__deck.ready. Collects console errors,
 * page errors and failed requests on the returned object.
 */
export async function openDeck(browser, baseUrl, { width = 1920, height = 1080, query = 'still=1', hash = '', reducedMotion = false, readyTimeout = 60_000 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  })
  const page = await context.newPage()
  const problems = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`))
  page.on('requestfailed', (req) => {
    const failure = req.failure()?.errorText ?? ''
    // A video the deck stops loading on purpose reports ERR_ABORTED; that is not a missing file.
    if (!/ERR_ABORTED/.test(failure)) problems.push(`request failed: ${req.url()} ${failure}`)
  })
  page.on('response', (res) => {
    if (res.status() >= 400) problems.push(`HTTP ${res.status()}: ${res.url()}`)
  })
  await page.goto(`${baseUrl}${query ? `?${query}` : ''}${hash}`, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__deck === 'object' && window.__deck !== null, null, { timeout: readyTimeout })
  await page.evaluate(() => window.__deck.ready)
  await waitSettled(page)
  return { page, context, problems }
}

export async function waitSettled(page, timeout = 30_000) {
  await page.waitForFunction(() => window.__deck.settled() === true, null, { timeout })
  // Two frames so DOM overlays that follow the camera have been placed.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}

export async function gotoStep(page, slide, step) {
  await page.evaluate(([s, k]) => window.__deck.goto(s, k), [slide, step])
  await waitSettled(page)
}

export const norm = (text) => text.replace(/\s+/g, ' ').trim()

/** Every string the audience must be able to read on a slide, from the content file. */
export function requiredStrings(slide) {
  const out = [slide.headline]
  if (slide.sub) out.push(slide.sub)
  if (slide.chip) out.push(slide.chip)
  for (const beat of slide.beats ?? []) out.push(beat.head)
  if (slide.closing) out.push(slide.closing.text)
  for (const caveat of slide.caveats) out.push(caveat.text)
  return out.map(norm)
}

/** Strings from the free-form panel that are meant for the screen (values of plain string fields, not file paths). */
export function panelStrings(slide) {
  const out = []
  const skipKeys = new Set(['kind', 'icon', 'sourceIcon', 'anchor', 'image', 'url', 'state', 'plan', 'frame', 'loop', 'pulse', 'rail', 'wordmark', 'webm', 'mp4', 'poster', 'lottie', 'alt'])
  const walk = (value, key) => {
    if (typeof value === 'string') {
      if (key && skipKeys.has(key)) return
      if (/\.(svg|json|webm|mp4|png|jpg)$/i.test(value)) return
      out.push(norm(value))
    } else if (Array.isArray(value)) {
      // Room state tables and word maps are data, not copy.
      if (key === 'rooms') return
      for (const item of value) walk(item, key)
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) {
        if (k === 'roomWords') continue
        walk(v, k)
      }
    }
  }
  walk(slide.panel ?? {}, undefined)
  return out
}

/** Asset paths named anywhere in a slide's panel. */
export function panelAssets(slide) {
  const out = []
  const walk = (value) => {
    if (typeof value === 'string') {
      if (/^(art|motion|video|evidence)\/.+\.(svg|json|webm|mp4|png|jpg)$/i.test(value)) out.push(value)
    } else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(slide.panel ?? {})
  return out
}

export const digitTokens = (text) => text.match(/\d[\d,.:]*\d|\d/g) ?? []

export function pass(marker, lines = []) {
  for (const line of lines) console.log(line)
  console.log(marker)
}

export function fail(lines) {
  for (const line of lines) console.error(line)
  process.exitCode = 1
}
