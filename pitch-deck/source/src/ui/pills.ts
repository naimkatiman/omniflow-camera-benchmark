// Pills, caveat lines, the closing line and state words.

import type { Caveat, ZoneState } from '../contracts'
import { h } from './dom'
import { STATE_WORD, stateGlyph } from './glyphs'

/** A caveat pill: dashed (not observed), body size or larger, never hidden behind a step. */
export function caveatPill(text: string): HTMLSpanElement {
  return h('span', { class: 'pill pill--caveat', data: { caveat: 'pill' } }, text)
}

/** A plain illustrative label pill that is not itself one of the slide's caveats. */
export function simPill(text: string): HTMLSpanElement {
  return h('span', { class: 'pill pill--sim' }, text)
}

/** A caveat sentence for the foot of the slide. */
export function caveatLine(text: string): HTMLParagraphElement {
  return h('p', { class: 'caveat-line', data: { caveat: 'line' } }, h('span', { class: 'caveat-line__dot', 'aria-hidden': 'true' }), h('span', {}, text))
}

/** The closing line: label in blue, text in ink. */
export function closingLine(label: string, text: string): HTMLParagraphElement {
  return h('p', { class: 'closing' }, h('span', { class: 'closing__label' }, label), h('span', { class: 'closing__text' }, text))
}

export function stateWord(state: Exclude<ZoneState, 'none'>, word?: string): HTMLSpanElement {
  return h('span', { class: `state state--${state}` }, stateGlyph(state), word ?? STATE_WORD[state])
}

/**
 * Splits a slide's caveats into the pills a renderer places itself (matched by text) and the rest.
 * Every caveat must end up on screen exactly once.
 */
export function takeCaveat(caveats: Caveat[], text: string): Caveat | undefined {
  return caveats.find((c) => c.text === text)
}
