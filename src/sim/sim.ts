/**
 * The Sim object handed to the app: a World plus the reusable snapshot
 * buffers. All state that matters is in the World, so clone() is a
 * structured clone of that one object.
 *
 * decide and staffReply act at once, between steps, so the caller sees the
 * result in the very next snapshot. Under the 'baseline' policy there are
 * no incidents, so there is nothing for them to act on.
 */
import { stepWorld } from './control'
import { decideIncident, replyFromStaff, switchPolicy } from './incidents'
import { dropLinkFor, setLinkProfile } from './link'
import { DT_S } from './params'
import { createWorld } from './setup'
import { buildSnapshot, createBuffers, type SnapshotBuffers } from './snapshot'
import type {
  ActionId, Decision, LinkProfileId, Policy, Sim, SimConfig, Snapshot, StaffReply,
} from './types'
import type { World } from './world'

/** Guards against a runaway caller: one step() call never runs more than this many seconds. */
const MAX_STEP_CALL_S = 3600

export class StoreSim implements Sim {
  /** The full state. Exposed for tests; views read snapshot(). */
  readonly world: World
  private readonly buffers: SnapshotBuffers

  constructor(world: World) {
    this.world = world
    this.buffers = createBuffers()
  }

  get config(): Required<SimConfig> {
    return this.world.config
  }

  get timeS(): number {
    return this.world.timeS
  }

  step(dtS: number): void {
    if (!(dtS > 0)) return
    const w = this.world
    w.carryS += Math.min(dtS, MAX_STEP_CALL_S)
    // Whole fixed steps only: the remainder waits in carryS, so 4 calls of 0.25 s equal 1 call of 1 s.
    while (w.carryS >= DT_S - 1e-9) {
      stepWorld(w)
      w.carryS -= DT_S
    }
    if (w.carryS < 0) w.carryS = 0
  }

  runTo(timeS: number): void {
    const w = this.world
    const steps = Math.ceil((timeS - w.timeS) / DT_S - 1e-9)
    for (let i = 0; i < steps; i++) stepWorld(w)
  }

  snapshot(): Snapshot {
    return buildSnapshot(this.world, this.buffers)
  }

  setPolicy(policy: Policy): void {
    switchPolicy(this.world, policy)
  }

  decide(incidentId: string, decision: Decision, action?: ActionId): void {
    decideIncident(this.world, incidentId, decision, action ?? null, 'console')
  }

  staffReply(incidentId: string, reply: StaffReply): void {
    replyFromStaff(this.world, incidentId, reply)
  }

  setLink(profile: LinkProfileId): void {
    setLinkProfile(this.world, profile)
  }

  dropLink(durationS: number): void {
    if (!(durationS > 0)) return
    dropLinkFor(this.world, durationS)
  }

  setStandInPhones(on: boolean): void {
    this.world.control.standInPhones = on
  }

  setSpillThreshold(people: number): void {
    if (!(people >= 0)) return
    this.world.control.spillThreshold = Math.round(people)
  }

  clone(): StoreSim {
    return new StoreSim(structuredClone(this.world))
  }
}

export function createStoreSim(config: SimConfig): StoreSim {
  return new StoreSim(createWorld(config))
}
