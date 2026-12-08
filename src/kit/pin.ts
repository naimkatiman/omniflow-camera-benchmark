/**
 * pin(): keeps a page's own HTML element beside a place in the scene. The seat is chosen by the twin's own placer
 * (scene/live/gaugePlace.ts): beside the place and never on it, clear of the page's cards, of the other pins and,
 * as far as possible, of people; joined to the edge of the place by a thin line that therefore runs round the
 * model, never across it. Pins fade out while the camera flies and come back when it rests.
 *
 * Everything here is styled through the CSS object model, element by element: no style element and no style
 * attribute written as text, so it works under `style-src 'self'`.
 */
import { Object3D, Vector3, type Camera } from 'three'
import { MAX_POLY } from '../scene/live/gaugeGeom'
import type { StoreObstacles } from '../scene/live/gaugeObstacles'
import { createGaugePlacer, type GaugePlacer, type MarkerSink } from '../scene/live/gaugePlace'
import type { CameraMotion } from '../scene/live/travel'
import { color, ease, stateColor } from '../theme/tokens'
import type { Rect, Vec3, WorldState } from './base'

export interface PinOptions {
  /** Floor outline of what the element describes. Default: a square of `radius` about the point. */
  rect?: Rect
  /** Half side of the default outline, metres. Default 0.45: one person and the floor around their feet. */
  radius?: number
  /** Height of what stands on the outline and must not be covered. Default: the point's y. */
  height?: number
  /**
   * How unwelcome each seat is, as seen on screen: right, upper right, above, upper left, left, lower left, below,
   * lower right. 0 is the favourite, 80 is as bad as lying on another place. Default: no preference.
   */
  sides?: readonly number[]
  /** Length of the line between the element and the edge of the place, pixels. Default 22, the twin's. */
  lead?: number
  /** False draws no line. Default true. */
  leader?: boolean
  /** Colours the dot at the end of the line. */
  state?: WorldState
  /** Lower places first: a pin gives way to every pin with a lower number. Default: the order they were made in. */
  priority?: number
  /**
   * What happens when every seat beside the place has somebody under it. True (default) keeps the pin on the page in
   * the least crowded seat; false takes it off the page until a seat is free, as the twin's zone markers do.
   */
  stay?: boolean
}

export interface Pin {
  readonly element: HTMLElement
  /** False while the pin has no free seat or its place is off screen. */
  readonly shown: boolean
  set(next: { at?: Vec3; rect?: Rect; state?: WorldState | null }): void
  /** Takes the element out of the scene layer and hands it back. */
  remove(): HTMLElement
}

const PERSON_HEIGHT_M = 1.78
const PERSON_ASPECT = 0.34
const MAX_PEOPLE = 512
const MAX_HARD = 48
/** The twin keeps ten pixels between a pill and a card; the placer adds five of its own round every hard box. */
const CARD_GAP_PX = 5
const NO_PREFERENCE = [0, 0, 0, 0, 0, 0, 0, 0] as const

const DOT_COLOR: Record<WorldState, string> = { ...stateColor, uncertain: color.uncertain }

interface PinInternal extends Pin {
  place(camera: Camera, size: { width: number; height: number }, motion: CameraMotion): boolean
  /** The page has just changed (a cut, a new size): take the best seat at once instead of waiting for a turn. */
  reset(): void
  dispose(): void
}

/** After a pin is made, the camera comes to rest or the page changes size, frames keep coming this long so every pin finds its seat. */
const SEATING_MS = 900

export interface ScreenBox { left: number; top: number; right: number; bottom: number }

const v = new Vector3()

export class PinLayer {
  readonly layer: HTMLDivElement
  private readonly pins = new Set<PinInternal>()
  /**
   * The twin's own obstacle record, so its placer treats people as it does in the twin: a seat with somebody under it
   * is the last one taken. The page's cards go in as the hard boxes. The floor map stays off (floorOk false): the
   * twin's map of where people walk is the store's, and a page's layout is its own.
   */
  private readonly obstacles: StoreObstacles = {
    props: new Float32Array(MAX_HARD * 4), propN: 0, soft: new Float32Array(5), softN: 0,
    floor: new Float32Array(MAX_POLY * 2), floorN: 0, floorAt: -Infinity,
    people: new Float32Array(MAX_PEOPLE * 4), peopleN: 0, route: new Float32Array(2), routeN: 0, tags: new Float32Array(4), tagN: 0,
    clip: new Float64Array(16), toFloor: new Float64Array(9), floorOk: false, width: 1, height: 1,
    seenX: new Float32Array(1), seenZ: new Float32Array(1), seenN: 0,
  }
  private motion: CameraMotion = 'rest'
  private made = 0
  private seatingUntil = 0
  private readonly sizes: ResizeObserver | null

  constructor(canvas: HTMLCanvasElement, private readonly anchorParent: Object3D, private readonly wake: () => void) {
    const host = canvas.parentElement
    if (!host) throw new Error('OmniFlow world: the canvas must be in the document before createWorld is called')
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
    const layer = document.createElement('div')
    layer.dataset.omniflow = 'pins'
    const s = layer.style
    s.position = 'absolute'
    s.left = '0'
    s.top = '0'
    s.width = '100%'
    s.height = '100%'
    s.overflow = 'hidden'
    s.pointerEvents = 'none'
    canvas.insertAdjacentElement('afterend', layer)
    this.layer = layer
    this.sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.wake())
    this.fit(canvas)
  }

  /** Lays the layer over the canvas exactly, wherever the canvas sits in its parent. */
  fit(canvas: HTMLCanvasElement): void {
    const s = this.layer.style
    s.left = `${canvas.offsetLeft}px`
    s.top = `${canvas.offsetTop}px`
    s.width = `${canvas.clientWidth}px`
    s.height = `${canvas.clientHeight}px`
  }

  /** Every pin looks for its best seat afresh, and frames keep coming until they have had the time to. */
  nudge(): void {
    if (this.pins.size === 0) return
    for (const pin of this.pins) pin.reset()
    this.seatingUntil = performance.now() + SEATING_MS
    this.wake()
  }

  get count(): number {
    return this.pins.size
  }

  /** Pins that have a seat right now. */
  get shown(): number {
    let n = 0
    for (const pin of this.pins) if (pin.shown) n++
    return n
  }

  create(element: HTMLElement, at: Vec3, options: PinOptions = {}): Pin {
    const radius = options.radius ?? 0.45
    const rect: Rect = options.rect ? { ...options.rect } : { x0: at[0] - radius, z0: at[2] - radius, x1: at[0] + radius, z1: at[2] + radius }
    const hasOwnRect = options.rect !== undefined
    const height = options.height ?? Math.max(at[1], 0)
    const order = this.made++

    const seat = document.createElement('div')
    seat.style.position = 'absolute'
    seat.style.left = '0'
    seat.style.top = '0'
    seat.style.pointerEvents = 'none'
    seat.style.visibility = 'hidden'
    const root = document.createElement('div')
    root.style.position = 'relative'
    root.style.width = 'max-content'
    root.style.pointerEvents = 'auto'
    root.style.transition = `opacity 260ms ${ease.out}`
    // The placer writes '1' here when the pin has no seat; it starts from '0' and only writes a change.
    root.dataset.away = '0'

    let lead: HTMLDivElement | null = null
    let dot: HTMLDivElement | null = null
    if (options.leader !== false) {
      lead = document.createElement('div')
      const ls = lead.style
      ls.position = 'absolute'
      ls.left = '0'
      ls.top = '0'
      ls.width = '0'
      ls.height = '0'
      ls.transformOrigin = '0 0'
      ls.pointerEvents = 'none'
      const line = document.createElement('div')
      const lineStyle = line.style
      lineStyle.position = 'absolute'
      lineStyle.left = '0'
      lineStyle.right = '0'
      lineStyle.top = '-1px'
      lineStyle.height = '2px'
      lineStyle.background = color.inkSoft
      lineStyle.borderRadius = '1px'
      lineStyle.boxShadow = '0 0 0 1px rgba(255,255,255,0.8)'
      dot = document.createElement('div')
      const ds = dot.style
      ds.position = 'absolute'
      ds.right = '-5px'
      ds.top = '-5px'
      ds.width = '10px'
      ds.height = '10px'
      ds.boxSizing = 'border-box'
      ds.background = color.card
      ds.border = `2.5px solid ${color.inkSoft}`
      ds.borderRadius = '50%'
      ds.boxShadow = '0 0 0 1px rgba(255,255,255,0.8)'
      ds.transition = `border-color 300ms ${ease.out}`
      lead.append(line, dot)
      root.append(lead)
    }
    root.append(element)
    seat.append(root)
    this.layer.append(seat)
    this.sizes?.observe(root)

    // The dot at the end of the line takes the state colour: the one given here, or else the element's own
    // `--state` custom property (the shell's marker pill sets it), followed as the element changes class.
    let state: WorldState | null = options.state ?? null
    const paintDot = (): void => {
      if (!dot) return
      const own = state ? DOT_COLOR[state] : getComputedStyle(element).getPropertyValue('--state').trim()
      dot.style.borderColor = own || color.inkSoft
    }
    paintDot()
    const watcher = dot && typeof MutationObserver !== 'undefined' ? new MutationObserver(paintDot) : null
    watcher?.observe(element, { attributes: true, attributeFilter: ['class'] })

    const anchor = new Object3D()
    this.anchorParent.add(anchor)

    const sink: MarkerSink = { root, lead }
    const placer: GaugePlacer = createGaugePlacer(sink, { rect, height, sides: options.sides ?? NO_PREFERENCE }, {
      leadPx: () => (lead ? options.lead ?? 22 : 8),
      obstacles: () => this.obstacles,
      priority: () => options.priority ?? order,
      motion: () => this.motion,
      guarded: () => false,
      neighbour: () => null,
      insists: () => options.stay !== false,
    })

    let shown = false
    let travel = false
    let lastLeft = NaN
    let lastTop = NaN
    const pin: PinInternal = {
      element,
      get shown() { return shown && !travel },
      set: (next) => {
        if (next.rect) Object.assign(rect, next.rect)
        else if (next.at && !hasOwnRect) Object.assign(rect, { x0: next.at[0] - radius, z0: next.at[2] - radius, x1: next.at[0] + radius, z1: next.at[2] + radius })
        if (next.state !== undefined) {
          state = next.state
          paintDot()
        }
        this.wake()
      },
      place: (camera, size, motion) => {
        const away = motion === 'travel'
        if (away !== travel) {
          travel = away
          root.style.opacity = away ? '0' : '1'
          root.style.transition = away ? 'opacity 110ms linear' : `opacity 260ms ${ease.out}`
          root.style.pointerEvents = away ? 'none' : 'auto'
        }
        const [left, top] = placer.place(anchor, camera, size)
        const visible = root.dataset.away !== '1'
        if (visible !== shown) {
          shown = visible
          seat.style.visibility = visible ? 'visible' : 'hidden'
        }
        if (!visible) return false
        if (left === lastLeft && top === lastTop) return false
        lastLeft = left
        lastTop = top
        seat.style.transform = `translate(${left}px,${top}px)`
        return true
      },
      remove: () => {
        this.pins.delete(pin)
        pin.dispose()
        this.wake()
        return element
      },
      reset: () => placer.reset(),
      dispose: () => {
        placer.release()
        watcher?.disconnect()
        this.sizes?.unobserve(root)
        anchor.removeFromParent()
        element.remove()
        seat.remove()
      },
    }
    this.pins.add(pin)
    placer.reset()
    this.seatingUntil = performance.now() + SEATING_MS
    this.wake()
    return pin
  }

  /**
   * Once a frame, after the camera has moved. `cards` are the page's own pieces in canvas pixels; `people` are x, z
   * pairs in the model's metres. Returns true while a pin is still gliding to its seat.
   */
  update(camera: Camera, size: { width: number; height: number }, motion: CameraMotion, cards: readonly ScreenBox[], crowds: Iterable<{ spots: Float32Array; spotCount: number }>): boolean {
    if (this.pins.size === 0) return false
    // Back from a glide: the pins were let go for it, and each takes its seat in the new view at once.
    if (this.motion === 'travel' && motion !== 'travel') this.nudge()
    this.motion = motion
    const o = this.obstacles
    o.propN = 0
    for (const card of cards) {
      if (o.propN >= MAX_HARD) break
      const at = o.propN++ * 4
      o.props[at] = card.left - CARD_GAP_PX
      o.props[at + 1] = card.top - CARD_GAP_PX
      o.props[at + 2] = card.right + CARD_GAP_PX
      o.props[at + 3] = card.bottom + CARD_GAP_PX
    }
    o.peopleN = 0
    o.width = size.width
    o.height = size.height
    const world = this.anchorParent.matrixWorld
    for (const crowd of crowds) {
      for (let i = 0; i < crowd.spotCount && o.peopleN < MAX_PEOPLE; i++) {
        const x = crowd.spots[i * 2]
        const z = crowd.spots[i * 2 + 1]
        v.set(x, 0, z).applyMatrix4(world).project(camera)
        if (v.z <= -1 || v.z >= 1) continue
        const fx = (v.x * 0.5 + 0.5) * size.width
        const fy = (-v.y * 0.5 + 0.5) * size.height
        v.set(x, PERSON_HEIGHT_M, z).applyMatrix4(world).project(camera)
        if (v.z <= -1 || v.z >= 1) continue
        const hx = (v.x * 0.5 + 0.5) * size.width
        const hy = (-v.y * 0.5 + 0.5) * size.height
        const half = (Math.abs(fy - hy) * PERSON_ASPECT) / 2 + 1
        const at = o.peopleN++ * 4
        o.people[at] = Math.min(fx, hx) - half
        o.people[at + 1] = Math.min(fy, hy)
        o.people[at + 2] = Math.max(fx, hx) + half
        o.people[at + 3] = Math.max(fy, hy)
      }
    }
    let moved = performance.now() < this.seatingUntil
    for (const pin of this.pins) if (pin.place(camera, size, motion)) moved = true
    return moved
  }

  dispose(): void {
    for (const pin of this.pins) pin.dispose()
    this.pins.clear()
    this.sizes?.disconnect()
    this.layer.remove()
  }
}
