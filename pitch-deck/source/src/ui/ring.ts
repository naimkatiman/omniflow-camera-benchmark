// The count over capacity signature: a ring that fills in the state colour; past capacity it is full and
// a second, thinner lap shows by how much (the product's CountRing, in plain SVG).

import type { ZoneState } from '../contracts'
import { s, h } from './dom'
import { STATE_COLOR } from './glyphs'
import { track } from '../deck/settle'

type Shown = Exclude<ZoneState, 'none'>

const S = 100
const STROKE = 8.5
const LAP = 3.6
const R = S / 2 - LAP - 3 - STROKE / 2
const R_OVER = R + STROKE / 2 + 2 + LAP / 2
const C = 2 * Math.PI * R
const C_OVER = 2 * Math.PI * R_OVER

export interface Ring {
  el: HTMLElement
  /** Set the shown count (fractional while ticking). */
  set(count: number): void
  setState(state: Shown): void
}

/** A ring; `inner` sits in its hollow (a zone letter or the numerals). */
export function createRing(capacity: number, state: Shown, inner?: Node, options: { dashed?: boolean } = {}): Ring {
  const track_ = s('circle', { cx: S / 2, cy: S / 2, r: R, fill: 'none', stroke: '#DDE1E6', 'stroke-width': STROKE })
  const arc = s('circle', { cx: S / 2, cy: S / 2, r: R, fill: 'none', 'stroke-width': STROKE, 'stroke-linecap': 'round', 'stroke-dasharray': `0 ${C}` })
  const over = s('circle', { cx: S / 2, cy: S / 2, r: R_OVER, fill: 'none', 'stroke-width': LAP, 'stroke-linecap': 'round', 'stroke-dasharray': `0 ${C_OVER}` })
  if (options.dashed) track_.setAttribute('stroke-dasharray', '3 3')
  const svg = s('svg', { viewBox: `0 0 ${S} ${S}`, 'aria-hidden': 'true', focusable: 'false' }, s('g', { transform: `rotate(-90 ${S / 2} ${S / 2})` }, track_, arc, over))
  const el = h('span', { class: 'ring' }, svg, inner ? h('span', { class: 'ring__inner' }, inner) : null)
  let current = 0
  const paint = (): void => {
    const fill = Math.min(1, Math.max(0, current / capacity))
    const extra = Math.min(1, Math.max(0, (current - capacity) / capacity))
    arc.setAttribute('stroke-dasharray', fill <= 0 ? `0 ${C}` : `${C * fill} ${C}`)
    over.setAttribute('stroke-dasharray', extra <= 0 ? `0 ${C_OVER}` : `${C_OVER * extra} ${C_OVER}`)
    over.style.opacity = extra > 0 ? '1' : '0'
  }
  const setState = (next: Shown): void => {
    const color = STATE_COLOR[next]
    arc.setAttribute('stroke', color)
    over.setAttribute('stroke', color)
    el.dataset.state = next
  }
  setState(state)
  paint()
  return {
    el,
    set(count) {
      current = count
      paint()
    },
    setState,
  }
}

/**
 * Tick a number from `from` to `to`, calling `apply` each frame with the current value.
 * Calm (still, print, reduced motion): lands at once.
 */
export function tick(from: number, to: number, apply: (value: number) => void, calm: boolean, ms = 700): Promise<void> {
  if (calm || from === to) {
    apply(to)
    return Promise.resolve()
  }
  return track(
    new Promise<void>((resolve) => {
      const start = performance.now()
      const step = (now: number): void => {
        const t = Math.min(1, (now - start) / ms)
        const eased = 1 - Math.pow(1 - t, 3)
        apply(from + (to - from) * eased)
        if (t < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    }),
  )
}
