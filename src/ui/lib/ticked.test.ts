import { describe, expect, it } from 'vitest'
import { TICK_MS, starved } from './ticked'

describe('a ticking figure on a slow screen', () => {
  it('is not starved while nothing is waiting for a frame', () => {
    expect(starved(null, 5000)).toBe(false)
  })

  it('is not starved while the wait is shorter than one tick', () => {
    expect(starved(1000, 1000 + TICK_MS - 1)).toBe(false)
  })

  it('is starved once a whole tick has passed with no frame drawn', () => {
    expect(starved(1000, 1000 + TICK_MS)).toBe(true)
    expect(starved(1000, 9000)).toBe(true)
  })
})
