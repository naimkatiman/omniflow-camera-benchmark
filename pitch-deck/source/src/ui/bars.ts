// Slide 6 panel, the hero result: three bars on a minutes axis. Bars are banded and dashed because
// they are simulated. Every figure is real text and the bars grow in the DOM.

import type { Caveat } from '../contracts'
import type { ComparePanel } from '../slides/panels'
import type { SlideContext } from '../slides/types'
import { h } from './dom'
import { panelCaption, reveal, type PanelView } from './panel'

export function barsPanel(ctx: SlideContext, p: ComparePanel, pills: Caveat[]): PanelView {
  const [bigNum, ...bigRest] = p.big.text.split(' ')
  const big = h(
    'div',
    { class: 'compare__big' },
    h('p', { class: 'compare__figure' }, h('span', { class: 'num' }, bigNum ?? ''), bigRest.length ? ` ${bigRest.join(' ')}` : ''),
    h('p', { class: 'compare__name' }, p.big.name),
  )
  const minutes = Math.round(p.horizonSeconds / 60)
  const bars = h(
    'ul',
    // One grid line per minute, whatever the axis length.
    { class: 'bars', style: { '--grid': `${100 / minutes}%` } },
    p.options.map((o) =>
      h(
        'li',
        { class: `bar${o.chosen ? ' is-chosen' : ''}` },
        h('div', { class: 'bar__head' }, h('span', { class: 'bar__name' }, o.name), h('span', { class: 'bar__text' }, o.text)),
        h('div', { class: 'bar__track' }, h('span', { class: 'bar__fill', style: { '--w': String(Math.min(1, o.seconds / p.horizonSeconds)) } })),
      ),
    ),
  )
  const ticks = h(
    'div',
    { class: 'axis', 'aria-hidden': 'true' },
    Array.from({ length: minutes + 1 }, (_, i) => h('span', { class: 'axis__tick num', style: { left: `${(i / minutes) * 100}%` } }, String(i))),
  )
  const drawing = h('div', { class: 'compare__drawing' }, big, h('p', { class: 'compare__axis' }, p.axis), bars, ticks)
  const body = h('div', { class: 'card panel compare rv' }, drawing, h('p', { class: 'compare__aside' }, p.aside))
  const el = h('div', { class: 'panel-wrap' }, panelCaption(p.label, pills), body)

  let on = false
  return {
    el,
    setStep(step, immediate) {
      const next = step >= p.fromStep
      reveal(body, next)
      el.classList.toggle('no-anim', immediate || ctx.calm)
      if (next && !on) {
        if (immediate || ctx.calm) body.classList.add('is-grown')
        else {
          body.classList.remove('is-grown')
          requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('is-grown')))
        }
      }
      on = next
    },
    dispose() {},
  }
}
