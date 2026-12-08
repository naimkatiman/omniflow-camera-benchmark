import { describe, expect, it } from 'vitest'
import { FAST_FALL_HOLD_S, createHeld, flushHeld, hold, holdLevel } from './held'

/** Feeds one value per frame at 60 frames a second and returns what was drawn at each frame. */
function play(values: (t: number) => number, seconds: number, band: number): number[] {
  const h = createHeld()
  const drawn: number[] = []
  for (let f = 0; f < seconds * 60; f++) drawn.push(hold(h, values(f / 60), f / 60, band))
  return drawn
}

function changes(drawn: number[]): number {
  let n = 0
  for (let i = 1; i < drawn.length; i++) if (drawn[i] !== drawn[i - 1]) n++
  return n
}

describe('held value', () => {
  it('shows the first value at once', () => {
    expect(hold(createHeld(), 35, 0, 1)).toBe(35)
  })

  it('does not follow a count that wobbles by one twice a second', () => {
    const wobble = [35, 34, 36, 35]
    const drawn = play((t) => wobble[Math.floor(t * 2) % 4], 10, 1)
    expect(changes(drawn)).toBe(0)
    expect(drawn[drawn.length - 1]).toBe(35)
  })

  it('does not follow a width that flips to another value and back within a second', () => {
    const drawn = play((t) => (Math.floor(t * 2) % 2 === 0 ? 0 : 11), 10, 2)
    expect(changes(drawn)).toBe(0)
  })

  it('shows a real jump after one second', () => {
    const drawn = play((t) => (t < 2 ? 10 : 15), 5, 1)
    expect(drawn[Math.round(2.9 * 60)]).toBe(10)
    expect(drawn[Math.round(3.1 * 60)]).toBe(15)
    expect(changes(drawn)).toBe(1)
  })

  it('shows a lasting change of one after two seconds', () => {
    const drawn = play((t) => (t < 1 ? 10 : 11), 5, 1)
    expect(drawn[Math.round(2.9 * 60)]).toBe(10)
    expect(drawn[Math.round(3.1 * 60)]).toBe(11)
  })

  it('follows a steady climb in steps no closer than a second apart', () => {
    const drawn = play((t) => 10 + Math.floor(t * 3), 6, 1)
    let last = 0
    for (let i = 1; i < drawn.length; i++) {
      if (drawn[i] === drawn[i - 1]) continue
      expect((i - last) / 60).toBeGreaterThanOrEqual(0.99)
      last = i
    }
    expect(drawn[drawn.length - 1]).toBeGreaterThan(24)
  })

  it('takes a flushed value at once', () => {
    const h = createHeld()
    hold(h, 10, 0, 1)
    expect(flushHeld(h, 30)).toBe(30)
    expect(hold(h, 30, 0.1, 1)).toBe(30)
  })
})

/** Feeds one level per frame at 60 frames a second and returns what was drawn at each frame. */
function playLevel(levels: (t: number) => number, seconds: number, holdS = FAST_FALL_HOLD_S): number[] {
  const h = createHeld()
  const drawn: number[] = []
  for (let f = 0; f < seconds * 60; f++) drawn.push(holdLevel(h, levels(f / 60), f / 60, holdS))
  return drawn
}

describe('held level', () => {
  it('rises at once', () => {
    const drawn = playLevel((t) => (t < 1 ? 0 : 3), 2)
    expect(drawn[59]).toBe(0)
    expect(drawn[60]).toBe(3)
  })

  it('does not follow a state that drops and comes straight back', () => {
    // Blocked, with a dip to spilling for a fifth of a second every second.
    const drawn = playLevel((t) => (t % 1 < 0.2 ? 2 : 3), 10)
    expect(changes(drawn.slice(30))).toBe(0)
    expect(drawn[drawn.length - 1]).toBe(3)
  })

  it('falls once the lower state has lasted', () => {
    const drawn = playLevel((t) => (t < 1 ? 3 : 1), 4)
    expect(drawn[Math.round((0.9 + FAST_FALL_HOLD_S) * 60)]).toBe(3)
    expect(drawn[Math.round((1.1 + FAST_FALL_HOLD_S) * 60)]).toBe(1)
    expect(changes(drawn)).toBe(1)
  })

  it('never draws a level the source did not have', () => {
    // Blocked, then clear for a moment, then building: the picture may stay on blocked, it must not pass through clear.
    const source = (t: number): number => (t < 1 ? 3 : t < 1.5 ? 0 : 1)
    const drawn = playLevel(source, 5)
    expect(new Set(drawn)).toEqual(new Set([3, 1]))
  })

  it('follows the source frame for frame when there is no hold (paused, or playing at 1x)', () => {
    const source = (t: number): number => (Math.floor(t * 5) % 2 === 0 ? 1 : 2)
    const drawn = playLevel(source, 2, 0)
    for (let f = 0; f < drawn.length; f++) expect(drawn[f]).toBe(source(f / 60))
  })

  it('never shows two changes closer together than the fall time when a state flickers', () => {
    const drawn = playLevel((t) => (Math.floor(t * 5) % 2 === 0 ? 1 : 2), 10)
    expect(changes(drawn)).toBeLessThanOrEqual(1)
  })
})
