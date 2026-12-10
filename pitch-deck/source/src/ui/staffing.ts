// Slide 9 chart: two rows of eight hour-columns whose height is the staffing level, with totals.
// The blocks where the fixed schedule staffs more than the demand-based one are the avoided staff-hours.

import type { StaffRow } from '../slides/panels'
import { h } from './dom'

export interface StaffingView {
  el: HTMLElement
  /** Rows shown so far, and whether the differing blocks are lifted out. */
  set(step: number, lifted: boolean): void
  /** How many blocks differ (the avoided staff-hours). */
  readonly diff: number
}

export function staffingChart(rows: StaffRow[], legend: string): StaffingView {
  const max = Math.max(1, ...rows.flatMap((r) => r.hours))
  const base = rows[0]
  const other = rows[1]
  let diff = 0
  const rowEls = rows.map((row, ri) => {
    const cols = row.hours.map((level, hi) => {
      const blocks = Array.from({ length: max }, (_, b) => {
        const filled = b < level
        // Blocks the fixed schedule has and the demand-based one does not.
        const avoided = ri === 0 && other !== undefined && filled && b >= (other.hours[hi] ?? level)
        if (avoided) diff++
        const ghost = ri === 1 && base !== undefined && !filled && b < (base.hours[hi] ?? 0)
        return h('span', { class: `block${filled ? ' is-filled' : ''}${avoided ? ' is-avoided' : ''}${ghost ? ' is-ghost' : ''}` })
      }).reverse()
      return h('div', { class: 'col' }, h('span', { class: 'col__level num' }, String(level)), h('div', { class: 'col__stack' }, blocks))
    })
    return h(
      'div',
      { class: `srow srow--${ri} rv`, data: { row: ri } },
      h('p', { class: 'srow__name' }, row.name),
      h('div', { class: 'srow__cols' }, cols),
      h('p', { class: 'srow__total num' }, String(row.total)),
    )
  })
  const hoursCount = Math.max(...rows.map((r) => r.hours.length))
  const ticks = h('div', { class: 'srow srow--ticks', 'aria-hidden': 'true' }, h('span', {}), h('div', { class: 'srow__cols' }, Array.from({ length: hoursCount }, (_, i) => h('span', { class: 'tick num' }, String(i + 1)))), h('span', {}))
  const el = h('div', { class: 'staffing' }, rowEls, ticks, h('p', { class: 'staffing__legend' }, legend))
  return {
    el,
    diff,
    set(step, lifted) {
      rows.forEach((row, ri) => {
        const on = step >= row.fromStep
        rowEls[ri]?.classList.toggle('is-on', on)
      })
      el.classList.toggle('is-lifted', lifted)
    },
  }
}
