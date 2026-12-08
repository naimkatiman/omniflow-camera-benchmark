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
/**
 * A card marked `data-panel-grows="1"` changes height as its content does (an alert gains a row, a gauge appears).
 * For composition its box is rounded outward to this grid, so the camera does not shift each time a row comes or goes.
 */
const GROWS = 'panelGrows'
const GROW_STEP_PX = 40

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
    obstacles.push(el.dataset[GROWS] === '1'
      ? { left: box.left, right: box.right, top: Math.floor(box.top / GROW_STEP_PX) * GROW_STEP_PX, bottom: Math.ceil(box.bottom / GROW_STEP_PX) * GROW_STEP_PX }
      : box)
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
  mutations.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-panel', 'data-panel-grows'] })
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

/**
 * What the camera composes around: the part of the window a subject may use (the window less the safe margin) and
 * every interface piece inside it, each with the safe gap already added. `viewport` is only needed before the
 * interface has mounted or when it is switched off; then the whole window less the margin is clear.
 */
export function clearSpace(viewport?: ViewportSize): { bounds: ScreenRect; blocks: ScreenRect[] } {
  const vp = measured.viewport.width > 0 ? measured.viewport : viewport ?? { width: window.innerWidth, height: window.innerHeight }
  const bounds: ScreenRect = { left: SAFE_MARGIN_PX, top: SAFE_MARGIN_PX, right: vp.width - SAFE_MARGIN_PX, bottom: vp.height - SAFE_MARGIN_PX }
  const blocks = measured.obstacles.map((o) => ({ left: o.left - SAFE_GAP_PX, top: o.top - SAFE_GAP_PX, right: o.right + SAFE_GAP_PX, bottom: o.bottom + SAFE_GAP_PX }))
  return { bounds, blocks }
}
