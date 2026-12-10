// Slide 10 parts: big link cards to the live demos and the status chips.

import type { Demo, InfoList } from '../slides/panels'
import type { DeckEnv } from '../deck/env'
import { assetUrl } from '../deck/env'
import { loadImage } from '../deck/assets'
import { h } from './dom'
import { icon } from './art'

/** A real anchor that opens in a new tab. `beside` goes next to the picture it qualifies. */
export function linkCard(env: DeckEnv, demo: Demo, beside?: HTMLElement): HTMLAnchorElement {
  let media: HTMLElement | null = null
  if (demo.image) {
    const img = h('img', { class: 'link__img', alt: demo.alt ?? '', decoding: 'sync' })
    void loadImage(img, assetUrl(env, demo.image))
    // The pill that qualifies the picture sits on the picture.
    media = h('div', { class: 'link__media' }, img, beside ?? null)
    beside = undefined
  } else if (demo.icon) {
    media = h('div', { class: 'link__iconbox' }, icon(env, demo.icon, 'link__icon'))
  }
  const host = demo.url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  return h(
    'a',
    { class: `card link${demo.image ? ' link--image' : ''}`, href: demo.url, target: '_blank', rel: 'noopener noreferrer' },
    media,
    h(
      'div',
      { class: 'link__row' },
      h(
        'div',
        { class: 'link__words' },
        h('span', { class: 'link__text' }, demo.text),
        h('span', { class: 'link__url' }, host),
        demo.note ? h('span', { class: 'link__note' }, demo.note) : null,
      ),
      beside ?? null,
      h('span', { class: 'link__go' }, icon(env, 'link-out', 'link__goicon')),
    ),
  )
}

/** A labelled card of short head-and-line items: slide 9's benefits, slide 10's next step. */
export function infoCard(info: InfoList, extraClass: string): HTMLElement {
  return h(
    'section',
    { class: `card info ${extraClass}` },
    h('p', { class: 'info__label' }, info.label),
    h(
      'ul',
      { class: 'info__items' },
      info.items.map((item) => h('li', { class: 'info__item' }, h('span', { class: 'info__head' }, item.head), h('span', { class: 'info__line' }, item.line))),
    ),
  )
}
