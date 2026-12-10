// Beats: short cards (role word, head, one line). The active one is full strength, the others are quiet
// and fold to their role and head so the right column keeps room for the panel.

import type { Beat } from '../contracts'
import type { DeckEnv } from '../deck/env'
import { h } from './dom'
import { icon } from './art'

export interface BeatsView {
  el: HTMLElement
  setStep(step: number): void
}

/** The beat that is active at a step: the last one whose step has been reached. */
export function activeBeat(beats: Beat[], step: number): number {
  let active = 0
  beats.forEach((b, i) => {
    if (b.step <= step) active = i
  })
  return active
}

export function buildBeats(env: DeckEnv, beats: Beat[]): BeatsView {
  const cards = beats.map((beat) =>
    h(
      'li',
      { class: 'beat' },
      beat.icon ? h('span', { class: 'beat__well' }, icon(env, beat.icon, 'beat__icon')) : null,
      h(
        'div',
        { class: 'beat__body' },
        h('span', { class: 'beat__role' }, beat.role),
        h('h3', { class: 'beat__head' }, beat.head),
        h('div', { class: 'beat__fold' }, h('p', { class: 'beat__line' }, beat.line)),
      ),
    ),
  )
  const el = h('ol', { class: 'beats' }, cards)
  return {
    el,
    setStep(step) {
      const active = activeBeat(beats, step)
      cards.forEach((card, i) => {
        card.classList.toggle('is-active', i === active)
        card.classList.toggle('is-past', i < active)
        card.setAttribute('aria-current', i === active ? 'step' : 'false')
      })
    },
  }
}
