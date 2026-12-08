import { describe, expect, it } from 'vitest'
import { cloneStore } from './cloneStore'
import { stepWorld } from './control'
import { rolloutControl } from './controlState'
import { stepStore } from './engine'
import { DT_S } from './params'
import { createWorld } from './setup'
import type { World } from './world'

/** Everything a roll-out reads or changes: the store without the console, the heat layer and the run history. */
function storeOf(w: World): string {
  return JSON.stringify({
    tick: w.tick, timeS: w.timeS, rng: Array.from(w.rng), nextShopperId: w.nextShopperId, nextArrivalS: w.nextArrivalS,
    shoppers: w.shoppers, staff: w.staff, spotUser: Array.from(w.spotUser), fitting: w.fitting, checkout: w.checkout,
    walkway: w.walkway, sign: w.sign, zones: w.zones, tally: w.tally,
  })
}

/** A store in the middle of its busy period, with people in every phase of the journey. */
function busyWorld(): World {
  const w = createWorld({ seed: 7, policy: 'baseline' })
  for (let i = 0; i < Math.round(700 / DT_S); i++) stepWorld(w)
  return w
}

function structured(w: World): World {
  const copy = structuredClone(w)
  copy.control = rolloutControl(w.control)
  return copy
}

describe('cloneStore', () => {
  const live = busyWorld()

  it('copies the whole store', () => {
    expect(live.shoppers.length).toBeGreaterThan(20)
    expect(storeOf(cloneStore(live))).toBe(storeOf(live))
  })

  it('leaves the console behind: a what-if store has nobody watching it', () => {
    const copy = cloneStore(live)
    expect(copy.control.mode).toBe('rollout')
    expect(copy.control.policy).toBe('baseline')
    expect(copy.control.incidents).toEqual([])
    expect(copy.control.events).toEqual([])
    expect(copy.series.t).toEqual([])
    expect(copy.heat.length).toBe(0)
  })

  it('runs on exactly like a structured clone', () => {
    const a = cloneStore(live)
    const b = structured(live)
    for (let i = 0; i < Math.round(300 / DT_S); i++) {
      stepStore(a)
      stepStore(b)
    }
    expect(a.timeS).toBe(live.timeS + 300)
    expect(storeOf(a)).toBe(storeOf(b))
  })

  it('shares nothing with the original', () => {
    const before = storeOf(live)
    const copy = cloneStore(live)
    for (let i = 0; i < Math.round(120 / DT_S); i++) stepStore(copy)
    expect(storeOf(copy)).not.toBe(before)
    expect(storeOf(live)).toBe(before)
  })

  it('two copies of the same moment have the same future', () => {
    const a = cloneStore(live)
    const b = cloneStore(live)
    for (let i = 0; i < Math.round(120 / DT_S); i++) {
      stepStore(a)
      stepStore(b)
    }
    expect(storeOf(a)).toBe(storeOf(b))
  })
})
