// Zone gauges and floor labels that float over the stage at projected anchors and follow the camera.
// When the stage is not drawing (fallback still, print, grid) they sit in tidy slots instead.

import type { AnchorName, Gauge } from '../contracts'
import type { SlideContext } from '../slides/types'
import { h, s } from './dom'
import { createRing, tick, type Ring } from './ring'
import { stateWord } from './pills'

export interface FloatItem {
  kind: 'gauge' | 'label'
  anchor: AnchorName
  fromStep: number
  gauge?: Gauge
  text?: string
}

/** Centre of an item in frame coordinates, in rem (1rem = 10 px at 1080p). */
export interface Slot {
  x: number
  y: number
}

export interface SafeRect {
  left: number
  top: number
  right: number
  bottom: number
}

interface Live {
  item: FloatItem
  el: HTMLElement
  ring?: Ring
  numEl?: HTMLElement
  shown: number
  ticked: boolean
  on: boolean
  leader: SVGLineElement
  dot: SVGCircleElement
}

const remPx = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 10

export class GaugeLayer {
  private readonly lives: Live[] = []
  private readonly svg: SVGSVGElement
  private step = 0
  private suppressed = false
  private unsubscribe: (() => void) | null = null
  private projected = false

  constructor(
    private readonly ctx: SlideContext,
    private readonly frame: HTMLElement,
    private readonly float: HTMLElement,
    items: FloatItem[],
    private readonly slots: Slot[],
    private readonly safe: () => SafeRect,
  ) {
    this.svg = s('svg', { class: 'leaders', 'aria-hidden': 'true' })
    float.appendChild(this.svg)
    for (const item of items) this.lives.push(this.build(item))
    this.unsubscribe = ctx.stage.onFrame(() => {
      if (this.projected) this.place()
    })
  }

  private build(item: FloatItem): Live {
    const leader = s('line', { class: 'leader' })
    const dot = s('circle', { class: 'leader-dot', r: 4 })
    this.svg.append(leader, dot)
    if (item.kind === 'label' || !item.gauge) {
      const el = h('div', { class: 'floor-label' }, item.text ?? '')
      return { item, el, shown: 0, ticked: true, on: false, leader, dot }
    }
    const g = item.gauge
    const letter = h('span', { class: 'gauge__letter' }, g.label)
    const ring = createRing(g.capacity, g.state, letter)
    const numEl = h('span', { class: 'num gauge__n' }, String(g.count))
    const el = h(
      'div',
      { class: 'gauge', data: { state: g.state, zone: g.label } },
      ring.el,
      h(
        'div',
        { class: 'gauge__text' },
        h('div', { class: 'gauge__count' }, numEl, h('span', { class: 'gauge__cap' }, `/ ${g.capacity}`)),
        stateWord(g.state),
        g.role ? h('div', { class: 'gauge__role' }, g.role) : null,
      ),
    )
    ring.set(g.count)
    return { item, el, ring, numEl, shown: g.count, ticked: false, on: false, leader, dot }
  }

  setStep(step: number, immediate: boolean): void {
    this.step = step
    this.apply(immediate)
  }

  /** Hide everything (the title clip is playing over the stage). */
  setSuppressed(on: boolean, immediate: boolean): void {
    this.suppressed = on
    this.apply(immediate)
  }

  private apply(immediate: boolean): void {
    for (const live of this.lives) {
      const on = !this.suppressed && this.step >= live.item.fromStep
      if (on && !live.on && live.ring && live.item.gauge && !live.ticked) {
        live.ticked = true
        const g = live.item.gauge
        const calm = immediate || this.ctx.calm
        void tick(calm ? g.count : 0, g.count, (v) => {
          live.ring?.set(v)
          if (live.numEl) live.numEl.textContent = String(Math.round(v))
        }, calm)
      }
      live.on = on
      live.el.classList.toggle('is-on', on)
      if (immediate || this.ctx.calm) live.el.classList.add('no-anim')
      else live.el.classList.remove('no-anim')
    }
    this.place()
  }

  onStageChange(): void {
    this.place()
  }

  /** Put every item where it belongs: at its projected anchor, or in its fallback slot. */
  place(): void {
    const probe = this.lives[0] ? this.ctx.stage.project(this.lives[0].item.anchor) : null
    this.projected = probe !== null
    if (!this.projected) {
      this.placeInSlots()
      return
    }
    const rem = remPx()
    const box = this.safe()
    const placed: { live: Live; x: number; y: number; w: number; hgt: number; ax: number; ay: number }[] = []
    for (const live of this.lives) {
      if (live.el.parentElement !== this.float) this.float.appendChild(live.el)
      live.el.style.left = '0'
      live.el.style.top = '0'
      const p = this.ctx.stage.project(live.item.anchor)
      if (!p || !p.visible || !live.on) {
        live.el.classList.add('is-gone')
        live.leader.style.opacity = '0'
        live.dot.style.opacity = '0'
        continue
      }
      live.el.classList.remove('is-gone')
      const w = live.el.offsetWidth
      const hgt = live.el.offsetHeight
      const lift = live.item.kind === 'gauge' ? hgt / 2 + 5.2 * rem : 0
      placed.push({ live, x: p.x, y: p.y - lift, w, hgt, ax: p.x, ay: p.y })
    }
    // Clamp into the safe area, then push overlapping items apart (a few passes are enough for four).
    const clamp = (q: (typeof placed)[number]): void => {
      q.x = Math.min(Math.max(q.x, box.left + q.w / 2), box.right - q.w / 2)
      q.y = Math.min(Math.max(q.y, box.top + q.hgt / 2), box.bottom - q.hgt / 2)
    }
    placed.forEach(clamp)
    const gap = 1.4 * rem
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i]!
          const b = placed[j]!
          const ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x)
          const oy = (a.hgt + b.hgt) / 2 + gap - Math.abs(a.y - b.y)
          if (ox > 0 && oy > 0) {
            if (ox < oy) {
              const d = ox / 2
              if (a.x < b.x) (a.x -= d), (b.x += d)
              else (a.x += d), (b.x -= d)
            } else {
              const d = oy / 2
              if (a.y < b.y) (a.y -= d), (b.y += d)
              else (a.y += d), (b.y -= d)
            }
            clamp(a)
            clamp(b)
          }
        }
      }
    }
    for (const q of placed) {
      q.live.el.style.transform = `translate(${Math.round(q.x - q.w / 2)}px, ${Math.round(q.y - q.hgt / 2)}px)`
      const isGauge = q.live.item.kind === 'gauge'
      // Leader from the anchor to the nearest point on the card's edge.
      const ex = Math.min(Math.max(q.ax, q.x - q.w / 2 + 1.2 * rem), q.x + q.w / 2 - 1.2 * rem)
      const ey = q.ay > q.y ? q.y + q.hgt / 2 : q.y - q.hgt / 2
      const far = Math.hypot(ex - q.ax, ey - q.ay) > 0.6 * rem
      q.live.leader.setAttribute('x1', String(q.ax))
      q.live.leader.setAttribute('y1', String(q.ay))
      q.live.leader.setAttribute('x2', String(ex))
      q.live.leader.setAttribute('y2', String(ey))
      q.live.leader.style.opacity = isGauge && far ? '1' : '0'
      q.live.dot.setAttribute('cx', String(q.ax))
      q.live.dot.setAttribute('cy', String(q.ay))
      q.live.dot.style.opacity = isGauge ? '1' : '0'
    }
  }

  private placeInSlots(): void {
    this.lives.forEach((live, i) => {
      if (live.el.parentElement !== this.frame) this.frame.appendChild(live.el)
      live.leader.style.opacity = '0'
      live.dot.style.opacity = '0'
      live.el.classList.toggle('is-gone', !live.on)
      const slot = this.slots[i] ?? { x: 20 + i * 24, y: 60 }
      live.el.style.left = `${slot.x}rem`
      live.el.style.top = `${slot.y}rem`
      live.el.style.transform = 'translate(-50%, -50%)'
    })
  }

  dispose(): void {
    this.unsubscribe?.()
    this.unsubscribe = null
  }
}
