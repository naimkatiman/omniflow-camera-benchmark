/**
 * The Sim object handed to the app: a World plus the reusable snapshot
 * buffers. All state that matters is in the World, so clone() is a
 * structured clone of that one object.
 *
 * decide, staffReply, setLink, dropLink, setSpillThreshold and setPolicy
 * record what was asked in world.control. Under the 'baseline' policy that
 * is all that should ever happen: fixed staffing, no interventions. The
 * policy layer reads world.control and acts on it for the other policies.
 */
import { stepWorld } from './engine'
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
  /** The full state. Exposed for the policy layer and for tests; views read snapshot(). */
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
    this.world.control.policy = policy
  }

  decide(incidentId: string, decision: Decision, action?: ActionId): void {
    const w = this.world
    w.control.requests.push({ kind: 'decide', atS: w.timeS, incidentId, decision, action: action ?? null })
  }

  staffReply(incidentId: string, reply: StaffReply): void {
    const w = this.world
    w.control.requests.push({ kind: 'staffReply', atS: w.timeS, incidentId, reply })
  }

  setLink(profile: LinkProfileId): void {
    this.world.control.link = profile
  }

  dropLink(durationS: number): void {
    if (!(durationS > 0)) return
    const w = this.world
    w.control.linkDownUntilS = Math.max(w.control.linkDownUntilS, w.timeS + durationS)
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
