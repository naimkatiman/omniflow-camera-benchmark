/**
 * Fixture-only preview states for building the interface before the engine
 * exists. With ?fixture=1 the store holds one frozen snapshot and every action
 * is a no-op, so the later states of an incident (sent, accepted, in effect,
 * verified, withheld) can never be reached by clicking. ?ui=<state> rewrites a
 * copy of the fixture so each of them can be looked at. Nothing here runs
 * without ?fixture=1, and nothing here is read by the engine or the scene.
 *
 *   ?ui=sent | declined | accepted | arrived | effect | verified | watching | withheld | verify | blockedopt | stack | linkdown | backfill | signon
 *       | start (time zero: no incidents, empty series) | manyopts (all seven options, one infeasible)
 *       | nogain (an action no better than doing nothing) | bywait | bypeak (the alert listed by wait, by peak)
 *   &stage=pay  &panel=link|privacy  &compare=1  &mc=1  &landing=1  &theme=raya
 */
import { useApp, type Panel } from '../../state/store'
import type { Incident, MonteCarloResult, Snapshot, StageId } from '../../sim/types'
import type { Theme } from '../../theme/tokens'

const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)
const isFixture = params.get('fixture') === '1'
/**
 * The frozen snapshot holds its incident before any decision, so on its own it can never show the staff shot
 * (cook/SHOTS.md S05: the phone with the task and its accept button). That one shot defaults to the sent state.
 * The browse and fitting shots default to their own incident in effect, as the engine reaches them: the full card
 * takes the whole right column, and the camera composes around it.
 */
const SHOT_DEFAULTS: Record<string, string> = { S03: 'signeffect', S04: 'attendant', S05: 'sent' }
const shotId = (params.get('shot') ?? '').slice(0, 3).toUpperCase()
const uiState = isFixture ? params.get('ui') ?? SHOT_DEFAULTS[shotId] ?? null : null
/** The comparison shot needs a second arm that differs, or the fixture compares a snapshot with itself. */
const previewCompare = params.get('compare') === '1' || shotId === 'S06'

const RECEIPT_STEPS = 31
const curve = (from: number, to: number, bend: number): number[] =>
  Array.from({ length: RECEIPT_STEPS }, (_, i) => {
    const k = i / (RECEIPT_STEPS - 1)
    return Math.max(0, Math.round((from + (to - from) * (1 - Math.exp(-bend * k)) / (1 - Math.exp(-bend))) * 10) / 10)
  })

function receipt(actualLength: number): NonNullable<Incident['receipt']> {
  const predicted = curve(14, 5, 3.2)
  const wobble = [0, 1, 1, 0, -1, 0, 1, 0, -1, -1, 0, 1, 0, 0, -1, 0, 1, 0, 0, -1, 0, 0, 1, 0, -1, 0, 0, 0, 1, 0, 0]
  return {
    predicted,
    noAction: curve(14, 19, 1.4),
    actual: predicted.slice(0, actualLength).map((v, i) => Math.max(0, Math.round(v + wobble[i]))),
  }
}

function withIncident(snap: Snapshot, patch: Partial<Incident>, extra: Partial<Snapshot> = {}): Snapshot {
  const [first, ...rest] = snap.incidents
  return { ...snap, ...extra, incidents: [{ ...first, ...patch }, ...rest] }
}

function walking(snap: Snapshot, taskState: 'assigned' | 'moving' | 'working', route: [number, number][]): Snapshot['staff'] {
  return snap.staff.map((s) => (s.id === 'S1' ? { ...s, incidentId: 'inc-pay-1', task: 'counter3' as const, taskState, route } : s))
}

const ROUTE: [number, number][] = [[-9.6, 2], [-7.8, 5], [-5, 7], [5.5, 7], [10.4, 5], [13.5, 3.6]]
const decided = { decidedAtS: 748.2, chosen: 'open_counter_3' as const, staffId: 'S1' }

function build(snap: Snapshot, state: string): Snapshot {
  switch (state) {
    case 'sent':
      return withIncident(snap, { ...decided, status: 'dispatched', receipt: receipt(1) }, { staff: walking(snap, 'assigned', ROUTE) })
    // Refused on the phone: still out with the same person, no answer left to give.
    case 'declined':
      return withIncident(snap, { ...decided, status: 'dispatched', declined: true, receipt: receipt(1) }, { staff: walking(snap, 'assigned', ROUTE) })
    case 'accepted':
      return withIncident(snap, { ...decided, status: 'accepted', receipt: receipt(3) }, { staff: walking(snap, 'moving', ROUTE.slice(3)) })
    // At the counter, logging in: the phone waits for Ready and counts down to the engine going ahead by itself.
    case 'arrived':
      return withIncident(snap, { ...decided, status: 'accepted', receipt: receipt(5) }, { staff: walking(snap, 'working', []) })
    case 'effect':
      return withIncident(snap, { ...decided, status: 'actioned', actionedAtS: 790, receipt: receipt(14) }, {
        timeS: 890,
        checkout: { ...snap.checkout, counters: snap.checkout.counters.map((c) => (c.id === 3 ? { ...c, state: 'open', staffId: 'S1' } : c)), queue: 8, spill: 0, lanesOpen: 3, pSpill5: 0.18 },
        walkway: { ...snap.walkway, clearWidthM: 3, blockedPct: 0, light: 'green' },
        zones: { ...snap.zones, D: { ...snap.zones.D, state: 'clear' } },
      })
    case 'verified':
      return withIncident(snap, {
        ...decided, status: 'verified', actionedAtS: 790, receipt: receipt(RECEIPT_STEPS),
        outcome: { blockedSBefore: 96, blockedSAfter: 12, peakBefore: 14, peakAfter: 6, improved: true },
      }, { timeS: 1050 })
    // Checked and found no better: the sign at seed 7, where zone A stayed over its limit.
    case 'nochange':
      return withIncident(snap, {
        stage: 'browse', area: 'A', rule: 'zone_a_over_capacity_20s', confidence: 'high', decidedAtS: 742, chosen: 'redirect_to_b', staffId: 'S4',
        status: 'verified', actionedAtS: 749, receipt: receipt(RECEIPT_STEPS),
        outcome: { blockedSBefore: 54, blockedSAfter: 120, peakBefore: 36, peakAfter: 40, improved: false },
      }, { timeS: 1050, sign: { active: true, stockB: 46, divertedSoFar: 4 } })
    case 'watching':
      return withIncident(snap, { status: 'watching', decidedAtS: 750.4 }, { timeS: 768 })
    case 'withheld':
      return withIncident(snap, {
        withheld: true, confidence: 'uncertain',
        options: [
          { id: 'verify_on_floor', feasible: true, blocker: null, predicted: { blockedS: 0, waitS: 0, peak: 0 }, staffMoves: 1, recommended: true },
          ...snap.incidents[0].options.map((o) => ({ ...o, recommended: false })),
        ],
      }, linkDown(snap))
    case 'verify':
      return withIncident(snap, { withheld: true, confidence: 'uncertain', status: 'accepted', decidedAtS: 751, chosen: 'verify_on_floor', staffId: 'S4' }, {
        ...linkDown(snap),
        staff: snap.staff.map((s) => (s.id === 'S4' ? { ...s, incidentId: 'inc-pay-1', taskState: 'moving' as const, route: ROUTE.slice(4) } : s)),
      })
    case 'blockedopt':
      return withIncident(snap, {
        options: snap.incidents[0].options.map((o) =>
          o.id === 'open_counter_3' ? { ...o, feasible: false, blocker: 'no_cashier_available', recommended: false }
            : o.id === 'reorganise_queue' ? { ...o, recommended: true } : o),
      })
    // A possible action that gains nothing over doing nothing, with the engine's reason for it.
    case 'nogain':
      return withIncident(snap, {
        options: snap.incidents[0].options.map((o) =>
          o.id === 'open_counter_3' ? { ...o, recommended: false, predicted: { ...o.predicted, blockedS: 300 }, noGain: 'line_stays_in_walkway' }
            : o.id === 'reorganise_queue' ? { ...o, recommended: true } : o),
      })
    // The same alert listed by its other two numbers: the average wait, and the peak count.
    case 'bywait':
      return withIncident(snap, { rule: 'checkout_lanes_short', compare: 'waitS' })
    case 'bypeak':
      return withIncident(snap, { compare: 'peak' })
    case 'stack':
      return {
        ...snap,
        incidents: [
          ...snap.incidents,
          { ...snap.incidents[0], id: 'inc-fit-1', stage: 'fit', area: 'C', rule: 'fitting_queue_60s', confidence: 'likely', raisedAtS: 700 },
          { ...snap.incidents[0], id: 'inc-browse-1', stage: 'browse', area: 'A', rule: 'zone_over_capacity_30s', confidence: 'likely', raisedAtS: 720 },
        ],
      }
    case 'linkdown':
      return { ...snap, ...linkDown(snap) }
    case 'signon':
      return {
        ...snap,
        sign: { active: true, stockB: 31, divertedSoFar: 14 },
        zones: { ...snap.zones, A: { ...snap.zones.A, count: 22, state: 'building', overCapS: 0 }, B: { ...snap.zones.B, count: 16, state: 'building' } },
        fitting: { ...snap.fitting, attendant: true, free: 3, queue: 4, waitAvgS: 95, rooms: snap.fitting.rooms.map((r) => (r.state === 'reset' ? { ...r, state: 'free' as const } : r)) },
      }
    case 'signeffect':
      return withIncident(snap, {
        stage: 'browse', area: 'A', rule: 'zone_a_over_capacity_20s', confidence: 'high', decidedAtS: 742, chosen: 'redirect_to_b', staffId: 'S4',
        status: 'actioned', actionedAtS: 749, receipt: receipt(9),
      }, { sign: { active: true, stockB: 46, divertedSoFar: 4 } })
    case 'attendant':
      return withIncident(snap, {
        stage: 'fit', area: 'C', rule: 'fitting_queue_4_for_30s', confidence: 'high', decidedAtS: 741, chosen: 'assign_fitting_attendant', staffId: 'S2',
        status: 'actioned', actionedAtS: 752, receipt: receipt(9),
      }, { fitting: { ...snap.fitting, attendant: true } })
    case 'backfill':
      return {
        ...snap,
        link: { ...snap.link, backfilling: true, ageS: 1.8 },
        series: { ...snap.series, backfilled: snap.series.t.map((_, i) => (i > 52 && i < 66 ? 1 : 0)) },
      }
    case 'start':
      return {
        ...snap, timeS: 0, incidents: [], events: [],
        series: Object.fromEntries(Object.keys(snap.series).map((k) => [k, []])) as unknown as Snapshot['series'],
        metrics: { ...snap.metrics, walkwayBlockedS: 0, avgPayWaitS: 0, overCapS: 0, served: 0 },
      }
    case 'manyopts': {
      const [recommended, second, none] = snap.incidents[0].options
      const extra = (id: Incident['options'][number]['id'], blockedS: number, blocker: string | null): Incident['options'][number] =>
        ({ ...second, id, feasible: blocker === null, blocker, recommended: false, predicted: { ...second.predicted, blockedS } })
      return withIncident(snap, {
        options: [recommended, second, extra('redirect_to_b', 150, null), extra('assign_fitting_attendant', 0, 'no_trained_staff_free'), extra('prepare_peak', 210, null), extra('verify_on_floor', 240, null), none],
      })
    }
    default:
      return snap
  }
}

function linkDown(snap: Snapshot): Partial<Snapshot> {
  const lost = { quality: 'lost' as const, ageS: 30.4 }
  return {
    link: { ...snap.link, down: true, ageS: 30.4, messagesLost: 31 },
    store: { ...snap.store, ...lost },
    zones: {
      A: { ...snap.zones.A, ...lost }, B: { ...snap.zones.B, ...lost }, C: { ...snap.zones.C, ...lost }, D: { ...snap.zones.D, ...lost },
    },
  }
}

let cacheFor: Snapshot | null = null
let cached: Snapshot | null = null

/** Returns the snapshot unchanged unless a fixture preview state was asked for in the URL. */
export function previewSnapshot(snap: Snapshot): Snapshot {
  if (!uiState) return snap
  if (cacheFor !== snap || !cached) {
    cacheFor = snap
    cached = build(snap, uiState)
  }
  return cached
}

let shadowFor: Snapshot | null = null
let shadowCached: Snapshot | null = null

/** In the fixture both arms are the same object; the comparison preview needs a baseline that did worse. */
export function previewShadow(snap: Snapshot): Snapshot {
  if (!isFixture || !previewCompare) return snap
  if (shadowFor !== snap || !shadowCached) {
    shadowFor = snap
    shadowCached = { ...snap, metrics: { ...snap.metrics, walkwayBlockedS: 262, avgPayWaitS: 341, overCapS: 388, served: 33 } }
  }
  return shadowCached
}

const spread = (median: number, q1: number, q3: number): { median: number; q1: number; q3: number } => ({ median, q1, q3 })
const PREVIEW_MONTE_CARLO: MonteCarloResult = {
  seeds: Array.from({ length: 30 }, (_, i) => 101 + i),
  baseline: {
    walkwayBlockedS: spread(248, 201, 301), avgPayWaitS: spread(322, 280, 371), avgFitWaitS: spread(260, 221, 300),
    overCapS: spread(360, 288, 431), served: spread(34, 31, 37),
  },
  omniflow: {
    walkwayBlockedS: spread(88, 61, 122), avgPayWaitS: spread(205, 176, 240), avgFitWaitS: spread(150, 121, 180),
    overCapS: spread(131, 96, 170), served: spread(42, 39, 45),
  },
}

const STAGE_IDS: readonly StageId[] = ['enter', 'browse', 'fit', 'pay', 'staff']

/** Applies ?stage, ?panel, ?compare, ?mc, ?landing and ?theme once, so a preview URL opens in the state it names. */
export function applyPreviewUiState(): void {
  if (!isFixture) return
  const stage = STAGE_IDS.find((s) => s === params.get('stage'))
  const panel = params.get('panel')
  const patch: { stage?: StageId; panel?: Panel; compare?: boolean; monteCarlo?: MonteCarloResult; monteCarloProgress?: number; started?: boolean; theme?: Theme } = {}
  if (stage) patch.stage = stage
  if (panel === 'link' || panel === 'privacy') patch.panel = panel
  if (params.get('compare') === '1') patch.compare = true
  // The fixture store never runs the 30 seeds, and the comparison shot is specified with their strip.
  if (params.get('mc') === '1' || shotId === 'S06') {
    patch.monteCarlo = PREVIEW_MONTE_CARLO
    patch.monteCarloProgress = 1
  }
  if (params.get('landing') === '1') patch.started = false
  if (params.get('theme') === 'raya') patch.theme = 'raya'
  if (Object.keys(patch).length) useApp.setState(patch)
}
