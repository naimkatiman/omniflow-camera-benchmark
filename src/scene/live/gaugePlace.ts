/**
 * Where a gauge pill sits on screen. It floats above its anchor on the model
 * unless that would put it under the window edge or an interface panel; then
 * it slides to the nearest free place and its pointer leans back toward the
 * anchor, so it still reads as belonging to its zone.
 */
import { Vector3, type Camera, type Object3D } from 'three'
import { SAFE_MARGIN_PX, panelRects } from '../../ui/lib/layout'
import type { GaugeSink } from './gaugeParts'

/** Clear space kept between a pill and a panel, and between two pills. */
const PANEL_GAP_PX = 10
const PILL_GAP_PX = 6
/** A pill that has not been placed for this long is off the page and no longer in anyone's way. */
const STALE_MS = 250
/** An anchor further than this outside the window is another part of the store: its pill leaves instead of crowding the edge. */
const OFFSCREEN_LIMIT_PX = 140
/** The pointer stays this far from the pill's rounded ends. */
const TIP_INSET_PX = 20
/** Frames between size readings: the pill changes width only when a number gains a digit. */
const REMEASURE_EVERY = 30
/** A pill that is not laid out is asked again sooner, so it is placed soon after it comes back. */
const REMEASURE_HIDDEN_EVERY = 6

export interface GaugePlacer {
  /** Position callback for the gauge's Html wrapper. */
  place: (el: Object3D, camera: Camera, size: { width: number; height: number }) => number[]
  /** Call when the gauge leaves the page: its place stops being an obstacle and its slot is reused. */
  release: () => void
}

const projected = new Vector3()

interface Placed { left: number; top: number; right: number; bottom: number; at: number; free: boolean }
/** Where every pill last landed. A pill gives way to those in earlier slots, so two never swap places. */
const placed: Placed[] = []

function claim(): number {
  const spare = placed.findIndex((p) => p.free)
  if (spare >= 0) {
    placed[spare].free = false
    return spare
  }
  return placed.push({ left: 0, top: 0, right: 0, bottom: 0, at: -Infinity, free: false }) - 1
}

function clamp(v: number, lo: number, hi: number): number {
  return hi < lo ? lo : Math.min(Math.max(v, lo), hi)
}

/**
 * Places one gauge. gapPx is the space between the pill and its anchor point
 * (the pointer lives in it).
 */
export function createGaugePlacer(sink: GaugeSink, gapPx: () => number): GaugePlacer {
  let w = 0
  let h = 0
  let calls = 0
  let tipX = Number.NaN
  let tipSide = ''
  let away = false
  const rank = claim()
  const own = placed[rank]

  const place: GaugePlacer['place'] = (el, camera, size) => {
    projected.setFromMatrixPosition(el.matrixWorld).project(camera)
    const ax = Math.round((projected.x * 0.5 + 0.5) * size.width)
    const ay = Math.round((-projected.y * 0.5 + 0.5) * size.height)
    const root = sink.root
    if (!root) return [ax, ay]
    if (calls++ % (w === 0 ? REMEASURE_HIDDEN_EVERY : REMEASURE_EVERY) === 0) {
      w = root.offsetWidth
      h = root.offsetHeight
    }
    // Not laid out (hidden while its detail card is open): nothing to place.
    if (w === 0) {
      own.at = -Infinity
      return [ax, ay]
    }
    const limit = OFFSCREEN_LIMIT_PX
    const nowAway = ax < -limit || ax > size.width + limit || ay < -limit || ay > size.height + limit
    if (nowAway !== away) {
      away = nowAway
      root.dataset.away = nowAway ? '1' : '0'
    }
    if (nowAway) {
      own.at = -Infinity
      return [ax, ay]
    }
    const now = performance.now()

    const gap = gapPx()
    const minLeft = SAFE_MARGIN_PX
    const maxLeft = size.width - SAFE_MARGIN_PX - w
    const minTop = SAFE_MARGIN_PX
    const maxTop = size.height - SAFE_MARGIN_PX - h
    let left = clamp(ax - w / 2, minLeft, maxLeft)
    let top = clamp(ay - gap - h, minTop, maxTop)

    // Twice over the obstacles (panels, then the pills placed before this one): leaving one can land the pill on its neighbour.
    const panels = panelRects()
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < panels.length + rank; i++) {
        const isPanel = i < panels.length
        const p = isPanel ? panels[i] : placed[i - panels.length]
        if (!isPanel && now - (p as Placed).at > STALE_MS) continue
        const gapTo = isPanel ? PANEL_GAP_PX : PILL_GAP_PX
        const pl = p.left - gapTo
        const pr = p.right + gapTo
        const pt = p.top - gapTo
        const pb = p.bottom + gapTo
        if (left >= pr || left + w <= pl || top >= pb || top + h <= pt) continue
        // The shortest way out that stays inside the window.
        let best = Infinity
        let nextLeft = left
        let nextTop = top
        if (pl - w >= minLeft && left - (pl - w) < best) { best = left - (pl - w); nextLeft = pl - w; nextTop = top }
        if (pr <= maxLeft && pr - left < best) { best = pr - left; nextLeft = pr; nextTop = top }
        if (pt - h >= minTop && top - (pt - h) < best) { best = top - (pt - h); nextLeft = left; nextTop = pt - h }
        if (pb <= maxTop && pb - top < best) { best = pb - top; nextLeft = left; nextTop = pb }
        left = nextLeft
        top = nextTop
      }
    }

    own.left = left
    own.top = top
    own.right = left + w
    own.bottom = top + h
    own.at = now
    const cx = Math.round(left + w / 2)
    const nextTipX = Math.round(clamp(ax - cx, TIP_INSET_PX - w / 2, w / 2 - TIP_INSET_PX))
    const nextTipSide = ay < top + h / 2 ? 'top' : 'bottom'
    if (nextTipX !== tipX) {
      tipX = nextTipX
      root.style.setProperty('--ofl-tip-x', `${nextTipX}px`)
    }
    if (nextTipSide !== tipSide) {
      tipSide = nextTipSide
      root.dataset.tip = nextTipSide
    }
    return [cx, Math.round(top + h + gap)]
  }
  const release = (): void => {
    own.at = -Infinity
    own.free = true
  }
  return { place, release }
}
