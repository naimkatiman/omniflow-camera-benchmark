// ?print=1: all ten slides on their last step, each with its speaker notes underneath, one per page.
// No live stage: the backdrop is the still of the slide's last pose (paper until the stills exist).

import { SLIDES } from '../content/slides'
import { renderSlide } from '../slides/index'
import type { SlideContext, SlideView } from '../slides/types'
import { h } from '../ui/dom'
import type { DeckEnv } from './env'

export function buildPrint(root: HTMLElement, env: DeckEnv): SlideView[] {
  document.documentElement.classList.add('is-print')
  const ctx: SlideContext = {
    env,
    mode: 'static',
    calm: true,
    motion: env.motionFiles,
    stage: { project: () => null, onFrame: () => () => undefined },
  }
  const views: SlideView[] = []
  for (const slide of SLIDES) {
    const view = renderSlide(slide, ctx)
    const last = slide.steps.length - 1
    view.root.classList.add('no-anim')
    const page = h(
      'article',
      { class: 'page' },
      h('div', { class: 'page__slide' }, view.root),
      h(
        'section',
        { class: 'page__notes' },
        h('p', { class: 'page__k' }, `Slide ${slide.n} of 10 · speaker notes`),
        slide.notes.map((n) => h('p', { class: 'page__note' }, n)),
      ),
    )
    root.appendChild(page)
    view.setStep(last, true)
    view.layout()
    views.push(view)
  }
  return views
}
