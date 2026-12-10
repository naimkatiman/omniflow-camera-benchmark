// Slide 2: one shopping trip, five problems. A five-station rail along the bottom; each step reaches one
// station while the stage draws the blue route to its floor marker.

import type { SlideContent } from '../contracts'
import { h } from '../ui/dom'
import { icon } from '../ui/art'
import { caveatPill } from '../ui/pills'
import { LottiePiece, moments } from '../ui/media'
import { buildFrame } from './frame'
import { journeyPanel } from './panels'
import type { SlideContext, SlideView } from './types'

export function journeySlide(slide: SlideContent, ctx: SlideContext): SlideView {
  const panel = journeyPanel(slide.panel ?? {})
  const f = buildFrame(slide, ctx)

  const stations = panel.stations.map((st) =>
    h(
      'li',
      { class: 'station card', data: { anchor: st.anchor } },
      h('div', { class: 'station__top' }, h('span', { class: 'station__n num' }, st.n), icon(ctx.env, st.icon, 'station__icon')),
      h('p', { class: 'station__stage' }, st.stage),
      h('p', { class: 'station__problem' }, st.problem),
      h('p', { class: 'station__source' }, icon(ctx.env, st.sourceIcon, 'station__sicon'), h('span', {}, st.source)),
    ),
  )
  const nodes = panel.stations.map(() => h('span', { class: 'rail__node' }))
  const fill = h('span', { class: 'rail__fill' })
  const domRail = h('div', { class: 'rail__dom', 'aria-hidden': 'true' }, h('span', { class: 'rail__track' }), fill, nodes)
  const lottie = new LottiePiece(ctx, panel.rail, 'rail__lottie')
  const rail = h('div', { class: 'rail' }, domRail, lottie.el)

  const wrap = h(
    'div',
    { class: 'journey' },
    h('div', { class: 'journey__caption' }, slide.caveats.filter((c) => c.kind === 'pill').map((c) => caveatPill(c.text))),
    h('ol', { class: 'stations' }, stations),
    rail,
  )
  f.frame.appendChild(wrap)

  let frames: number[] = []
  let useLottie = false
  let step = 0
  const ready = Promise.all([lottie.ready, moments(ctx, 'm02-journey-rail.json')]).then(([ok, m]) => {
    frames = m.list.slice(-panel.stations.length).map((x) => x.frame)
    useLottie = ok && frames.length === panel.stations.length
    rail.classList.toggle('has-lottie', useLottie)
    if (useLottie) showRail(step, true)
  })
  void ready

  const reachedAt = (k: number): number => slide.steps[k]?.stage.journeyProgress ?? 0

  function showRail(k: number, immediate: boolean): void {
    const reached = reachedAt(k)
    const last = k === slide.steps.length - 1
    if (useLottie) {
      const target = last ? lottie.lastFrame : reached === 0 ? 0 : (frames[reached - 1] ?? 0)
      void lottie.playTo(target, immediate || ctx.calm)
    }
  }

  return {
    root: f.root,
    setStep(k, immediate) {
      step = k
      const reached = reachedAt(k)
      const whole = k === slide.steps.length - 1
      stations.forEach((el, i) => {
        el.classList.toggle('is-reached', i < reached)
        el.classList.toggle('is-active', !whole && i === reached - 1)
      })
      nodes.forEach((el, i) => {
        el.classList.toggle('is-reached', i < reached)
        el.classList.toggle('is-active', !whole && i === reached - 1)
      })
      fill.style.setProperty('--reach', String(reached <= 1 ? 0 : (reached - 1) / (panel.stations.length - 1)))
      fill.classList.toggle('is-on', reached >= 1)
      f.frame.classList.toggle('is-whole', whole)
      f.root.classList.toggle('no-anim', immediate || ctx.calm)
      showRail(k, immediate)
    },
    onStageChange() {},
    layout() {},
    dispose() {
      lottie.dispose()
    },
  }
}
