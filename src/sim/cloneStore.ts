/**
 * A deep copy of the store itself, for what-if roll-outs: people, staff,
 * queues, counters, the random streams. The console's state is left behind
 * (a what-if store has nobody watching it), as are the heat layer and the
 * run history, which a roll-out never reads.
 *
 * Written out by hand instead of structuredClone for two reasons. It is
 * several times faster, and the copies keep the same object layout as the
 * originals, so the engine's hot loops stay fast when they alternate
 * between the live store and its copies. cloneStore.test.ts checks that a
 * copy made here runs on exactly like a structured clone.
 */
import { rolloutControl } from './controlState'
import { createSeries } from './history'
import type { Pt } from './layout'
import type { Shopper, StaffMember, World } from './world'

const NO_HEAT = new Float32Array(0)

function copyPath(path: readonly Pt[]): Pt[] {
  const out: Pt[] = new Array<Pt>(path.length)
  for (let i = 0; i < path.length; i++) out[i] = [path[i][0], path[i][1]]
  return out
}

function copyShopper(s: Shopper): Shopper {
  return { ...s, path: copyPath(s.path) }
}

function copyStaff(s: StaffMember): StaffMember {
  return { ...s, path: copyPath(s.path) }
}

export function cloneStore(w: World): World {
  const f = w.fitting
  const c = w.checkout
  return {
    config: { ...w.config },
    tick: w.tick,
    timeS: w.timeS,
    carryS: w.carryS,
    rng: w.rng.slice(),
    nextShopperId: w.nextShopperId,
    nextArrivalS: w.nextArrivalS,
    shoppers: w.shoppers.map(copyShopper),
    outside: w.outside.map(copyShopper),
    staff: w.staff.map(copyStaff),
    spotUser: w.spotUser.slice(),
    fitting: {
      ...f, rooms: f.rooms.map((r) => ({ ...r })), queue: f.queue.slice(), recentWaits: f.recentWaits.slice(),
    },
    checkout: {
      ...c, counters: c.counters.map((k) => ({ ...k })), queue: c.queue.slice(), waits: c.waits.slice(),
      recentWaits: c.recentWaits.slice(),
    },
    walkway: { ...w.walkway, passTimes: w.walkway.passTimes.slice() },
    sign: { ...w.sign },
    zones: {
      counts: w.zones.counts.slice(), overCapS: w.zones.overCapS.slice(), arrivals: w.zones.arrivals.slice(),
      departures: w.zones.departures.slice(),
    },
    tally: { ...w.tally },
    heat: NO_HEAT,
    series: createSeries(),
    control: rolloutControl(w.control),
  }
}
