import { beforeAll, describe, expect, it } from 'vitest'
import { createShopper } from './journey'
import type { Pt } from './layout'
import { rebuildCrowd } from './crowd'
import { walk } from './movement'
import { navFor } from './nav'
import { DT_S, MOVE } from './params'
import { RAIL_HALF_M, RAIL_OFFSET_M, nearestPostM } from './rails'
import { createStoreSim } from './sim'
import { quietWorld } from './testKit'
import { PH, type Shopper, type World } from './world'

const EPS = 1e-6
/** Phases in which a shopper is on the open floor: not in a queue, not in a fitting room. */
const ON_FLOOR: ReadonlySet<number> = new Set([PH.entering, PH.browsing, PH.toFitting, PH.toCheckout, PH.paying, PH.exiting])

/** Puts one more person into a quiet store, standing or with somewhere to walk to. */
function person(w: World, x: number, z: number, phase: number, path: Pt[] = []): Shopper {
  const s = createShopper(w)
  s.x = x
  s.z = z
  s.phase = phase
  s.path = path
  s.freeSpeed = 1.3
  w.shoppers.push(s)
  return s
}

/** One fixed step for everyone who is walking, in list order, as the engine does it. */
function stepWalkers(w: World): void {
  rebuildCrowd(w)
  w.shoppers.forEach((s, i) => {
    if (s.path.length > 0) walk(s, i)
  })
}

function apartM(a: Shopper, b: Shopper): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

describe('two people never share a place', () => {
  it('lets two walkers who meet head on pass beside each other, a body width apart', () => {
    const w = quietWorld()
    const a = person(w, -4, 7, PH.exiting, [[3, 7]])
    const b = person(w, 3, 7, PH.entering, [[-4, 7]])
    let closest = Infinity
    for (let i = 0; i < 100 && (a.path.length > 0 || b.path.length > 0); i++) {
      stepWalkers(w)
      closest = Math.min(closest, apartM(a, b))
    }
    expect(a.path.length + b.path.length).toBe(0)
    expect(closest).toBeGreaterThanOrEqual(MOVE.keepApartM - EPS)
    // They did meet: the test is not passing because they never came near.
    expect(closest).toBeLessThan(1.2)
  })

  it('takes a walker round someone standing on the way, who stays where they are', () => {
    const w = quietWorld()
    const stander = person(w, 0, 7, PH.browsing)
    const walker = person(w, -3, 7, PH.exiting, [[3, 7]])
    let closest = Infinity
    for (let i = 0; i < 100 && walker.path.length > 0; i++) {
      stepWalkers(w)
      closest = Math.min(closest, apartM(stander, walker))
    }
    expect(walker.path.length).toBe(0)
    expect(closest).toBeGreaterThanOrEqual(MOVE.keepApartM - EPS)
    expect([stander.x, stander.z]).toEqual([0, 7])
  })

  it('stops short of a spot somebody else is standing on, and calls the trip done', () => {
    const w = quietWorld()
    const stander = person(w, 0, 7, PH.browsing)
    const walker = person(w, -3, 7, PH.browsing, [[0, 7]])
    for (let i = 0; i < 100 && walker.path.length > 0; i++) stepWalkers(w)
    expect(walker.path.length).toBe(0)
    expect(apartM(stander, walker)).toBeGreaterThanOrEqual(MOVE.keepApartM - EPS)
    expect(apartM(stander, walker)).toBeLessThanOrEqual(MOVE.closeEnoughM + EPS)
  })

  it('has someone standing in the way step aside for a walker who has got nowhere for a long time', () => {
    const w = quietWorld()
    const stander = person(w, -0.1, 7, PH.browsing)
    const walker = person(w, -0.5, 7, PH.exiting, [[3, 7]])
    walker.jamS = MOVE.giveWayAfterS
    stepWalkers(w)
    expect(stander.x).toBeGreaterThan(-0.1)
    expect(stander.x).toBeLessThanOrEqual(-0.1 + MOVE.stepAsideM + EPS)
    // Straight away from the walker, give or take the walker's own slight lean to one side.
    expect(Math.abs(stander.z - 7)).toBeLessThan(0.02)
    expect(apartM(stander, walker)).toBeGreaterThanOrEqual(MOVE.squeezeApartM - EPS)
  })

  it('asks nobody to move for a walker who has only just been stopped, and never a customer at the counter', () => {
    const fresh = quietWorld()
    const browser = person(fresh, -0.1, 7, PH.browsing)
    person(fresh, -0.5, 7, PH.exiting, [[3, 7]])
    stepWalkers(fresh)
    expect([browser.x, browser.z]).toEqual([-0.1, 7])

    const held = quietWorld()
    const paying = person(held, -0.1, 7, PH.paying)
    const walker = person(held, -0.5, 7, PH.exiting, [[3, 7]])
    walker.jamS = MOVE.giveWayAfterS
    stepWalkers(held)
    expect([paying.x, paying.z]).toEqual([-0.1, 7])
    expect(apartM(paying, walker)).toBeGreaterThanOrEqual(MOVE.squeezeApartM - EPS)
  })

  it('never lets a step cross the queue rope, even when told to walk straight at it', () => {
    const w = quietWorld()
    const nav = navFor('line')
    const railX = 10.4 - RAIL_OFFSET_M
    const walker = person(w, 8.6, 2, PH.toCheckout, [[10.4, 2]])
    for (let i = 0; i < 160 && walker.path.length > 0; i++) {
      const fromX = walker.x
      const fromZ = walker.z
      stepWalkers(w)
      expect(nav.crossesRope(fromX, fromZ, walker.x, walker.z)).toBe(false)
      expect(nearestPostM('line', walker.x, walker.z)).toBeGreaterThanOrEqual(RAIL_HALF_M + MOVE.bodyRadiusM - EPS)
      // Level with the rail, a body radius clear of it on whichever side they are.
      if (walker.z > -0.2 && walker.z < 5.15) {
        expect(Math.abs(walker.x - railX)).toBeGreaterThanOrEqual(RAIL_HALF_M + MOVE.bodyRadiusM - EPS)
      }
    }
    // Round an end of the rail and along the line's own side to the place.
    expect(walker.path.length).toBe(0)
    expect([walker.x, walker.z]).toEqual([10.4, 2])
  })
})

describe('standing distance, against the figure that is drawn', () => {
  /** The drawn figure is 0.31 to 0.37 m deep: two of them closer than this, centre to centre, are drawn touching. */
  const DRAWN_APART_M = 0.5

  it('keeps people on the floor at least a drawn body apart', () => {
    expect(MOVE.keepApartM).toBeGreaterThanOrEqual(DRAWN_APART_M)
    // Shouldering through a line with places 0.75 m apart has to stay possible: half that, less a little.
    expect(MOVE.squeezeApartM).toBeLessThan(0.375)
  })

  it('ends a trip a body width from whoever stands at the spot, even for someone who shouldered their way up to it', () => {
    // Seen at seed 7: a browser stopping 0.30 m from the member of staff posted at (3.4, -6.8), and staying there.
    const w = quietWorld()
    const stander = person(w, 0, 7, PH.browsing)
    const walker = person(w, -0.31, 7, PH.browsing, [[0.1, 7.1]])
    walker.slipS = 2
    for (let i = 0; i < 40 && walker.path.length > 0; i++) stepWalkers(w)
    expect(walker.path.length).toBe(0)
    expect(apartM(stander, walker)).toBeGreaterThanOrEqual(MOVE.keepApartM - EPS)
    expect(apartM(stander, walker)).toBeLessThanOrEqual(MOVE.closeEnoughM + EPS)
    expect([stander.x, stander.z]).toEqual([0, 7])
  })

  it('lets people who all leave by the same part of the door go out one after the other, not hold each other there', () => {
    // Seen at seed 103 with nobody acting: up to twenty people 0.30 m apart at the west end of the exit for two
    // minutes, each kept off the last step by the others, who were waiting for the same step.
    const w = quietWorld()
    for (let k = 0; k < 8; k++) person(w, -2 - 0.6 * (k % 4), 6.7 + 0.6 * Math.floor(k / 4), PH.exiting, [[3, 7]])
    let lastOutS = 0
    for (let i = 1; i <= 60 / DT_S && w.shoppers.length > 0; i++) {
      stepWalkers(w)
      // Through the door is out of the store, as the engine has it.
      const left = w.shoppers.filter((s) => s.path.length === 0)
      if (left.length > 0) lastOutS = i * DT_S
      w.shoppers = w.shoppers.filter((s) => s.path.length > 0)
    }
    expect(w.shoppers.length).toBe(0)
    // Five metres at a walk, and a moment each at the door.
    expect(lastOutS).toBeLessThan(25)
  })

  it('has two people who reach neighbouring spots in the same moment still end a body width apart', () => {
    const w = quietWorld()
    const a = person(w, -0.4, 6.8, PH.browsing, [[0, 6.85]])
    const b = person(w, -0.4, 7.2, PH.browsing, [[0, 7.15]])
    a.slipS = 2
    b.slipS = 2
    for (let i = 0; i < 80 && (a.path.length > 0 || b.path.length > 0); i++) stepWalkers(w)
    expect(a.path.length + b.path.length).toBe(0)
    expect(apartM(a, b)).toBeGreaterThanOrEqual(MOVE.keepApartM - EPS)
  })

  it('stops a walker a body width short of a queue across the way, then shoulders through between two of its members', () => {
    const w = quietWorld()
    // A line across the walkway and beyond it on both sides, places 0.75 m apart: no way round.
    const line: Shopper[] = []
    for (let z = 4.9; z < 9.7; z += 0.75) line.push(person(w, 0, z, PH.payQueue))
    const walker = person(w, -3, 7.15, PH.exiting, [[3, 7.15]])
    let closestWalking = Infinity
    let closestEver = Infinity
    let stoodOffS = 0
    for (let i = 0; i < 400 && walker.path.length > 0; i++) {
      const shouldering = walker.slipS > 0 || walker.jamS >= MOVE.giveWayAfterS
      stepWalkers(w)
      const nearest = Math.min(...line.map((m) => apartM(m, walker)))
      closestEver = Math.min(closestEver, nearest)
      if (!shouldering) {
        closestWalking = Math.min(closestWalking, nearest)
        if (nearest < 0.8) stoodOffS += DT_S
      }
    }
    expect(walker.path.length).toBe(0)
    expect(walker.x).toBeCloseTo(3, 6)
    // Walking normally they never come nearer than a body width, and they do wait there before pushing through.
    expect(closestWalking).toBeGreaterThanOrEqual(MOVE.keepApartM - EPS)
    expect(stoodOffS).toBeGreaterThan(1)
    // Shouldering through, never nearer than shoulder to shoulder.
    expect(closestEver).toBeGreaterThanOrEqual(MOVE.squeezeApartM - EPS)
    expect(closestEver).toBeLessThan(MOVE.keepApartM)
    for (const m of line) expect(m.x).toBe(0)
  })
})

interface MotionLog {
  closestPairM: number
  closestPostM: number
  /** Pairs of floor shoppers closer than a body width, summed over every step. */
  shoulderingPairSteps: number
  steps: number
  peakInside: number
  layouts: Set<string>
  /** The biggest move anyone made in one step, metres. */
  longestStepM: number
}

/** Runs the demo seed with OmniFlow acting, through the peak and the re-laid queue, looking at every step. */
function watchSeed7(untilS: number): MotionLog {
  const sim = createStoreSim({ seed: 7, policy: 'omniflow' })
  const w = sim.world
  const log: MotionLog = {
    closestPairM: Infinity, closestPostM: Infinity, shoulderingPairSteps: 0, steps: 0, peakInside: 0,
    layouts: new Set<string>(), longestStepM: 0,
  }
  const was = new Map<number, Pt>()
  for (let t = DT_S; t <= untilS + EPS; t += DT_S) {
    sim.runTo(t)
    const layout = w.checkout.layout
    log.layouts.add(layout)
    log.steps++
    log.peakInside = Math.max(log.peakInside, w.shoppers.length)
    const floor = w.shoppers.filter((s) => ON_FLOOR.has(s.phase) && !s.noclip)
    for (let i = 0; i < floor.length; i++) {
      for (let j = i + 1; j < floor.length; j++) {
        const d = apartM(floor[i], floor[j])
        if (d < log.closestPairM) log.closestPairM = d
        if (d < MOVE.keepApartM - EPS) log.shoulderingPairSteps++
      }
    }
    for (const s of w.shoppers) {
      // Fitting rooms are behind walls, far from any post; everyone else counts, queue members included.
      if (s.phase !== PH.fitting) log.closestPostM = Math.min(log.closestPostM, nearestPostM(layout, s.x, s.z))
      const before = was.get(s.id)
      if (before !== undefined) log.longestStepM = Math.max(log.longestStepM, Math.hypot(s.x - before[0], s.z - before[1]))
      was.set(s.id, [s.x, s.z])
    }
  }
  return log
}

describe('seed 7 through the peak, with OmniFlow acting', () => {
  let log: MotionLog
  // One long run looked at step by step; the checks below read what it saw.
  beforeAll(() => {
    log = watchSeed7(1200)
  }, 300_000)

  it('covers the crowded store and both queue layouts', () => {
    expect(log.peakInside).toBeGreaterThanOrEqual(75)
    expect([...log.layouts].sort()).toEqual(['line', 'serpentine'])
  })

  it('never has two shoppers on the open floor closer than shoulder to shoulder', () => {
    expect(log.closestPairM).toBeGreaterThanOrEqual(MOVE.squeezeApartM - EPS)
  })

  it('has people closer than a full body width only now and then, while one shoulders past another', () => {
    // Fewer than one such pair per step on average, in a store holding 70 to 90 people.
    expect(log.shoulderingPairSteps).toBeLessThan(log.steps)
  })

  it('never has anyone within 0.25 m of a stanchion post', () => {
    expect(log.closestPostM).toBeGreaterThanOrEqual(0.25)
  })

  it('moves nobody further in one step than a brisk walk covers', () => {
    expect(log.longestStepM).toBeLessThanOrEqual(2 * DT_S)
  })
})

describe('determinism of movement', () => {
  it('puts every shopper in exactly the same place when the same seed is run twice', () => {
    const one = createStoreSim({ seed: 7, policy: 'baseline' })
    const two = createStoreSim({ seed: 7, policy: 'baseline' })
    one.runTo(420)
    two.runTo(420)
    expect(one.world.shoppers.length).toBeGreaterThan(20)
    expect(two.world.shoppers.map((s) => [s.id, s.x, s.z])).toEqual(one.world.shoppers.map((s) => [s.id, s.x, s.z]))
  })
})
