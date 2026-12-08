/**
 * The shot runner against a toy store. The real engine is exercised by
 * src/sim/acceptance.test.ts; this checks only what the harness adds: that it
 * steps forward second by second, stops where the recipe says, performs the
 * recipe's actions in order, and reports honestly when the state is missed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Incident, Snapshot, StaffTaskState } from '../sim/types'

interface ToyWorld {
  fixture: boolean
  engineMissing: boolean
  /** Simulated second at which the pay incident is raised. */
  payAtS: number
  /** What the toy engine does to the assigned staff member after a dispatch. */
  staffAfterDispatch: StaffTaskState
  /** Real milliseconds one seek takes, so a test can make the runner yield to the page. */
  seekCostMs: number
  t: number
  autopilot: boolean
  incident: Incident['status'] | null
  chosen: string | null
  linkDownUntil: number
  monteCarlo: object | null
  calls: string[]
  ui: { playing: boolean; shot: string | null; stage: string | null; panel: string | null; compare: boolean }
}

const toy = vi.hoisted(() => {
  const world: { current: ToyWorld | null } = { current: null }
  return { world }
})

function w(): ToyWorld {
  if (!toy.world.current) throw new Error('toy world not set')
  return toy.world.current
}

function snapshot(): Snapshot {
  const s = w()
  const dispatched = s.incident === 'dispatched'
  const down = s.t < s.linkDownUntil
  const partial = {
    timeS: s.t,
    durationS: 1800,
    incidents: s.incident ? [{ id: 'inc-1', stage: 'pay', rule: 'queue_in_walkway_10s', status: s.incident, chosen: s.chosen }] : [],
    staff: dispatched ? [{ id: 'S1', incidentId: 'inc-1', taskState: s.staffAfterDispatch, route: [[1, 1], [2, 2]] }] : [],
    sign: { active: s.autopilot && s.t >= 200 },
    zones: { A: { quality: down ? 'lost' : 'good' }, B: { count: Math.floor(s.t / 20), quality: 'good' } },
    fitting: { attendant: s.autopilot && s.t >= 300 },
    checkout: { queue: Math.floor(s.t / 30) },
    store: { inside: Math.floor(s.t / 5), inPerMin: 12, outPerMin: 5 },
    link: { down },
  }
  return partial as unknown as Snapshot
}

function engine(name: string): void {
  if (w().engineMissing) throw new Error('engine not built yet')
  w().calls.push(name)
}

vi.mock('../state/store', () => {
  const state = {
    get fixture(): boolean { return w().fixture },
    get snap(): Snapshot { return snapshot() },
    get monteCarlo(): object | null { return w().monteCarlo },
    setPlaying: (on: boolean): void => { w().ui.playing = on },
    setShot: (shot: string | null): void => { w().ui.shot = shot },
    setStage: (stage: string | null): void => { w().ui.stage = stage },
    setPanel: (panel: string | null): void => { w().ui.panel = panel },
    setCompare: (on: boolean): void => { w().ui.compare = on },
    setAutopilot: (on: boolean): void => { engine(`autopilot ${on}`); w().autopilot = on },
    setLink: (profile: string): void => engine(`link ${profile}`),
    reset: (): void => {
      engine('reset')
      w().t = 0
      w().incident = null
      // The real store resumes play on reset; the runner has to switch it off again.
      w().ui.playing = true
    },
    seek: (timeS: number): void => {
      const s = w()
      if (timeS < s.t) throw new Error(`seek went backwards from ${s.t} to ${timeS}`)
      if (s.ui.playing) throw new Error('seek while the frame loop is playing')
      s.calls.push(`seek ${timeS}`)
      const until = performance.now() + s.seekCostMs
      while (performance.now() < until) { /* spin: stands in for engine work */ }
      s.t = timeS
      if (s.incident === null && s.t >= s.payAtS) s.incident = 'new'
    },
    decide: (id: string, decision: string, action?: string): void => {
      w().calls.push(`decide ${id} ${decision} ${action} at ${w().t}`)
      w().incident = 'dispatched'
      w().chosen = action ?? null
    },
    dropLink: (seconds: number): void => {
      w().calls.push(`dropLink ${seconds} at ${w().t}`)
      w().linkDownUntil = w().t + seconds
    },
    runMonteCarlo: (): void => {
      w().calls.push(`monteCarlo at ${w().t}`)
      setTimeout(() => { w().monteCarlo = {} }, 20)
    },
  }
  return { useApp: { getState: () => state } }
})

const { runShot, Superseded } = await import('./runShot')
const { SHOTS, findShot } = await import('./shots')

const alive = (): boolean => true
const errors = (): string[] => (globalThis as unknown as { window: { __errors?: string[] } }).window.__errors ?? []
const seeks = (): number[] => w().calls.filter((c) => c.startsWith('seek ')).map((c) => Number(c.slice(5)))

function shot(id: string): (typeof SHOTS)[number] {
  const found = findShot(id)
  if (!found) throw new Error(`no shot ${id}`)
  return found
}

beforeEach(() => {
  toy.world.current = {
    fixture: false, engineMissing: false, payAtS: 100, staffAfterDispatch: 'assigned', seekCostMs: 0,
    t: 37.5, autopilot: false, incident: null, chosen: null, linkDownUntil: -1, monteCarlo: null, calls: [],
    ui: { playing: true, shot: null, stage: 'browse', panel: 'model', compare: true },
  }
  vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined })
})

describe('shot table', () => {
  it('holds the eight shots with the budgets of cook/SHOTS.md', () => {
    expect(SHOTS.map((s) => s.id)).toEqual(['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08'])
    expect(SHOTS.map((s) => s.wordBudget)).toEqual([30, 60, 40, 40, 50, 50, 45, 40])
  })
  it('finds a shot whatever the case of the id, and nothing for an unknown one', () => {
    expect(findShot('s04')?.name).toBe('fit')
    expect(findShot('S99')).toBeNull()
    expect(findShot(null)).toBeNull()
  })
})

describe('runShot', () => {
  it('restarts the scenario, steps one second at a time and stops where the state is reached', async () => {
    const report = await runShot(shot('S01'), alive)
    expect(w().calls.slice(0, 3)).toEqual(['autopilot false', 'link 5g', 'reset'])
    expect(seeks()).toEqual(Array.from({ length: 100 }, (_, i) => i + 1))
    expect(report).toMatchObject({ id: 'S01', timeS: 100, reached: true, wordBudget: 30 })
    expect(w().ui).toEqual({ playing: false, shot: 'S01', stage: null, panel: null, compare: false })
    expect(errors()).toEqual([])
  })

  it('sets the stage of the shot after the run', async () => {
    await runShot(shot('S02'), alive)
    expect(w().ui.stage).toBe('pay')
  })

  it('S05 waits, dispatches counter 3 and frames the task three seconds later', async () => {
    const report = await runShot(shot('S05'), alive)
    expect(w().calls).toContain('decide inc-1 dispatch open_counter_3 at 130')
    expect(report).toMatchObject({ timeS: 133, reached: true })
    expect(w().ui.stage).toBe('staff')
  })

  it('reports the shot as not reached when the end state is not the one intended', async () => {
    w().staffAfterDispatch = 'moving'
    const report = await runShot(shot('S05'), alive)
    expect(report.reached).toBe(false)
    expect(report.note).toBe('staff task state is moving')
  })

  it('gives up at the time limit and says so', async () => {
    w().payAtS = Infinity
    const report = await runShot(shot('S01'), alive)
    expect(report).toMatchObject({ timeS: 1500, reached: false })
    expect(report.note).toContain('state not reached by 1500 s')
    expect(errors()).toEqual([])
  })

  it('S03 and S04 run with the engine deciding', async () => {
    const browse = await runShot(shot('S03'), alive)
    expect(w().calls[0]).toBe('autopilot true')
    expect(browse).toMatchObject({ timeS: 240, reached: true })
    const fit = await runShot(shot('S04'), alive)
    expect(fit).toMatchObject({ timeS: 360, reached: true })
  })

  it('S07 drops the link once the queue has formed and frames it thirty seconds in', async () => {
    const report = await runShot(shot('S07'), alive)
    expect(w().calls).toContain('dropLink 120 at 150')
    expect(report).toMatchObject({ timeS: 180, reached: true })
    expect(w().ui.panel).toBe('link')
  })

  it('S06 runs to 1500 s, waits for the 30 seed comparison and keeps compare on', async () => {
    const report = await runShot(shot('S06'), alive)
    expect(w().calls).toContain('monteCarlo at 1500')
    expect(w().monteCarlo).not.toBeNull()
    expect(report).toMatchObject({ timeS: 1500, reached: true })
    expect(w().ui.compare).toBe(true)
  })

  it('S08 stops when the store holds 80 to 92 people and is still filling', async () => {
    const report = await runShot(shot('S08'), alive)
    expect(report).toMatchObject({ timeS: 400, reached: true })
    expect(w().ui.stage).toBe('enter')
  })

  it('in fixture mode skips the run and reads the predicate off the snapshot', async () => {
    w().fixture = true
    w().t = 756
    w().incident = 'new'
    const pay = await runShot(shot('S02'), alive)
    expect(w().calls).toEqual([])
    expect(pay).toMatchObject({ timeS: 756, reached: true, note: 'fixture, run skipped' })
    expect(w().ui).toMatchObject({ playing: false, shot: 'S02', stage: 'pay' })
    expect((await runShot(shot('S05'), alive)).reached).toBe(false)
  })

  it('fails the still when the engine cannot be driven, and still sets the interface state', async () => {
    w().engineMissing = true
    const report = await runShot(shot('S02'), alive)
    expect(report).toMatchObject({ reached: false, note: 'run failed: engine not built yet' })
    expect(errors()).toEqual(['harness S02: engine not built yet'])
    expect(w().ui).toMatchObject({ playing: false, stage: 'pay' })
  })

  it('stops driving the store once a newer run has taken over', async () => {
    w().payAtS = Infinity
    w().seekCostMs = 1
    await expect(runShot(shot('S01'), () => false)).rejects.toBeInstanceOf(Superseded)
    expect(w().t).toBeLessThan(1500)
  })
})
