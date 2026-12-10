// What every right-column panel returns, and the caption row that carries its label and caveat pill.

import type { Caveat } from '../contracts'
import { h } from './dom'
import { caveatPill } from './pills'

export interface PanelView {
  el: HTMLElement
  setStep(step: number, immediate: boolean): void
  dispose(): void
}

/**
 * The row above a panel: its label and the caveat pills that qualify it. A label that is itself a caveat
 * ("Illustrative forecast") is drawn once, as the pill. The row is on screen from the first step, so the
 * pill never hides behind a step even when the panel body arrives later.
 */
export function panelCaption(label: string | null, pills: Caveat[]): HTMLElement {
  const same = label !== null && pills.some((c) => c.text === label)
  return h(
    'div',
    { class: 'panel-cap' },
    label !== null && !same ? h('span', { class: 'panel-cap__label' }, label) : null,
    pills.map((c) => caveatPill(c.text)),
  )
}

/** Toggle a panel part on or off for a step, with or without its transition. */
export function reveal(el: Element, on: boolean): void {
  el.classList.toggle('is-on', on)
  if (on) el.removeAttribute('aria-hidden')
  else el.setAttribute('aria-hidden', 'true')
}
