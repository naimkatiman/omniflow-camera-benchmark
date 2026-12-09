/**
 * Application state. Two layers:
 *
 * 1. The live simulations (main arm, and a same-seed baseline "shadow" arm
 *    that runs in lockstep for the comparison). They live outside React and
 *    are read once per rendered frame by the 3D layers through liveSnapshot().
 * 2. A zustand store with the interface state plus a copy of the latest
 *    snapshots, refreshed about 8 times per second, for React components.
 */
import { create } from 'zustand'
import { fixtureSnapshot } from '../dev/fixture'
import { createSim } from '../sim'
import { DEFAULT_SPILL_THRESHOLD } from '../sim/params'
import { runMonteCarloInBackground } from './monteCarlo'
import type {
  ActionId, Decision, LinkProfileId, MonteCarloResult, Sim, Snapshot, StaffReply, StageId,
} from '../sim/types'
import type { Theme } from '../theme/tokens'

export type Arm = 'main' | 'shadow'
/** Secondary panels that open over the scene. At most one at a time. */
export type Panel = 'link' | 'privacy' | 'model' | null

/** Simulated seconds per real second. */
export const SPEEDS = [1, 10, 30, 60] as const
const UI_REFRESH_MS = 120
const MAX_SIM_STEP_PER_FRAME_S = 2
const MONTE_CARLO_SEEDS = Array.from({ length: 30 }, (_, i) => 101 + i)

const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)
const useFixture = params.get('fixture') === '1'
const DEFAULT_SEED = Number(params.get('seed') ?? 7)
/** ?autopilot=1 opens the run with OmniFlow deciding, the run the dashboard records. */
const DEFAULT_AUTOPILOT = params.get('autopilot') === '1'
/** ?at=1040 opens the run at that simulated second (the dashboard's button opens it just before an alert). Anything that is not a time means the start. */
const START_AT_S = Math.max(0, Number(params.get('at')) || 0)
/** ?stage=staff opens with that stage's device card up (the dashboard's button opens on the staff phone). Anything that is not a stage means the overview. */
const STAGE_IDS: readonly StageId[] = ['enter', 'browse', 'fit', 'pay', 'staff']
const DEFAULT_STAGE: StageId | null = STAGE_IDS.find((id) => id === params.get('stage')) ?? null

interface Live { main: Sim | null; shadow: Sim | null; mainSnap: Snapshot; shadowSnap: Snapshot; lastUiPush: number }

/**
 * Staff answer their own phones (accept after a few seconds, mark ready on arrival) unless the user is on the
 * staff stage, where the phone on screen is theirs to answer. So a dispatch never waits on a tap nobody knows about.
 */
const staffAnswer = (stage: StageId | null): boolean => stage !== 'staff'

function makeLive(seed: number, autopilot: boolean, link: LinkProfileId, spillThreshold: number, stage: StageId | null): Live {
  if (useFixture) {
    const snap = fixtureSnapshot()
    return { main: null, shadow: null, mainSnap: snap, shadowSnap: snap, lastUiPush: 0 }
  }
  const main = createSim({ seed, policy: autopilot ? 'omniflow' : 'manual', link, spillThreshold, standInPhones: staffAnswer(stage) })
  const shadow = createSim({ seed, policy: 'baseline', link, spillThreshold })
  return { main, shadow, mainSnap: main.snapshot(), shadowSnap: shadow.snapshot(), lastUiPush: 0 }
}

/** The first run of a page load can open part-way through: both stores catch up with the engine deciding, as seek does. Reset starts at zero. */
function openAt(l: Live, timeS: number, autopilot: boolean): void {
  if (!l.main || !l.shadow || timeS <= 0) return
  const to = Math.min(timeS, l.main.config.durationS)
  l.main.setPolicy('omniflow')
  l.main.runTo(to)
  l.shadow.runTo(to)
  l.main.setPolicy(autopilot ? 'omniflow' : 'manual')
  l.mainSnap = l.main.snapshot()
  l.shadowSnap = l.shadow.snapshot()
}

let live: Live | null = null
function ensureLive(): Live {
  if (!live) {
    const s = useApp.getState()
    live = makeLive(s.seed, s.autopilot, s.link, s.spillThreshold, s.stage)
    openAt(live, START_AT_S, s.autopilot)
  }
  return live
}

/** Latest snapshot for an arm. Safe to call every frame; does not trigger React renders. */
export function liveSnapshot(arm: Arm): Snapshot {
  const l = ensureLive()
  return arm === 'main' ? l.mainSnap : l.shadowSnap
}

export interface AppState {
  fixture: boolean
  seed: number
  snap: Snapshot
  shadowSnap: Snapshot
  playing: boolean
  speed: number
  /** When on, the engine decides and dispatches by itself. When off, alerts wait for the manager. */
  autopilot: boolean
  /** Side-by-side view of the same-seed baseline store and the OmniFlow store. */
  compare: boolean
  stage: StageId | null
  theme: Theme
  link: LinkProfileId
  spillThreshold: number
  monteCarlo: MonteCarloResult | null
  monteCarloProgress: number
  /** Set by the still-capture harness: a named camera and interface preset. Freezes ambient motion. */
  shot: string | null
  heatOn: boolean
  panel: Panel
  /** False until the visitor presses play on the landing panel. */
  started: boolean

  setPlaying: (playing: boolean) => void
  setSpeed: (speed: number) => void
  setAutopilot: (on: boolean) => void
  setCompare: (on: boolean) => void
  setStage: (stage: StageId | null) => void
  setTheme: (theme: Theme) => void
  setLink: (profile: LinkProfileId) => void
  dropLink: (seconds: number) => void
  setSpillThreshold: (people: number) => void
  setHeatOn: (on: boolean) => void
  setPanel: (panel: Panel) => void
  setStarted: (started: boolean) => void
  setShot: (shot: string | null) => void
  decide: (incidentId: string, decision: Decision, action?: ActionId) => void
  staffReply: (incidentId: string, reply: StaffReply) => void
  /** Back to the start of the scenario with the same seed. */
  reset: () => void
  /** Jump to a simulated time. Going backwards replays from the start with the engine deciding. */
  seek: (timeS: number) => void
  runMonteCarlo: () => void
  /** Called once per rendered frame with the real elapsed seconds. */
  advance: (wallDtS: number) => void
}

export const useApp = create<AppState>((set, get) => {
  const pushUi = (): void => {
    const l = ensureLive()
    l.lastUiPush = performance.now()
    set({ snap: l.mainSnap, shadowSnap: l.shadowSnap })
  }
  const refresh = (): void => {
    const l = ensureLive()
    if (l.main) l.mainSnap = l.main.snapshot()
    if (l.shadow) l.shadowSnap = l.shadow.snapshot()
    pushUi()
  }
  const rebuild = (): Live => {
    const s = get()
    live = makeLive(s.seed, s.autopilot, s.link, s.spillThreshold, s.stage)
    return live
  }
  const initial = useFixture ? fixtureSnapshot() : null

  return {
    fixture: useFixture,
    seed: DEFAULT_SEED,
    // Placeholder until the first advance(); components must tolerate the fixture shape.
    snap: initial ?? fixtureSnapshot(),
    shadowSnap: initial ?? fixtureSnapshot(),
    playing: !useFixture && (params.has('shot') || params.has('autostart')),
    speed: 10,
    autopilot: DEFAULT_AUTOPILOT,
    compare: false,
    stage: DEFAULT_STAGE,
    theme: 'cny',
    link: '5g',
    spillThreshold: DEFAULT_SPILL_THRESHOLD,
    monteCarlo: null,
    monteCarloProgress: 0,
    shot: null,
    heatOn: true,
    panel: null,
    started: useFixture || params.has('shot') || params.has('autostart'),

    setPlaying: (playing) => set({ playing }),
    setSpeed: (speed) => set({ speed }),
    setAutopilot: (on) => {
      ensureLive().main?.setPolicy(on ? 'omniflow' : 'manual')
      set({ autopilot: on })
    },
    setCompare: (on) => set({ compare: on }),
    setStage: (stage) => {
      ensureLive().main?.setStandInPhones(staffAnswer(stage))
      set({ stage })
    },
    setTheme: (theme) => set({ theme }),
    setLink: (profile) => {
      const l = ensureLive()
      l.main?.setLink(profile)
      l.shadow?.setLink(profile)
      set({ link: profile })
      refresh()
    },
    dropLink: (seconds) => {
      ensureLive().main?.dropLink(seconds)
    },
    setSpillThreshold: (people) => {
      const l = ensureLive()
      l.main?.setSpillThreshold(people)
      l.shadow?.setSpillThreshold(people)
      set({ spillThreshold: people })
    },
    setHeatOn: (on) => set({ heatOn: on }),
    setPanel: (panel) => set({ panel }),
    setStarted: (started) => set({ started, playing: started }),
    setShot: (shot) => set({ shot }),
    decide: (incidentId, decision, action) => {
      ensureLive().main?.decide(incidentId, decision, action)
      refresh()
    },
    staffReply: (incidentId, reply) => {
      ensureLive().main?.staffReply(incidentId, reply)
      refresh()
    },
    reset: () => {
      rebuild()
      refresh()
      set({ playing: !useFixture && get().started })
    },
    seek: (timeS) => {
      let l = ensureLive()
      if (!l.main || !l.shadow) return
      if (timeS < l.main.timeS) {
        l = rebuild()
        l.main?.setPolicy('omniflow')
      }
      l.main?.runTo(timeS)
      l.shadow?.runTo(timeS)
      l.main?.setPolicy(get().autopilot ? 'omniflow' : 'manual')
      refresh()
    },
    runMonteCarlo: () => {
      if (useFixture || get().monteCarloProgress > 0) return
      set({ monteCarloProgress: 0.01 })
      runMonteCarloInBackground(MONTE_CARLO_SEEDS, (done, total) => set({ monteCarloProgress: Math.max(0.01, done / total) }))
        .then((result) => set({ monteCarlo: result, monteCarloProgress: 1 }))
        .catch((error: unknown) => {
          // Back to idle so the button can be pressed again; the failure itself goes to the page's error handlers.
          set({ monteCarloProgress: 0 })
          reportError(error)
        })
    },
    advance: (wallDtS) => {
      const l = ensureLive()
      const s = get()
      if (l.main && l.shadow && s.playing && l.main.timeS < l.main.config.durationS) {
        // Never past the end: step() runs whole engine steps no later than timeS + dt, so the run stops at durationS as runTo does.
        const dt = Math.min(wallDtS * s.speed, MAX_SIM_STEP_PER_FRAME_S, l.main.config.durationS - l.main.timeS)
        l.main.step(dt)
        l.shadow.step(dt)
        l.mainSnap = l.main.snapshot()
        l.shadowSnap = l.shadow.snapshot()
      }
      if (performance.now() - l.lastUiPush > UI_REFRESH_MS) pushUi()
    },
  }
})
