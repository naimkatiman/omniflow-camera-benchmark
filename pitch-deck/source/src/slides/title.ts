// Slide 1: the store full-bleed, one white card bottom left, the honesty pill beside it, four zone gauges
// and three floor labels on the store. The Blender title clip plays first, then cross-fades to the live stage.

import type { SlideContent } from '../contracts'
import { BRAND } from '../content/slides'
import { assetUrl } from '../deck/env'
import { mayExist } from '../deck/assets'
import { track } from '../deck/settle'
import { h } from '../ui/dom'
import { brandMark } from '../ui/art'
import { caveatPill } from '../ui/pills'
import { GaugeLayer, type FloatItem, type Slot } from '../ui/gauges'
import { LottiePiece } from '../ui/media'
import { buildFrame } from './frame'
import { titlePanel } from './panels'
import type { SlideContext, SlideView } from './types'

let heroPlayed = false

export function titleSlide(slide: SlideContent, ctx: SlideContext): SlideView {
  const panel = titlePanel(slide.panel ?? {})
  const f = buildFrame(slide, ctx, { brand: false, headline: false, closing: false, footCaveats: [] })

  const name = h('h1', { class: 'title-card__name' }, BRAND)
  const mark = brandMark(ctx.env, 'title-card__mark')
  const wordmark = new LottiePiece(ctx, panel.wordmark, 'title-card__wordmark')
  const brandRow = h('div', { class: 'title-card__brand' }, mark, name, wordmark.el)
  const card = h(
    'div',
    { class: 'card title-card' },
    brandRow,
    slide.sub ? h('p', { class: 'title-card__tag' }, slide.sub) : null,
    h('p', { class: 'title-card__promise' }, panel.promise),
    h(
      'div',
      { class: 'title-card__meta' },
      h('span', {}, panel.context),
      h('span', { class: 'title-card__event' }, panel.event),
      h('span', { class: 'title-card__team' }, panel.team),
      h('span', { class: 'title-card__members' }, panel.members),
    ),
  )
  const pills = h('div', { class: 'title-pills' }, slide.caveats.map((c) => caveatPill(c.text)))
  f.frame.append(card, pills)

  void wordmark.ready.then((ok) => {
    brandRow.classList.toggle('has-wordmark', ok)
    if (!ok) return
    if (ctx.calm) wordmark.show(wordmark.lastFrame)
    else void wordmark.playTo(wordmark.lastFrame, false)
  })

  // Gauges where the zones are, floor labels on the floor.
  const items: FloatItem[] = [
    ...(slide.gauges ?? []).map((g) => ({ kind: 'gauge' as const, anchor: g.anchor, fromStep: g.fromStep ?? 0, gauge: g })),
    ...panel.floorLabels.map((text, i) => ({ kind: 'label' as const, anchor: (['entrance', 'walkway', 'exit'] as const)[i] ?? 'walkway', fromStep: 0, text })),
  ]
  // Fallback slots follow the overview still (the product's S01 framing): A, B, C, D, then the labels.
  const slots: Slot[] = [
    { x: 66, y: 31 },
    { x: 134, y: 26 },
    { x: 92, y: 13 },
    { x: 150, y: 50 },
    { x: 36, y: 58 },
    { x: 100, y: 66 },
    { x: 140, y: 84 },
  ]
  const gauges = new GaugeLayer(ctx, f.frame, f.float, items, slots, () => f.safe(() => null))

  // The Blender title clip: first visit, live, with motion allowed.
  let hero: HTMLVideoElement | null = null
  const playHero = ctx.mode === 'live' && !ctx.calm && ctx.motion && !heroPlayed
  if (playHero) {
    heroPlayed = true
    gauges.setSuppressed(true, true)
    const video = h('video', { class: 'hero', muted: true, playsinline: true, preload: 'auto', 'aria-hidden': 'true', poster: assetUrl(ctx.env, panel.heroVideo.poster) })
    video.muted = true
    video.playsInline = true
    hero = video
    f.root.prepend(video)
    const reveal = (): void => {
      gauges.setSuppressed(false, false)
      video.classList.add('is-leaving')
      window.setTimeout(() => video.remove(), 460)
    }
    void track(
      (async () => {
        const ok = await mayExist(ctx.env, panel.heroVideo.webm)
        if (!ok) return reveal()
        video.append(h('source', { src: assetUrl(ctx.env, panel.heroVideo.webm), type: 'video/webm' }), h('source', { src: assetUrl(ctx.env, panel.heroVideo.mp4), type: 'video/mp4' }))
        await new Promise<void>((resolve) => {
          let finished = false
          const finish = (): void => {
            if (finished) return
            finished = true
            resolve()
          }
          video.addEventListener('ended', finish, { once: true })
          video.querySelector('source:last-of-type')?.addEventListener('error', finish, { once: true })
          video.addEventListener('error', finish, { once: true })
          window.setTimeout(finish, 9000)
          video.play().catch(finish)
        })
        reveal()
        await new Promise((r) => window.setTimeout(r, 460))
      })(),
    )
  }

  return {
    root: f.root,
    setStep(step, immediate) {
      gauges.setStep(step, immediate)
    },
    onStageChange() {
      gauges.onStageChange()
    },
    layout() {
      gauges.place()
    },
    dispose() {
      gauges.dispose()
      wordmark.dispose()
      if (hero) {
        hero.pause()
        hero.replaceChildren()
      }
    },
  }
}
