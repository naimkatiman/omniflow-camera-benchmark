// The presenter's furniture around the slides: the notes drawer (N), the slide grid (G) and the key help (?).
// None of it is on screen unless asked for; closed, it is display: none so it never reaches a capture.

import { SLIDES } from '../content/slides'
import { h } from '../ui/dom'
import type { Deck } from './deck'
import type { InputHooks } from './input'

const pad = (n: number): string => String(n).padStart(2, '0')

function clockText(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function elapsedText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`
}

export function buildChrome(deck: Deck, root: HTMLElement): InputHooks {
  // --- notes drawer
  const where = h('p', { class: 'drawer__where' })
  const now = h('p', { class: 'drawer__now' })
  const next = h('p', { class: 'drawer__next' })
  const notes = h('div', { class: 'drawer__notes' })
  const clock = h('span', { class: 'drawer__clock num' })
  const elapsed = h('span', { class: 'drawer__elapsed num' })
  const drawer = h(
    'aside',
    { class: 'drawer', aria: { label: 'Presenter notes' }, hidden: true },
    h(
      'div',
      { class: 'drawer__side' },
      where,
      h('div', { class: 'drawer__step' }, h('span', { class: 'drawer__k' }, 'Now'), now),
      h('div', { class: 'drawer__step drawer__step--next' }, h('span', { class: 'drawer__k' }, 'Next'), next),
      h('p', { class: 'drawer__time' }, clock, h('span', { class: 'drawer__k' }, 'Talking'), elapsed),
    ),
    notes,
  )
  const started = performance.now()
  let timer = 0

  const fillDrawer = (): void => {
    const { slide, step, steps } = deck.state()
    const content = SLIDES[slide - 1]!
    where.textContent = `Slide ${slide} of 10, step ${step + 1} of ${steps}`
    now.textContent = content.steps[step]?.label ?? ''
    const after = step < steps - 1 ? content.steps[step + 1]?.label : SLIDES[slide]?.steps[0] ? `Slide ${slide + 1}: ${SLIDES[slide]!.steps[0]!.label}` : 'End of the deck'
    next.textContent = after ?? ''
    notes.replaceChildren(...content.notes.map((n) => h('p', { class: 'drawer__note' }, n)))
  }
  const tickClock = (): void => {
    clock.textContent = clockText(new Date())
    elapsed.textContent = elapsedText(performance.now() - started)
  }
  deck.onChange(() => {
    if (!drawer.hidden) fillDrawer()
    if (!grid.hidden) markGrid()
  })

  const toggleNotes = (): void => {
    drawer.hidden = !drawer.hidden
    root.classList.toggle('has-drawer', !drawer.hidden)
    if (!drawer.hidden) {
      fillDrawer()
      tickClock()
      timer = window.setInterval(tickClock, 1000)
    } else window.clearInterval(timer)
  }

  // --- slide grid
  const tiles = SLIDES.map((slide) =>
    h(
      'button',
      { class: 'tile card', type: 'button', data: { n: slide.n } },
      h('span', { class: 'tile__top' }, h('span', { class: 'tile__n num' }, String(slide.n)), slide.chip ? h('span', { class: 'tile__chip' }, slide.chip) : null),
      h('span', { class: 'tile__title' }, slide.headline),
      h('span', { class: 'tile__steps' }, slide.steps.length === 1 ? 'One step' : `${slide.steps.length} steps`),
    ),
  )
  tiles.forEach((tile, i) =>
    tile.addEventListener('click', (event) => {
      event.stopPropagation()
      closeGrid()
      void deck.goto(i + 1, 0)
    }),
  )
  const grid = h(
    'div',
    { class: 'grid', role: 'dialog', aria: { label: 'All slides' }, hidden: true },
    h('div', { class: 'grid__inner' }, h('p', { class: 'grid__title' }, 'All slides'), h('div', { class: 'grid__tiles' }, tiles)),
  )
  const markGrid = (): void => {
    const { slide } = deck.state()
    tiles.forEach((t, i) => t.classList.toggle('is-current', i === slide - 1))
  }
  const closeGrid = (): void => {
    grid.hidden = true
  }
  const toggleGrid = (): void => {
    grid.hidden = !grid.hidden
    if (!grid.hidden) {
      markGrid()
      tiles[deck.state().slide - 1]?.focus()
    }
  }
  grid.addEventListener('click', (event) => {
    if (event.target === grid) closeGrid()
  })

  // --- key help
  const keys: [string, string][] = [
    ['Right, Space, Page down, Enter', 'Next step'],
    ['Left, Page up, Backspace', 'Previous step'],
    ['Home, End', 'First or last slide'],
    ['1 to 9, 0', 'Jump to a slide (0 is slide 10)'],
    ['N', 'Presenter notes'],
    ['G', 'All slides'],
    ['F', 'Full screen'],
    ['?', 'This help'],
  ]
  const help = h(
    'div',
    { class: 'help', role: 'dialog', aria: { label: 'Keys' }, hidden: true },
    h(
      'div',
      { class: 'help__card card' },
      h('p', { class: 'help__title' }, 'Keys'),
      h('dl', { class: 'help__list' }, keys.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
      h('p', { class: 'help__foot' }, 'Click or tap the right or left third of the screen, or swipe, to move.'),
    ),
  )
  help.addEventListener('click', () => {
    help.hidden = true
  })
  const toggleHelp = (): void => {
    help.hidden = !help.hidden
  }

  root.append(drawer, grid, help)

  return {
    toggleNotes,
    toggleGrid,
    toggleHelp,
    closeOverlay() {
      if (!help.hidden) return (help.hidden = true)
      if (!grid.hidden) return (grid.hidden = true)
      if (!drawer.hidden) return (toggleNotes(), true)
      return false
    },
    gridOpen: () => !grid.hidden,
  }
}
