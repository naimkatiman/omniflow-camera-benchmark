// Slide 10: what we built and tested. The CodeBuddy crop large enough to read, two big link cards to the
// live demos (the uplink trial carries its test status), and the scale and next step card along the foot.

import type { SlideContent } from '../contracts'
import { assetUrl } from '../deck/env'
import { loadImage } from '../deck/assets'
import { h } from '../ui/dom'
import { caveatPill } from '../ui/pills'
import { infoCard, linkCard } from '../ui/links'
import { buildFrame } from './frame'
import { evidencePanel } from './panels'
import type { SlideContext, SlideView } from './types'

export function evidenceSlide(slide: SlideContent, ctx: SlideContext): SlideView {
  const p = evidencePanel(slide.panel ?? {})
  const f = buildFrame(slide, ctx)

  const img = h('img', { class: 'proof__img', alt: p.codebuddy.alt, decoding: 'sync' })
  void loadImage(img, assetUrl(ctx.env, p.codebuddy.image))
  const proof = h(
    'figure',
    { class: 'card proof' },
    h('p', { class: 'proof__label' }, p.codebuddy.label),
    h('div', { class: 'proof__frame' }, img),
    h('figcaption', { class: 'proof__caption' }, p.codebuddy.caption),
  )

  const pills = slide.caveats.filter((c) => c.kind === 'pill')
  const demos = p.demos.map((demo, i) => linkCard(ctx.env, demo, i === 0 ? h('span', { class: 'link__pills' }, pills.map((c) => caveatPill(c.text))) : undefined))
  const side = h('div', { class: 'demos' }, h('p', { class: 'demos__label' }, p.demosLabel), demos)
  f.frame.append(h('div', { class: 'evidence' }, proof, side), infoCard(p.next, 'next-step'))

  return {
    root: f.root,
    setStep() {},
    onStageChange() {},
    layout() {},
    dispose() {},
  }
}
