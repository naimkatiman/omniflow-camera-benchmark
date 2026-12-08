/**
 * Where the interface is on screen, measured from the DOM. Two readers outside
 * the interface need this: the camera, which composes every view so its
 * subject sits in the space the panels leave free, and the zone pills in the
 * 3D view, which must not slide under a panel.
 *
 * Every piece of chrome carries `data-panel="<name>"`. Boxes are layout boxes
 * in CSS pixels from the top left of the window, so an ease-in transform on a
 * card does not move them. Nothing here triggers a React render: readers poll
 * layoutVersion() or subscribe with onLayoutChange().
 */

export interface ScreenRect { left: number; top: number; right: number; bottom: number }
export interface PanelRect extends ScreenRect { name: string }
export interface ViewportSize { width: number; height: number }

/** Clear space kept between a subject and the window edge, and between a subject and a panel. */
export const SAFE_MARGIN_PX = 20
export const SAFE_GAP_PX = 16

const PANEL = '[data-panel]'
/** A panel inside a band owns the band's whole height for composition, so a card growing by a row does not move the camera. */
const BAND = '[data-band]'
/**
 * A panel marked `data-panel-row="1"` owns its strip across the whole window: the top bar. Without this the camera
 * would compose a tall subject up beside the brand card, and its far end would show cut off above and between the bars.
 */
const ROW = 'panelRow'

interface Measured { panels: PanelRect[]; obstacles: ScreenRect[]; viewport: ViewportSize }

let root: HTMLElement | null = null
let measured: Measured = { panels: [], obstacles: [], viewport: { width: 0, height: 0 } }
let version = 0
let frame = 0
const listeners = new Set<() => void>()

/** Layout box relative to the interface root, which covers the window. Transforms are ignored on purpose. */
function boxOf(el: HTMLElement, within: HTMLElement): ScreenRect | null {
  if (el.offsetWidth === 0 || el.offsetHeight === 0) return null
  let left = 0
  let top = 0
  let node: HTMLElement | null = el
  while (node && node !== within) {
    left += node.offsetLeft
    top += node.offsetTop
    node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
  }
  if (node !== within) return null
  return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight }
}

function same(a: Measured, b: Measured): boolean {
  if (a.viewport.width !== b.viewport.width || a.viewport.height !== b.viewport.height) return false
  if (a.panels.length !== b.panels.length) return false
  return a.panels.every((p, i) => {
    const q = b.panels[i]
    const o = a.obstacles[i]
    const r = b.obstacles[i]
    return p.name === q.name && p.left === q.left && p.top === q.top && p.right === q.right && p.bottom === q.bottom
      && o.left === r.left && o.right === r.right && o.top === r.top && o.bottom === r.bottom
  })
}

function measure(): void {
  frame = 0
  if (!root) return
  const within = root
  const viewport = { width: within.offsetWidth, height: within.offsetHeight }
  const panels: PanelRect[] = []
  const obstacles: ScreenRect[] = []
  within.querySelectorAll<HTMLElement>(PANEL).forEach((el) => {
    const box = boxOf(el, within)
    if (!box) return
    panels.push({ name: el.dataset.panel ?? '', ...box })
    const bandEl = el.dataset.panelFill === '1' ? el.closest<HTMLElement>(BAND) : null
    const band = bandEl ? boxOf(bandEl, within) : null
    if (el.dataset[ROW] === '1') obstacles.push({ left: 0, right: viewport.width, top: box.top, bottom: box.bottom })
    else obstacles.push(band ? { left: box.left, right: box.right, top: band.top, bottom: band.bottom } : box)
  })
  const next = { panels, obstacles, viewport }
  if (same(measured, next)) return
  measured = next
  version++
  listeners.forEach((fn) => fn())
}

function schedule(): void {
  if (frame === 0) frame = requestAnimationFrame(measure)
}

/** Called once by the interface root. Returns the cleanup. */
export function watchLayout(el: HTMLElement): () => void {
  root = el
  const mutations = new MutationObserver(schedule)
  mutations.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-panel', 'data-panel-fill', 'data-panel-row'] })
  const sizes = new ResizeObserver(schedule)
  sizes.observe(el)
  // Cards change height without any node being added (a number gains a digit, a list gains a row).
  // Observed afresh each time, so panels that have left the page are let go.
  const track = (): void => {
    sizes.disconnect()
    sizes.observe(el)
    el.querySelectorAll<HTMLElement>(PANEL).forEach((p) => sizes.observe(p))
  }
  const tracker = new MutationObserver(track)
  tracker.observe(el, { childList: true, subtree: true })
  track()
  window.addEventListener('resize', schedule)
  measure()
  return () => {
    mutations.disconnect()
    tracker.disconnect()
    sizes.disconnect()
    window.removeEventListener('resize', schedule)
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    root = null
    measured = { panels: [], obstacles: [], viewport: { width: 0, height: 0 } }
    version++
    listeners.forEach((fn) => fn())
  }
}

/** Bumps whenever a panel appears, leaves, moves or changes size, or the window is resized. */
export function layoutVersion(): number {
  return version
}

export function onLayoutChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** The box of every interface piece on screen right now. Empty while the interface is not mounted. */
export function panelRects(): readonly PanelRect[] {
  return measured.panels
}

function overlaps(a: ScreenRect, b: ScreenRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

/**
 * The largest rectangle of the window that no panel touches, with the safe
 * margin and gap already taken off. `aspect` (width over height) is the shape
 * of what will be placed there: the rectangle returned is the one in which
 * that shape comes out largest. Without it the largest area wins.
 *
 * `viewport` is only needed before the interface has mounted or when it is
 * switched off; then the whole window less the margin is free.
 */
export function freeRect(aspect?: number, viewport?: ViewportSize): ScreenRect {
  const vp = measured.viewport.width > 0 ? measured.viewport : viewport ?? { width: window.innerWidth, height: window.innerHeight }
  const bounds: ScreenRect = { left: SAFE_MARGIN_PX, top: SAFE_MARGIN_PX, right: vp.width - SAFE_MARGIN_PX, bottom: vp.height - SAFE_MARGIN_PX }
  const blocks = measured.obstacles
    .map((o) => ({ left: o.left - SAFE_GAP_PX, top: o.top - SAFE_GAP_PX, right: o.right + SAFE_GAP_PX, bottom: o.bottom + SAFE_GAP_PX }))
    .filter((o) => overlaps(o, bounds))
  if (blocks.length === 0) return bounds

  const inX = (v: number): boolean => v > bounds.left && v < bounds.right
  const inY = (v: number): boolean => v > bounds.top && v < bounds.bottom
  const lefts = [bounds.left, ...blocks.map((b) => b.right).filter(inX)]
  const rights = [bounds.right, ...blocks.map((b) => b.left).filter(inX)]
  const tops = [bounds.top, ...blocks.map((b) => b.bottom).filter(inY)]
  const bottoms = [bounds.bottom, ...blocks.map((b) => b.top).filter(inY)]

  let best = bounds
  let bestScore = -1
  for (const left of lefts) {
    for (const right of rights) {
      if (right - left < 1) continue
      for (const top of tops) {
        for (const bottom of bottoms) {
          if (bottom - top < 1) continue
          const candidate = { left, top, right, bottom }
          if (blocks.some((b) => overlaps(candidate, b))) continue
          const w = right - left
          const h = bottom - top
          // Size at which the shape fits, with a whisper of area so equal fits prefer the roomier rectangle.
          const score = aspect === undefined ? w * h : Math.min(w, h * aspect) + w * h * 1e-6
          if (score > bestScore) {
            bestScore = score
            best = candidate
          }
        }
      }
    }
  }
  return best
}
