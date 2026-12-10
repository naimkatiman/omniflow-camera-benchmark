// Slide 4 panel: the customer digital sign (a mock), switched on at its step.

import type { SignPanel } from '../slides/panels'
import type { SlideContext } from '../slides/types'
import { h } from './dom'
import { stateGlyph } from './glyphs'
import { VideoPiece } from './media'
import { panelCaption, reveal, type PanelView } from './panel'

export function signPanel(ctx: SlideContext, p: SignPanel): PanelView {
  const screen = h(
    'div',
    { class: 'sign__screen' },
    h('div', { class: 'sign__lines' }, p.lines.map((line) => h('p', { class: 'sign__line' }, line))),
    h('p', { class: 'sign__detail' }, p.detail),
    h('p', { class: 'sign__foot' }, stateGlyph('clear'), h('span', {}, p.footnote)),
  )
  const body = h('div', { class: 'card panel sign' }, screen)
  const el = h('div', { class: 'panel-wrap sign-wrap rv' }, panelCaption(p.label, []), body)

  let video: VideoPiece | null = null
  if (p.motion) {
    const piece = new VideoPiece(ctx, p.motion, [...p.lines, p.detail, p.footnote].join(' '), 'sign__video')
    video = piece
    void piece.ready.then((ok) => {
      if (!ok) return
      body.prepend(piece.el)
      body.classList.add('has-video')
      if (on) void piece.play()
    })
  }

  let on = false
  return {
    el,
    setStep(step, immediate) {
      const next = step >= p.fromStep
      reveal(el, next)
      el.classList.toggle('no-anim', immediate || ctx.calm)
      if (next && !on && video) {
        if (immediate) video.end()
        else void video.play()
      }
      on = next
    },
    dispose() {
      video?.dispose()
    },
  }
}
