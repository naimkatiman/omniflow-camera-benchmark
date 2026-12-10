// The parts every slide shares: the 16:9 frame, brand row, slide number, headline, foot and the
// floating layer for gauges.

import type { Caveat, SlideContent } from '../contracts'
import { BRAND, EVENT_LINE } from '../content/slides'
import { assetUrl } from '../deck/env'
import { loadImage } from '../deck/assets'
import { h } from '../ui/dom'
import { brandMark } from '../ui/art'
import { caveatLine, closingLine } from '../ui/pills'
import type { SafeRect } from '../ui/gauges'
import type { SlideContext } from './types'

export interface Frame {
  root: HTMLElement
  frame: HTMLElement
  float: HTMLElement
  head: HTMLElement | null
  foot: HTMLElement | null
  /** Viewport rectangle the floating gauges may use: under the headline, above the foot, left of `rightEdge`. */
  safe(rightEdge?: () => HTMLElement | null): SafeRect
}

export interface FrameOptions {
  /** Draw the brand row (the title slide carries the brand in its card instead). */
  brand?: boolean
  /** Draw the headline block. */
  headline?: boolean
  /** Line caveats to put in the foot (pills are placed by the renderer). */
  footCaveats?: Caveat[]
  closing?: boolean
}

export function buildFrame(slide: SlideContent, ctx: SlideContext, options: FrameOptions = {}): Frame {
  const { brand = true, headline = true, closing = true } = options
  const footCaveats = options.footCaveats ?? slide.caveats.filter((c) => c.kind === 'line')

  const frame = h('div', { class: `frame layout-${slide.layout}`, data: { slide: slide.n, id: slide.id } })
  const float = h('div', { class: 'float' })
  const root = h('section', { class: 'slide', aria: { label: `Slide ${slide.n} of 10: ${slide.headline}` }, data: { n: slide.n } })

  if (ctx.mode === 'static') root.appendChild(staticBackdrop(slide, ctx))
  root.append(float, frame)

  frame.appendChild(h('div', { class: 'scrim', 'aria-hidden': 'true' }))

  const top = h('header', { class: 'top' })
  if (brand) {
    top.appendChild(
      h(
        'div',
        { class: 'brand' },
        brandMark(ctx.env, 'brand__mark'),
        h('span', { class: 'brand__name' }, BRAND),
        slide.chip ? h('span', { class: 'pill pill--chip brand__chip' }, slide.chip) : null,
      ),
    )
  }
  top.appendChild(h('div', { class: 'meta' }, h('span', { class: 'meta__n' }, `${slide.n} / 10`), slide.n !== 1 ? h('span', { class: 'meta__event' }, EVENT_LINE) : null))
  frame.appendChild(top)

  let head: HTMLElement | null = null
  if (headline) {
    head = h('div', { class: 'head' }, h('h2', { class: 'head__title' }, slide.headline), slide.sub ? h('p', { class: 'head__sub' }, slide.sub) : null)
    frame.appendChild(head)
  }

  let foot: HTMLElement | null = null
  if ((closing && slide.closing) || footCaveats.length) {
    foot = h(
      'footer',
      { class: 'foot' },
      closing && slide.closing ? closingLine(slide.closing.label, slide.closing.text) : null,
      footCaveats.map((c) => caveatLine(c.text)),
    )
    frame.appendChild(foot)
  }

  const safe = (rightEdge?: () => HTMLElement | null): SafeRect => {
    const f = frame.getBoundingClientRect()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10
    const m = 2.4 * rem
    const headBottom = head ? head.getBoundingClientRect().bottom : f.top + 10 * rem
    const footTop = foot ? foot.getBoundingClientRect().top : f.bottom
    const edge = rightEdge?.()
    const right = edge ? edge.getBoundingClientRect().left : f.right
    return { left: f.left + m, top: headBottom + m, right: right - m, bottom: footTop - m }
  }

  return { root, frame, float, head, foot, safe }
}

/** Print pages and grid thumbnails have no live stage: they show the still of the slide's last pose. */
function staticBackdrop(slide: SlideContent, ctx: SlideContext): HTMLElement {
  const last = slide.steps[slide.steps.length - 1]
  const pose = last?.stage.pose ?? 'overview'
  const veil = last?.stage.veil ?? 0
  const img = h('img', { class: 'backdrop__still', alt: '', decoding: 'sync' })
  const box = h('div', { class: 'backdrop', 'aria-hidden': 'true' }, img, h('div', { class: 'backdrop__veil', style: { opacity: String(veil) } }))
  img.hidden = true
  void loadImage(img, assetUrl(ctx.env, `models/stills/${pose}.jpg`)).then((ok) => {
    img.hidden = !ok
    box.classList.toggle('has-still', ok)
  })
  return box
}
