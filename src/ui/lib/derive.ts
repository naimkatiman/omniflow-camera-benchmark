/** Pure readings of a snapshot: the look of each stage and which incident deserves the one card slot. */
import { zoneLook } from '../../theme/tokens'
import type { DataQuality, Incident, IncidentStatus, Snapshot, StageId, ZoneState } from '../../sim/types'

/**
 * Shapes the state glyph can draw. A stage shows one of the four states or the data-quality shape and nothing else;
 * 'active' and 'idle' belong to an answered alert (the action is under way, or it changed nothing).
 */
export type GlyphKind = ZoneState | 'uncertain' | 'active' | 'idle'

export interface Look { kind: GlyphKind; color: string; word: string; uncertain: boolean }

const QUALITY_RANK: Record<DataQuality, number> = { good: 0, stale: 1, lost: 2 }

export function worstQuality(a: DataQuality, b: DataQuality): DataQuality {
  return QUALITY_RANK[a] >= QUALITY_RANK[b] ? a : b
}

export function look(state: ZoneState, quality: DataQuality): Look {
  const l = zoneLook(state, quality)
  return { kind: l.uncertain ? 'uncertain' : state, color: l.color, word: l.word, uncertain: l.uncertain }
}

/** How fresh the counts of a stage are. The staff stage is made of replies from phones, not of counts. */
function stageQuality(snap: Snapshot, stage: StageId): DataQuality {
  const z = snap.zones
  switch (stage) {
    case 'enter': return snap.store.quality
    case 'browse': return worstQuality(z.A.quality, z.B.quality)
    case 'fit': return z.C.quality
    case 'pay': return z.D.quality
    case 'staff': return 'good'
  }
}

/** The one state of a stage, from the engine (Snapshot.stages): the rail, the cards and every state word show this. */
export function stageLook(snap: Snapshot, stage: StageId): Look {
  return look(snap.stages[stage].state, stageQuality(snap, stage))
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

/**
 * A staff alert chases a task that was refused on the phone, not one left unanswered. The engine keeps one open staff
 * alert for each area, so the task is the refused one in the alert's own area.
 */
export function chasesDeclined(snap: Snapshot, alert: Incident): boolean {
  return snap.incidents.some((i) => i.stage !== 'staff' && i.declined && i.area === alert.area)
}

/** An alert whose recommendation is held back for stale data and that the manager has not answered: its age is on hold. */
export function isOnHold(incident: Incident): boolean {
  return incident.withheld && !isDecided(incident)
}

/**
 * How long an alert has been open: from the alert to now, or to the decision once the manager has answered. While
 * it is on hold the age stops at the newest count that arrived (`dataAgeS` ago): everything on screen is then the
 * last known state, this number included. Engine time, not a client clock.
 */
export function openForS(incident: Incident, nowS: number, dataAgeS = 0): number {
  const until = isDecided(incident) ? incident.decidedAtS ?? nowS : isOnHold(incident) ? nowS - dataAgeS : nowS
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
