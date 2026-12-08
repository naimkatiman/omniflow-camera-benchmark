/** Pure readings of a snapshot: stage states for the rail and which incident deserves the one card slot. */
import { color, zoneLook } from '../../theme/tokens'
import type {
  DataQuality, Incident, IncidentStatus, Snapshot, StageId, WalkwayLight, ZoneState,
} from '../../sim/types'

/** Shapes the state glyph can draw: the four crowd states, the data-quality state, and the two staff states. */
export type GlyphKind = ZoneState | 'uncertain' | 'active' | 'idle'

export interface Look { kind: GlyphKind; color: string; word: string; uncertain: boolean }

const RANK: Record<ZoneState, number> = { clear: 0, building: 1, spilling: 2, blocked: 3 }
const QUALITY_RANK: Record<DataQuality, number> = { good: 0, stale: 1, lost: 2 }

export function worstState(a: ZoneState, b: ZoneState): ZoneState {
  return RANK[a] >= RANK[b] ? a : b
}

export function worstQuality(a: DataQuality, b: DataQuality): DataQuality {
  return QUALITY_RANK[a] >= QUALITY_RANK[b] ? a : b
}

export function lightState(light: WalkwayLight): ZoneState {
  return light === 'red' ? 'blocked' : light === 'amber' ? 'building' : 'clear'
}

export function look(state: ZoneState, quality: DataQuality): Look {
  const l = zoneLook(state, quality)
  return { kind: l.uncertain ? 'uncertain' : state, color: l.color, word: l.word, uncertain: l.uncertain }
}

export function stageLook(snap: Snapshot, stage: StageId): Look {
  const z = snap.zones
  switch (stage) {
    case 'enter': return look(snap.store.state, snap.store.quality)
    case 'browse': return look(worstState(z.A.state, z.B.state), worstQuality(z.A.quality, z.B.quality))
    case 'fit': return look(z.C.state, z.C.quality)
    case 'pay': return look(worstState(z.D.state, lightState(snap.walkway.light)), z.D.quality)
    case 'staff': {
      const onTask = snap.staff.some((s) => s.incidentId !== null && s.taskState !== 'working')
      return onTask
        ? { kind: 'active', color: color.system, word: 'On task', uncertain: false }
        : { kind: 'idle', color: color.inkFaint, word: 'Ready', uncertain: false }
    }
  }
}

const OPEN: readonly IncidentStatus[] = ['new', 'watching', 'dispatched', 'accepted', 'actioned', 'verified']
/** Lower is more urgent: things waiting for the manager first, finished things last. */
const URGENCY: Record<IncidentStatus, number> = {
  new: 0, watching: 1, dispatched: 2, accepted: 3, actioned: 4, verified: 5, cleared: 6, dismissed: 6,
}

export function isOpen(status: IncidentStatus): boolean {
  return OPEN.includes(status)
}

/** A watch is a deferral, not an answer: the stopwatch keeps running through it. */
export function isDecided(incident: Incident): boolean {
  return incident.decidedAtS !== null && incident.status !== 'watching'
}

export function openIncidents(snap: Snapshot): Incident[] {
  return snap.incidents
    .filter((i) => isOpen(i.status))
    .sort((a, b) => URGENCY[a.status] - URGENCY[b.status] || a.raisedAtS - b.raisedAtS)
}

/** The staff stage owns whatever is on a staff phone right now, whichever zone it came from. */
function belongsTo(incident: Incident, stage: StageId): boolean {
  if (incident.stage === stage) return true
  return stage === 'staff' && (incident.status === 'dispatched' || incident.status === 'accepted')
}

export interface IncidentPick {
  incident: Incident | null
  /** True when the incident belongs to the selected stage and gets the whole card. */
  full: boolean
  /** Other open incidents behind this one. */
  more: number
  /** The stage to jump to when the stack indicator is pressed. */
  nextStage: StageId | null
}

export function pickIncident(snap: Snapshot, stage: StageId | null): IncidentPick {
  const open = openIncidents(snap)
  const own = stage ? open.find((i) => belongsTo(i, stage)) : undefined
  const incident = own ?? open[0] ?? null
  const rest = open.filter((i) => i !== incident)
  return { incident, full: own !== undefined, more: rest.length, nextStage: rest[0]?.stage ?? null }
}

/** The incident the staff phone is showing: a task waiting for a reply first, then one being walked to. */
export function phoneIncident(snap: Snapshot): Incident | null {
  // A staff-stage incident is the manager's chase of an unanswered task, not a task: the phone shows the task itself.
  const open = snap.incidents.filter((i) => i.stage !== 'staff')
  return open.find((i) => i.status === 'dispatched') ?? open.find((i) => i.status === 'accepted') ?? null
}

/** Seconds on the decision stopwatch: running until the decision, frozen after it. Engine time, not a client clock. */
export function stopwatchS(incident: Incident, nowS: number): number {
  const until = isDecided(incident) ? incident.decidedAtS ?? nowS : nowS
  return Math.max(0, until - incident.raisedAtS)
}

/** Contiguous runs of 1 in a 0/1 series, as index ranges [start, end). */
export function runs(flags: readonly number[]): [number, number][] {
  const out: [number, number][] = []
  let start = -1
  flags.forEach((f, i) => {
    if (f && start < 0) start = i
    if (!f && start >= 0) {
      out.push([start, i])
      start = -1
    }
  })
  if (start >= 0) out.push([start, flags.length])
  return out
}
