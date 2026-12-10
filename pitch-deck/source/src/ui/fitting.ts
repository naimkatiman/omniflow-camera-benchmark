// Slide 5 panel: a flat plan of eight fitting-room doors with a state each and a queue of ten, then the
// customer display. Drawn from art/fitting-plan.svg when it has every named part, in DOM otherwise.
// Flat and from above on purpose: nothing here looks inside a room.

import type { Caveat } from '../contracts'
import type { FittingPanel, RoomState } from '../slides/panels'
import type { SlideContext } from '../slides/types'
import { loadSvg } from '../deck/assets'
import { h } from './dom'
import { stateGlyph } from './glyphs'
import { panelCaption, reveal, type PanelView } from './panel'

const ORDER: RoomState[] = ['occupied', 'unknown', 'check', 'free']

function roomGlyph(state: RoomState): Node {
  if (state === 'free') return stateGlyph('clear') ?? h('span')
  if (state === 'unknown') return stateGlyph('uncertain') ?? h('span')
  if (state === 'check') return h('span', { class: 'room__flag' })
  return h('span', { class: 'room__person' })
}

export function fittingPanel(ctx: SlideContext, p: FittingPanel, pills: Caveat[]): PanelView {
  // --- DOM plan
  const rooms = Array.from({ length: p.roomsTotal }, (_, i) => {
    const glyph = h('span', { class: 'room__glyph' })
    const cell = h('div', { class: 'room', data: { room: i + 1 } }, h('span', { class: 'room__door' }), glyph)
    return { cell, glyph, wrap: h('div', { class: 'room-col' }, cell, h('span', { class: 'room__n num' }, String(i + 1))) }
  })
  const queue = Array.from({ length: p.waiting }, () => h('span', { class: 'queue__dot' }))
  const attendant = h('span', { class: 'attendant', 'aria-hidden': 'true' })
  const domPlan = h('div', { class: 'plan__dom' }, h('div', { class: 'plan__rooms' }, rooms.map((r) => r.wrap)), h('div', { class: 'plan__lane' }, attendant, h('div', { class: 'plan__queue' }, queue)))
  const legend = h('ul', { class: 'legend' })
  const planBox = h('div', { class: 'plan' }, domPlan)
  const planCard = h('div', { class: 'card panel fitting' }, planBox, legend)

  // --- the display
  const [first, ...rest] = p.lines
  const split = (line: string): Node[] => {
    const at = line.indexOf(' ')
    return at > 0 ? [h('span', { class: 'num' }, line.slice(0, at)), document.createTextNode(line.slice(at))] : [document.createTextNode(line)]
  }
  const displayDom = h(
    'div',
    { class: 'display__dom' },
    first ? h('p', { class: 'display__big' }, split(first)) : null,
    h('div', { class: 'display__rest' }, rest.map((line) => h('p', { class: 'display__line' }, split(line)))),
    h('p', { class: 'display__status' }, h('span', { class: 'display__pulse', 'aria-hidden': 'true' }), p.status),
  )
  const display = h('div', { class: 'card panel display rv' }, displayDom)
  const el = h('div', { class: 'panel-wrap fitting-wrap' }, panelCaption(p.label, pills), planCard, display)

  // --- art file: drive its named parts when every one is there
  let svgRooms: { parts: Partial<Record<RoomState, Element>> }[] | null = null
  let svgAttendant: Element | null = null
  void loadSvg(ctx.env, p.plan).then((svg) => {
    if (!svg) return
    const found = Array.from({ length: p.roomsTotal }, (_, i) => {
      const n = i + 1
      const room = svg.querySelector(`[data-name="room-${n}"]`)
      const parts: Partial<Record<RoomState, Element>> = {}
      for (const st of ORDER) {
        const part = room?.querySelector(`[data-name="${st}"]`) ?? svg.querySelector(`[data-name="room-${n}-${st}"]`)
        if (part) parts[st] = part
      }
      return { parts }
    })
    const complete = found.every((r) => ORDER.every((st) => r.parts[st]))
    const dots = Array.from({ length: p.waiting }, (_, i) => svg.querySelector(`[data-name="queue-${i + 1}"]`))
    if (!complete || dots.some((d) => !d)) return
    svgRooms = found
    svgAttendant = svg.querySelector('[data-name*="attendant"]')
    planBox.replaceChildren(svg)
    planBox.classList.add('has-art')
    paint(current)
  })

  // The display is drawn in DOM. The m05 piece is 720 x 520; under the plan it would have to shrink until its
  // smaller words fall under the 18 px floor.
  let current = 0
  function paint(step: number): void {
    const states = p.rooms[Math.min(step, p.rooms.length - 1)] ?? []
    rooms.forEach((r, i) => {
      const st = states[i] ?? 'occupied'
      r.cell.dataset.state = st
      r.glyph.replaceChildren(roomGlyph(st))
      r.cell.setAttribute('aria-label', `Room ${i + 1}: ${p.roomWords[st]}`)
    })
    svgRooms?.forEach((r, i) => {
      const st = states[i] ?? 'occupied'
      for (const k of ORDER) {
        const part = r.parts[k] as SVGElement | undefined
        // The art hides inactive states with opacity="0"; the style wins over the attribute.
        part?.style.setProperty('opacity', k === st ? '1' : '0')
      }
    })
    const attend = step >= p.displayFromStep
    attendant.classList.toggle('is-on', attend)
    ;(svgAttendant as SVGElement | null)?.style.setProperty('opacity', attend ? '1' : '0')
    const used = ORDER.filter((st) => states.includes(st))
    legend.replaceChildren(...used.map((st) => h('li', { class: 'legend__item', data: { state: st } }, h('span', { class: 'legend__glyph' }, roomGlyph(st)), p.roomWords[st])))
  }

  return {
    el,
    setStep(step, immediate) {
      current = step
      paint(step)
      const on = step >= p.displayFromStep
      reveal(display, on)
      el.classList.toggle('no-anim', immediate || ctx.calm)
    },
    dispose() {},
  }
}
