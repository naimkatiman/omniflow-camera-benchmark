// Slides 3 to 7: the store stage in the centre, beats and the slide's device or result in the right column.

import type { SlideContent } from '../contracts'
import { h } from '../ui/dom'
import { buildBeats } from '../ui/beats'
import { caveatPill } from '../ui/pills'
import { GaugeLayer, type FloatItem, type Slot } from '../ui/gauges'
import type { PanelView } from '../ui/panel'
import { forecastPanel } from '../ui/forecast'
import { signPanel } from '../ui/sign'
import { fittingPanel } from '../ui/fitting'
import { barsPanel } from '../ui/bars'
import { phonePanel } from '../ui/phone'
import { buildFrame } from './frame'
import * as read from './panels'
import type { SlideContext, SlideView } from './types'

/** Fallback gauge slots (rem, frame coordinates) left of the right column, laid out like the zone map. */
const ZONE_SLOTS: Slot[] = [
  { x: 33, y: 66 },
  { x: 89, y: 49 },
  { x: 33, y: 49 },
  { x: 89, y: 66 },
]

export function stageSlide(slide: SlideContent, ctx: SlideContext): SlideView {
  const raw = slide.panel ?? {}
  const kind = String(raw.kind ?? '')
  const pills = slide.caveats.filter((c) => c.kind === 'pill')
  const f = buildFrame(slide, ctx)

  const beats = buildBeats(ctx.env, slide.beats ?? [])
  let panel: PanelView | null = null
  let stageCaption: HTMLElement | null = null
  switch (kind) {
    case 'forecast':
      panel = forecastPanel(ctx, read.forecastPanel(raw), pills)
      break
    case 'sign': {
      const p = read.signPanel(raw)
      panel = signPanel(ctx, p)
      // "Illustrative zone map" qualifies the gauges on the store, so it sits on the stage, not on the sign.
      stageCaption = h('div', { class: 'stage-cap' }, pills.map((c) => caveatPill(c.text)))
      break
    }
    case 'fitting':
      panel = fittingPanel(ctx, read.fittingPanel(raw), pills)
      break
    case 'compare':
      panel = barsPanel(ctx, read.comparePanel(raw), pills)
      break
    case 'phone':
      panel = phonePanel(ctx, read.phonePanel(raw), pills)
      break
    default:
      console.warn(`slide ${slide.n}: unknown panel kind "${kind}"`)
  }

  const rcol = h('aside', { class: `rcol rcol--${kind}` }, beats.el, panel?.el)
  f.frame.appendChild(rcol)
  if (stageCaption) f.frame.appendChild(stageCaption)

  let gauges: GaugeLayer | null = null
  if (slide.gauges?.length) {
    const items: FloatItem[] = slide.gauges.map((g) => ({ kind: 'gauge', anchor: g.anchor, fromStep: g.fromStep ?? 0, gauge: g }))
    gauges = new GaugeLayer(ctx, f.frame, f.float, items, ZONE_SLOTS, () => {
      const box = f.safe(() => rcol)
      if (stageCaption) box.bottom = Math.min(box.bottom, stageCaption.getBoundingClientRect().top - 8)
      return box
    })
  }

  return {
    root: f.root,
    setStep(step, immediate) {
      beats.setStep(step)
      rcol.classList.toggle('no-anim', immediate || ctx.calm)
      panel?.setStep(step, immediate)
      gauges?.setStep(step, immediate)
    },
    onStageChange() {
      gauges?.onStageChange()
    },
    layout() {
      gauges?.place()
    },
    dispose() {
      panel?.dispose()
      gauges?.dispose()
    },
  }
}
