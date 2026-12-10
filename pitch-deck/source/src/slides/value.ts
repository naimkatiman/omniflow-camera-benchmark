// Slide 9: what eight avoided paid hours could be worth. Staffing columns, the eight blocks that differ
// lift out and become the sum; "Hypothetical gross savings" and "Not a simulation result" stay locked
// beside the figure on every step. RM96 is real text; the m09 video is not laid over it, because its
// own "Hypothetical gross savings" pill would duplicate the locked one while it plays.

import type { SlideContent } from '../contracts'
import { h } from '../ui/dom'
import { caveatPill, simPill } from '../ui/pills'
import { staffingChart } from '../ui/staffing'
import { infoCard } from '../ui/links'
import { reveal } from '../ui/panel'
import { buildFrame } from './frame'
import { valuePanel } from './panels'
import type { SlideContext, SlideView } from './types'

export function valueSlide(slide: SlideContent, ctx: SlideContext): SlideView {
  const p = valuePanel(slide.panel ?? {})
  const f = buildFrame(slide, ctx)

  const chart = staffingChart(p.rows, p.legend)
  const chartCard = h('div', { class: 'card value-chart' }, h('div', { class: 'value-chart__cap' }, simPill(p.chartLabel)), chart.el)

  const pills = slide.caveats.filter((c) => c.kind === 'pill')
  const savingIsPill = pills.some((c) => c.text === p.savingLabel)
  const blocks = h('div', { class: 'figure__blocks', 'aria-hidden': 'true' }, Array.from({ length: chart.diff }, () => h('span', { class: 'block is-filled is-avoided' })))
  const figureBody = h(
    'div',
    { class: 'figure__drawing' },
    savingIsPill ? null : h('p', { class: 'figure__label' }, p.savingLabel),
    blocks,
    h('p', { class: 'figure__sum' }, p.sum),
    h('p', { class: 'figure__saving num' }, p.saving),
    h('p', { class: 'figure__period' }, p.period),
    h('p', { class: 'figure__scope' }, p.scope),
  )
  const figure = h('div', { class: 'card figure rv' }, figureBody)
  // Benefits first: the figure below it fades in on the last step, so nothing sits under an empty space.
  const side = h('div', { class: 'value-side' }, infoCard(p.benefits, 'benefits'), h('div', { class: 'figure-cap' }, pills.map((c) => caveatPill(c.text))), figure)
  f.frame.append(h('div', { class: 'value' }, chartCard, side))

  return {
    root: f.root,
    setStep(step, immediate) {
      const lifted = step >= p.savingFromStep
      chart.set(step, lifted)
      f.frame.classList.toggle('no-anim', immediate || ctx.calm)
      reveal(figure, lifted)
    },
    onStageChange() {},
    layout() {},
    dispose() {},
  }
}
