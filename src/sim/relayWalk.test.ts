/**
 * The people a re-lay sends round to the way in of the folded queue.
 *
 * Seen in round 4 (motion sheet "dispatch", frame 5, 17:27): everyone behind the seventh place left the line at
 * the same moment, walked in a bunch and stood jammed at the corner of the ropes. They should go round as the
 * line they were: one after another, in the order they stood in.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { DT_S } from './params'
import { RULE_INFO } from './rules'
import { createStoreSim } from './sim'

interface Round {
  /** Ids sent round, in the order they stood in the line. */
  sent: number[]
  /** Ids in the order they took a place again. */
  back: number[]
  /** Closest two of them came to each other while walking round, metres. */
  closestM: number
  /** Most others anyone walking round had within a pace of them at one moment. */
  mostBeside: number
  /** Longest anyone stood still after setting off and before taking a place, seconds. */
  longestStallS: number
  /** Seconds from the re-lay until the last of them was in line again. */
  doneAfterS: number
}

/** Within this of each other, two walkers are a pace apart or less, metres. */
const BUNCH_M = 0.8

function relay(seed: number): Round {
  const sim = createStoreSim({ seed, policy: 'manual', standInPhones: true })
  for (let t = 1; t <= 1500; t++) {
    sim.runTo(t)
    const alert = sim.snapshot().incidents.find((i) => i.status === 'new' && i.rule === RULE_INFO.pay.name)
    if (alert === undefined) continue
    sim.decide(alert.id, 'dispatch', 'reorganise_queue')
    break
  }
  const w = sim.world
  while (w.checkout.layout !== 'serpentine' && w.timeS < 1800) sim.runTo(w.timeS + DT_S)
  const relaidAtS = w.timeS
  const sent = w.shoppers.filter((s) => s.rejoining).map((s) => s.id)
  // In the order they stood in: the line ran south from the checkout, so by distance from its head.
  const head = w.checkout.queue.length > 0 ? w.shoppers.find((s) => s.id === w.checkout.queue[0]) : undefined
  if (head !== undefined) {
    const at = new Map(w.shoppers.map((s) => [s.id, Math.hypot(s.x - head.x, s.z - head.z)]))
    sent.sort((a, b) => (at.get(a) ?? 0) - (at.get(b) ?? 0))
  }
  const back: number[] = []
  const setOff = new Set<number>()
  const stallS = new Map<number, number>()
  let closestM = Infinity
  let mostBeside = 0
  let longestStallS = 0
  let doneAfterS = 0
  for (let step = 0; step < 90 / DT_S && back.length < sent.length; step++) {
    sim.runTo(w.timeS + DT_S)
    const round = w.shoppers.filter((s) => s.rejoining)
    for (const id of sent) {
      if (back.includes(id)) continue
      if (!round.some((s) => s.id === id)) { back.push(id); doneAfterS = w.timeS - relaidAtS }
    }
    for (const s of round) {
      const moving = Math.hypot(s.vx, s.vz) > 0.1
      if (moving) setOff.add(s.id)
      if (!setOff.has(s.id)) continue
      const still = moving ? 0 : (stallS.get(s.id) ?? 0) + DT_S
      stallS.set(s.id, still)
      longestStallS = Math.max(longestStallS, still)
      let beside = 0
      for (const o of round) {
        if (o.id === s.id || !setOff.has(o.id)) continue
        const d = Math.hypot(s.x - o.x, s.z - o.z)
        closestM = Math.min(closestM, d)
        if (d < BUNCH_M) beside++
      }
      mostBeside = Math.max(mostBeside, beside)
    }
  }
  return { sent, back, closestM, mostBeside, longestStallS, doneAfterS }
}

describe('seed 7, manual: the line is re-laid with seven people standing outside the new ropes', () => {
  let r: Round = { sent: [], back: [], closestM: 0, mostBeside: 9, longestStallS: 0, doneAfterS: 0 }
  beforeAll(() => {
    r = relay(7)
  }, 120_000)

  it('sends several people round', () => {
    expect(r.sent.length).toBeGreaterThanOrEqual(4)
  })

  it('they walk round in file, never three in a bunch', () => {
    // Someone in a file has the person ahead and the person behind within a pace, nobody else. Round 4 at +5 s:
    // one walker with three others inside 0.6 m.
    expect(r.mostBeside).toBeLessThanOrEqual(2)
    expect(r.closestM).toBeGreaterThanOrEqual(0.5)
  })

  it('nobody who has set off stands jammed on the way', () => {
    expect(r.longestStallS).toBeLessThanOrEqual(1.5)
  })

  it('they take their places again in the order they stood in, all within half a minute', () => {
    expect(r.back).toEqual(r.sent)
    expect(r.doneAfterS).toBeLessThanOrEqual(30)
  })
})
