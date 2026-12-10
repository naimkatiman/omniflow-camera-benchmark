// Loading files from public/: cached, counted as pending work for capture mode, and never fatal.
// Art and motion files are being made by other builders; a missing file means "use the DOM version".

import { assetUrl, type DeckEnv } from './env'
import { track } from './settle'

const textCache = new Map<string, Promise<string | null>>()

/** Fetch a text file from public/. Resolves null when it is missing or fails. */
export function fetchText(env: DeckEnv, path: string): Promise<string | null> {
  const url = assetUrl(env, path)
  let hit = textCache.get(url)
  if (!hit) {
    hit = track(
      fetch(url)
        .then((res) => (res.ok ? res.text() : null))
        .catch(() => null),
    )
    textCache.set(url, hit)
  }
  return hit
}

export async function fetchJson<T = unknown>(env: DeckEnv, path: string): Promise<T | null> {
  const text = await fetchText(env, path)
  if (text === null) return null
  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Manifests. Their exact shape belongs to the art and motion builders, so they are read leniently:
// any string that ends in a file extension counts as a listed file.

const listCache = new Map<string, Promise<Set<string> | null>>()

function collectFiles(value: unknown, out: Set<string>): void {
  if (typeof value === 'string') {
    const m = /([\w.-]+\.(svg|json|webm|mp4|png|jpg))$/i.exec(value)
    if (m?.[1]) out.add(m[1].toLowerCase())
  } else if (Array.isArray(value)) {
    for (const v of value) collectFiles(v, out)
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      collectFiles(k, out)
      collectFiles(v, out)
    }
  }
}

function manifestFiles(env: DeckEnv, dir: 'art' | 'motion'): Promise<Set<string> | null> {
  let hit = listCache.get(dir)
  if (!hit) {
    hit = fetchJson(env, `${dir}/manifest.json`).then((json) => {
      if (json === null) return null
      const out = new Set<string>()
      collectFiles(json, out)
      return out
    })
    listCache.set(dir, hit)
  }
  return hit
}

/**
 * Whether a file under art/ or motion/ is worth requesting. With a manifest, only listed files are.
 * Without one (the builder has not finished), the file is tried and its own load decides.
 */
export async function mayExist(env: DeckEnv, path: string): Promise<boolean> {
  const dir = path.startsWith('art/') ? 'art' : path.startsWith('motion/') ? 'motion' : null
  if (!dir) return true
  if (dir === 'motion' && !env.motionFiles) return false
  const files = await manifestFiles(env, dir)
  if (!files) return true
  const base = path.slice(path.lastIndexOf('/') + 1).toLowerCase()
  return files.has(base)
}

/** The motion manifest, for frames of named moments. */
export function motionManifest(env: DeckEnv): Promise<unknown> {
  return fetchJson(env, 'motion/manifest.json')
}

// ---------------------------------------------------------------------------
// Inline SVG: fetched so the deck can address named parts ([data-name]).

let svgSerial = 0

/** Parse trusted SVG markup and give every id a unique prefix, so two copies of one file never collide. */
export function parseSvg(markup: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
  const root = doc.documentElement
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null
  // No scripts, no foreign content, and no <title> tooltips over the slide.
  for (const bad of Array.from(root.querySelectorAll('script, foreignObject, title, desc'))) bad.remove()
  const prefix = `a${++svgSerial}-`
  const ids = new Set<string>()
  for (const el of Array.from(root.querySelectorAll('[id]'))) {
    ids.add(el.id)
    el.id = prefix + el.id
  }
  if (ids.size) {
    for (const el of Array.from(root.querySelectorAll('*'))) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === 'id') continue
        let v = attr.value
        if (v.includes('url(#')) v = v.replace(/url\(#([^)]+)\)/g, (m, id: string) => (ids.has(id) ? `url(#${prefix}${id})` : m))
        if ((attr.name === 'href' || attr.name === 'xlink:href') && v.startsWith('#') && ids.has(v.slice(1))) v = `#${prefix}${v.slice(1)}`
        if (v !== attr.value) el.setAttribute(attr.name, v)
      }
    }
  }
  root.setAttribute('aria-hidden', 'true')
  root.setAttribute('focusable', 'false')
  root.removeAttribute('width')
  root.removeAttribute('height')
  return document.importNode(root, true) as unknown as SVGSVGElement
}

/** Load an SVG from public/ (art/...) as an inline element, or null when it is not there. */
export async function loadSvg(env: DeckEnv, path: string): Promise<SVGSVGElement | null> {
  if (!(await mayExist(env, path))) return null
  const text = await fetchText(env, path)
  return text ? parseSvg(text) : null
}

/** Set an image source and resolve true once it is decoded, false if it fails. Counted as pending work. */
export function loadImage(img: HTMLImageElement, src: string): Promise<boolean> {
  return track(
    new Promise<boolean>((resolve) => {
      const done = (ok: boolean): void => {
        img.removeEventListener('load', onLoad)
        img.removeEventListener('error', onError)
        resolve(ok)
      }
      const onLoad = (): void => {
        img.decode().then(
          () => done(true),
          () => done(img.naturalWidth > 0),
        )
      }
      const onError = (): void => done(false)
      img.addEventListener('load', onLoad)
      img.addEventListener('error', onError)
      img.src = src
      if (img.complete && img.naturalWidth > 0) onLoad()
    }),
  )
}
