// Slide 3 panel: the entrance forecast device. Ring 86 / 120 (observed, solid), then a dashed projection
// with its soft band to 121 that crosses the 120 limit.

import type { Caveat } from '../contracts'
import type { ForecastPanel } from '../slides/panels'
import type { SlideContext } from '../slides/types'
import { h, s } from './dom'
import { createRing, tick } from './ring'
import { stateWord } from './pills'
import { panelCaption, reveal, type PanelView } from './panel'

const W = 320
const H = 176
const Y_MIN = 80
const Y_MAX = 126
const X0 = 14
const X1 = W - 14
const yOf = (v: number): number => H - 14 - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * (H - 34)

export function forecastPanel(ctx: SlideContext, p: ForecastPanel, pills: Caveat[]): PanelView {
  const numEl = h('span', { class: 'num forecast__n' }, String(p.count))
  const ring = createRing(p.capacity, 'building', h('span', { class: 'forecast__count' }, numEl, h('span', { class: 'forecast__cap' }, `/ ${p.capacity}`)))
  ring.set(p.count)

  // Chart: the limit, today's observed count, and the dashed projection with its band.
  const yNow = yOf(p.count)
  const yEnd = yOf(p.projected)
  const yLim = yOf(p.capacity)
  const band = s('path', { class: 'chart__band', d: `M${X0} ${yNow} L${X1} ${yEnd - 16} L${X1} ${yEnd + 16} Z` })
  const proj = s('path', { class: 'chart__proj', d: `M${X0} ${yNow} L${X1} ${yEnd}`, pathLength: 1 })
  const chartSvg = s(
    'svg',
    { class: 'chart__svg', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    s('line', { class: 'chart__limit', x1: 0, x2: W, y1: yLim, y2: yLim }),
    s('line', { class: 'chart__base', x1: 0, x2: W, y1: H - 2, y2: H - 2 }),
    s('g', { class: 'chart__future' }, band, proj, s('circle', { class: 'chart__end', cx: X1, cy: yEnd, r: 6 })),
    s('circle', { class: 'chart__now', cx: X0, cy: yNow, r: 7 }),
  )
  const future = h('div', { class: 'chart__labels-future rv' }, h('span', { class: 'chart__lab chart__lab--end num', style: { top: `${(yEnd / H) * 100}%` } }, String(p.projected)), h('span', { class: 'chart__lab chart__lab--horizon' }, p.horizon))
  const chart = h(
    'div',
    { class: 'chart' },
    chartSvg,
    h('span', { class: 'chart__lab chart__lab--limit num', style: { top: `${(yLim / H) * 100}%` } }, String(p.capacity)),
    future,
  )
  const row = h('div', { class: 'forecast__row' }, h('div', { class: 'forecast__gauge' }, ring.el, stateWord('building')), chart)
  const projected = h('p', { class: 'forecast__projected pred rv' }, p.projectedLine)
  const action = h('p', { class: 'forecast__action rv' }, h('span', { class: 'pill pill--system' }, p.action))
  const body = h('div', { class: 'card panel forecast rv' }, row, projected, action)
  const el = h('div', { class: 'panel-wrap' }, panelCaption(p.label, pills), body)

  // The DOM drawing is the panel at every size: the ring ticks to the count on its step and the dashed
  // projection draws in on the next. The m03 EffectCraft piece shows the same thing at 720 px; scaled into
  // this column its smallest words would fall under the 18 px floor, so it is not used here.
  let ticked = false
  function apply(step: number, immediate: boolean): void {
    const calm = immediate || ctx.calm
    reveal(body, step >= p.fromStep)
    reveal(future, step >= p.projectedFromStep)
    reveal(projected, step >= p.projectedFromStep)
    reveal(action, step >= p.projectedFromStep)
    chart.classList.toggle('is-projected', step >= p.projectedFromStep)
    el.classList.toggle('no-anim', calm)
    if (step >= p.fromStep && !ticked) {
      ticked = true
      void tick(calm ? p.count : 0, p.count, (v) => {
        ring.set(v)
        numEl.textContent = String(Math.round(v))
      }, calm)
    }
  }

  return {
    el,
    setStep(step, immediate) {
      apply(step, immediate)
    },
    dispose() {},
  }
}
