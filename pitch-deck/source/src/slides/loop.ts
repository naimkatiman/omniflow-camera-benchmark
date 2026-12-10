// Slide 8: a real loop of five nodes around the store with a pulse travelling round it. The last step
// adds the illustrative dashboard gauges, with the caveat that the simulator does not reproduce them.

import type { SlideContent } from '../contracts'
import { loadSvg } from '../deck/assets'
import { h, s } from '../ui/dom'
import { icon } from '../ui/art'
import { caveatPill } from '../ui/pills'
import { GaugeLayer, type FloatItem, type Slot } from '../ui/gauges'
import { LottiePiece, moments } from '../ui/media'
import { buildFrame } from './frame'
import { loopPanel } from './panels'
import type { SlideContext, SlideView } from './types'

// The loop.svg contract: a 900 box, ring radius 360, centre 450 450, node 1 at 12 o'clock, clockwise.
const VB = 900
const C = 450
const R = 360
const NODE_R = 46

const at = (k: number, n: number, r = R): { x: number; y: number } => {
  const a = (k / n) * Math.PI * 2
  return { x: C + r * Math.sin(a), y: C - r * Math.cos(a) }
}

export function loopSlide(slide: SlideContent, ctx: SlideContext): SlideView {
  const p = loopPanel(slide.panel ?? {})
  const n = p.nodes.length
  const f = buildFrame(slide, ctx)

  // --- DOM drawing of the loop: ring, five arcs with arrowheads, five nodes.
  const gapA = (NODE_R + 18) / R
  const arcs = p.nodes.map((_, k) => {
    const a0 = (k / n) * Math.PI * 2 + gapA
    const a1 = ((k + 1) / n) * Math.PI * 2 - gapA
    const p0 = { x: C + R * Math.sin(a0), y: C - R * Math.cos(a0) }
    const p1 = { x: C + R * Math.sin(a1), y: C - R * Math.cos(a1) }
    const path = s('path', { class: 'loop__arc', d: `M${p0.x} ${p0.y} A${R} ${R} 0 0 1 ${p1.x} ${p1.y}` })
    // Arrowhead along the tangent at the arc's end.
    const tx = Math.cos(a1)
    const ty = Math.sin(a1)
    const nx = -Math.sin(a1)
    const ny = Math.cos(a1)
    const L = 22
    const W = 13
    const head = s('path', { class: 'loop__head', d: `M${p1.x - tx * L + nx * W} ${p1.y - ty * L + ny * W} L${p1.x} ${p1.y} L${p1.x - tx * L - nx * W} ${p1.y - ty * L - ny * W}` })
    return s('g', { class: 'loop__seg' }, path, head)
  })
  const domSvg = s('svg', { class: 'loop__svg', viewBox: `0 0 ${VB} ${VB}`, 'aria-hidden': 'true' }, s('circle', { class: 'loop__ring', cx: C, cy: C, r: R }), arcs)
  const art = h('div', { class: 'loop__art' }, domSvg)
  const pulse = new LottiePiece(ctx, p.pulse, 'loop__pulse')

  const nodes = p.nodes.map((node, k) => {
    const pt = at(k, n)
    const side = pt.x > C + 1 ? 'right' : pt.x < C - 1 ? 'left' : 'right'
    const dot = h('span', { class: 'loop__node', style: { left: `${(pt.x / VB) * 100}%`, top: `${(pt.y / VB) * 100}%` } }, icon(ctx.env, node.icon, 'loop__icon'))
    const label = h(
      'div',
      { class: `loop__label loop__label--${side}`, style: { left: `${(pt.x / VB) * 100}%`, top: `${(pt.y / VB) * 100}%` } },
      h('p', { class: 'loop__name' }, node.name),
      h('p', { class: 'loop__line' }, node.line),
    )
    return { dot, label }
  })

  const dashCap = h('div', { class: 'loop__dash' }, slide.caveats.filter((c) => c.kind === 'pill').map((c) => caveatPill(c.text)))
  const task = h('p', { class: 'loop__task rv' }, h('span', { class: 'pill pill--system' }, p.exampleTask))
  const box = h('div', { class: 'loop' }, art, pulse.el, nodes.map((x) => x.dot), nodes.map((x) => x.label))
  f.frame.append(box, h('div', { class: 'loop-corner' }, task, dashCap))

  // The VectorCraft loop replaces the DOM ring when it has every named part.
  let artParts: { node: Element; arcs: Element[] }[] | null = null
  void loadSvg(ctx.env, p.loop).then((svg) => {
    if (!svg) return
    const parts = p.nodes.map((_, k) => ({
      node: svg.querySelector(`[data-name="node-${k + 1}"]`),
      arcs: Array.from(svg.querySelectorAll(`[data-name="arc-${k + 1}"], [data-name^="arc-${k + 1}-"], [data-name^="arc-${k + 1}_"]`)),
    }))
    if (parts.some((x) => !x.node || x.arcs.length === 0)) return
    artParts = parts as { node: Element; arcs: Element[] }[]
    art.replaceChildren(svg)
    art.classList.add('has-art')
    paint(current)
  })

  // Dashboard gauges.
  const items: FloatItem[] = (slide.gauges ?? []).map((g) => ({ kind: 'gauge', anchor: g.anchor, fromStep: g.fromStep ?? 0, gauge: g }))
  const slots: Slot[] = [
    { x: 84, y: 55 },
    { x: 108, y: 55 },
    { x: 84, y: 65 },
    { x: 108, y: 65 },
  ]
  const gauges = new GaugeLayer(ctx, f.frame, f.float, items, slots, () => f.safe(() => null))
  f.frame.classList.add('compact-gauges')

  let current = 0
  function paint(step: number): void {
    const dashboard = step >= p.dashboardFromStep
    const active = Math.min(step, n - 1)
    nodes.forEach((x, k) => {
      const reached = dashboard || k <= active
      x.dot.classList.toggle('is-reached', reached)
      x.dot.classList.toggle('is-active', !dashboard && k === active)
      x.label.classList.toggle('is-active', !dashboard && k === active)
      x.label.classList.toggle('is-quiet', !dashboard && k > active)
    })
    arcs.forEach((g, k) => g.classList.toggle('is-on', dashboard || k < active))
    artParts?.forEach((part, k) => {
      const on = dashboard || k < active
      for (const a of part.arcs) (a as SVGElement).style.opacity = on ? '1' : '0.28'
      ;(part.node as SVGElement).style.opacity = dashboard || k <= active ? '1' : '0.45'
    })
  }

  // The pulse eases round the ring, so each node has its own frame (public/motion/manifest.json): node 1 is
  // where the lap starts, "lap" is where it comes back. The pulse is only drawn while it travels; at rest the
  // active node and its label carry the step, so a still never shows the pulse parked over an icon.
  let pulseReady = false
  let nodeFrames: number[] = []
  let lapFrame = 0
  void Promise.all([pulse.ready, moments(ctx, p.pulse.split('/').pop() ?? p.pulse)]).then(([ok, m]) => {
    const byName = new Map(m.list.map((x) => [x.name, x.frame]))
    nodeFrames = p.nodes.map((_, k) => (k === 0 ? 0 : (byName.get(`node-${k + 1}`) ?? -1)))
    lapFrame = byName.get('lap') ?? -1
    pulseReady = ok && lapFrame >= 0 && nodeFrames.every((x) => x >= 0)
    box.classList.toggle('has-pulse', pulseReady)
    if (pulseReady) pulse.show(pulseFrame(current))
  })
  const pulseFrame = (step: number): number => (step >= p.dashboardFromStep ? lapFrame : (nodeFrames[Math.min(step, n - 1)] ?? 0))

  return {
    root: f.root,
    setStep(step, immediate) {
      current = step
      paint(step)
      box.classList.toggle('no-anim', immediate || ctx.calm)
      const dashboard = step >= p.dashboardFromStep
      task.classList.toggle('is-on', dashboard)
      gauges.setStep(step, immediate)
      if (pulseReady) {
        const target = pulseFrame(step)
        if (immediate || ctx.calm) {
          pulse.el.classList.remove('is-moving')
          pulse.show(target)
        } else {
          pulse.el.classList.add('is-moving')
          void pulse.playTo(target, false).then(() => {
            if (current === step) pulse.el.classList.remove('is-moving')
          })
        }
      }
    },
    onStageChange() {
      gauges.onStageChange()
    },
    layout() {
      gauges.place()
    },
    dispose() {
      gauges.dispose()
      pulse.dispose()
    },
  }
}
