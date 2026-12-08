// Shared by capture-stills.mjs, smoke.mjs and make-compare.mjs: project paths, the browser launch,
// the shot table from cook/SHOTS.md, a PNG decoder and the blank-frame measure.
import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import { chromium } from 'playwright'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const DEFAULT_BASE = 'http://localhost:5273'
export const VIEWPORT = { width: 1920, height: 1080 }
export const SEED = 7

/** Path relative to the project root with forward slashes, as scripts/gate.mjs expects in report.json. */
export function rel(path) {
  return relative(ROOT, path).replace(/\\/g, '/')
}

/** Same launch as scripts/probe-webgl.mjs: real Chrome, headless, on the machine's GPU through ANGLE D3D11. */
export function launchBrowser() {
  return chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
  })
}

export function newPage(browser) {
  return browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 })
}

/**
 * Collects everything that should fail a frame: uncaught errors, console errors (shader
 * failures arrive that way) and failed requests with their address. The one thing left out
 * is Chrome's own request for /favicon.ico, which the page never asked for.
 */
export function watchErrors(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    // The browser's "Failed to load resource" line carries no address; the response handler below reports the same failure with one.
    if (m.type() !== 'error' || m.text().startsWith('Failed to load resource')) return
    // React logs with printf placeholders and blank lines; flatten to one readable line.
    errors.push(`console: ${m.text().replace(/%[os]/g, ' ').replace(/\s+/g, ' ').trim()}`)
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && new URL(r.url()).pathname !== '/favicon.ico') errors.push(`http ${r.status()}: ${r.url()}`)
  })
  page.on('requestfailed', (r) => {
    const reason = r.failure()?.errorText ?? 'failed'
    // Requests cut off by a navigation or reload are not failures of the page.
    if (reason !== 'net::ERR_ABORTED') errors.push(`request ${reason}: ${r.url()}`)
  })
  return errors
}

export function gpuString(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return 'no webgl2'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown'
  })
}

/**
 * The shot table of cook/SHOTS.md: id, name, reference ids and word budget.
 * That file is what the stills are judged against, so the scripts read it
 * instead of keeping a second copy of the budgets.
 */
export function readShots() {
  const text = readFileSync(join(ROOT, 'cook/SHOTS.md'), 'utf8')
  const shots = []
  for (const line of text.split('\n')) {
    const cells = line.split('|').map((c) => c.trim())
    const head = /^(S\d{2})\s+(.+)$/.exec(cells[1] ?? '')
    if (!head) continue
    const wordBudget = Number(cells[cells.length - 2])
    if (!Number.isFinite(wordBudget)) throw new Error(`cook/SHOTS.md: no word budget for ${head[1]}`)
    shots.push({ id: head[1], name: head[2], refs: cells[2].split(',').map((r) => r.trim()).filter(Boolean), wordBudget })
  }
  if (shots.length === 0) throw new Error('cook/SHOTS.md: shot table not found')
  return shots
}

/** `--only S02,S05` filter. Unknown ids are an error, so a typo cannot silently capture nothing. */
export function selectShots(shots, only) {
  if (!only) return shots
  const wanted = only.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
  const unknown = wanted.filter((id) => !shots.some((s) => s.id === id))
  if (unknown.length) throw new Error(`unknown shot id: ${unknown.join(', ')}`)
  return shots.filter((s) => wanted.includes(s.id))
}

/** Minimal flag parser: `--name value` pairs and bare `--flag` switches named in `switches`. */
export function parseArgs(argv, switches = []) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) throw new Error(`unexpected argument: ${arg}`)
    const name = arg.slice(2)
    if (switches.includes(name)) out[name] = true
    else if (i + 1 < argv.length) out[name] = argv[++i]
    else throw new Error(`missing value for ${arg}`)
  }
  return out
}

/**
 * Runs in the page. Counts the words a viewer can actually read: whitespace-separated
 * tokens that contain a letter, taken from text that is displayed, not transparent,
 * inside the viewport and not clipped away. Text drawn inside the WebGL canvas is
 * in-world signage and is not interface text (cook/SHOTS.md). Two pieces of text
 * that touch on one line (a word split across two spans) count as one word.
 */
export function measureWords() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const letter = /\p{L}/u
  const memo = new Map()
  const root = document.documentElement

  // Opacity down to this element and the box its content is clipped to.
  function info(el) {
    if (!el || el === root) return { opacity: 1, clip: [0, 0, vw, vh] }
    const known = memo.get(el)
    if (known) return known
    const cs = getComputedStyle(el)
    const parent = info(el.parentElement)
    let clip = parent.clip
    if (cs.position === 'fixed') {
      clip = [0, 0, vw, vh]
    } else if (cs.position === 'absolute') {
      // An absolutely placed box is clipped by its containing block, not by static ancestors in between.
      let block = el.parentElement
      while (block && block !== root && getComputedStyle(block).position === 'static') block = block.parentElement
      clip = info(block).clip
    }
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
      const r = el.getBoundingClientRect()
      clip = [Math.max(clip[0], r.left), Math.max(clip[1], r.top), Math.min(clip[2], r.right), Math.min(clip[3], r.bottom)]
    }
    const out = { opacity: parent.opacity * Number(cs.opacity), clip }
    memo.set(el, out)
    return out
  }

  const tokens = []
  const range = document.createRange()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let previous = null
  let separated = true
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const raw = node.nodeValue ?? ''
    const el = node.parentElement
    if (!el) continue
    if (raw.trim() === '') {
      separated = true
      continue
    }
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue
    const { opacity, clip } = info(el)
    if (opacity < 0.1) continue
    const pieces = Array.from(raw.matchAll(/\S+/g))
    pieces.forEach((piece, k) => {
      range.setStart(node, piece.index)
      range.setEnd(node, piece.index + piece[0].length)
      const rects = Array.from(range.getClientRects()).filter(
        (r) => Math.min(r.right, clip[2]) - Math.max(r.left, clip[0]) >= 2 && Math.min(r.bottom, clip[3]) - Math.max(r.top, clip[1]) >= 2,
      )
      if (rects.length === 0) {
        previous = null
        return
      }
      const first = rects[0]
      const opensNode = k === 0 && piece.index === 0
      const touches = opensNode && !separated && previous !== null && previous.closesNode
        && Math.abs(first.left - previous.rect.right) < 1.5 && first.top < previous.rect.bottom && first.bottom > previous.rect.top
      if (touches) tokens[tokens.length - 1] += piece[0]
      else tokens.push(piece[0])
      previous = { rect: rects[rects.length - 1], closesNode: k === pieces.length - 1 && piece.index + piece[0].length === raw.length }
      separated = false
    })
  }
  const words = tokens.filter((t) => letter.test(t))
  const innerTextWords = document.body.innerText.split(/\s+/).filter((t) => letter.test(t)).length
  return { visibleWords: words.length, words, innerTextWords }
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PNG_CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 }

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

/**
 * Decodes the PNGs Chrome writes (8 bit, not interlaced, grey or RGB with or
 * without alpha). Node's zlib does the inflate, so no image dependency is needed.
 * Returns { width, height, channels, data } with data as raw rows.
 */
export function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('not a PNG')
  let width = 0
  let height = 0
  let channels = 0
  const idat = []
  for (let pos = 8; pos < buffer.length; ) {
    const length = buffer.readUInt32BE(pos)
    const type = buffer.toString('latin1', pos + 4, pos + 8)
    const body = buffer.subarray(pos + 8, pos + 8 + length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      channels = PNG_CHANNELS[body[9]] ?? 0
      if (body[8] !== 8 || channels === 0 || body[12] !== 0) {
        throw new Error(`unsupported PNG (bit depth ${body[8]}, colour type ${body[9]}, interlace ${body[12]})`)
      }
    } else if (type === 'IDAT') {
      idat.push(body)
    } else if (type === 'IEND') {
      break
    }
    pos += 12 + length
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const data = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const dst = y * stride
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? data[dst + x - channels] : 0
      const up = y > 0 ? data[dst + x - stride] : 0
      const upLeft = y > 0 && x >= channels ? data[dst + x - stride - channels] : 0
      let value = raw[src + x]
      if (filter === 1) value += left
      else if (filter === 2) value += up
      else if (filter === 3) value += (left + up) >> 1
      else if (filter === 4) value += paeth(left, up, upLeft)
      else if (filter !== 0) throw new Error(`bad PNG filter ${filter}`)
      data[dst + x] = value & 255
    }
  }
  return { width, height, channels, data }
}

/**
 * Standard deviation of Rec. 709 luma over every pixel, on the 0..255 scale.
 * A blank or single-colour frame scores near 0; scripts/gate.mjs wants more than 12.
 */
export function luminanceStdDev(png) {
  const { width, height, channels, data } = png
  const grey = channels < 3
  let sum = 0
  let sumSq = 0
  for (let i = 0; i < data.length; i += channels) {
    const y = grey ? data[i] : 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    sum += y
    sumSq += y * y
  }
  const n = width * height
  const mean = sum / n
  return Math.sqrt(Math.max(0, sumSq / n - mean * mean))
}
