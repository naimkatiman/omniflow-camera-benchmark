/**
 * Drives the store to a shot's state. The simulation is stepped through the
 * store's own seek(), one simulated second at a time, so the reach predicate
 * sees every second and the call sequence (and with it the frame) is the same
 * on every capture of a seed.
 */
import { useApp } from '../state/store'
import type { Snapshot } from '../sim/types'
import { pushPageError, type ShotReport } from './globals'
import type { ShotDef, ShotStep } from './shots'
import { sleep, yieldToPage } from './timing'

const CHUNK_S = 1
/** Work this long, then let the page paint and answer the capture script. */
const SLICE_MS = 12
const MONTE_CARLO_LIMIT_MS = 180_000
const MONTE_CARLO_POLL_MS = 100

/** Thrown when a newer harness run has taken over the store (hot reload). */
export class Superseded extends Error {}

export type Alive = () => boolean

const app = useApp.getState

/**
 * Steps forward to targetS. With `until`, stops at the first second where it
 * holds and returns whether it did. Never seeks backwards: the store would
 * replay from the start with the engine deciding, which a manual shot must not get.
 */
async function advanceTo(targetS: number, alive: Alive, until?: (snap: Snapshot) => boolean): Promise<boolean> {
  if (until?.(app().snap)) return true
  const endS = Math.min(targetS, app().snap.durationS)
  let t = app().snap.timeS
  let sliceStart = performance.now()
  while (t < endS) {
    t = Math.min(endS, t + CHUNK_S)
    app().seek(t)
    if (until?.(app().snap)) return true
    if (performance.now() - sliceStart > SLICE_MS) {
      await yieldToPage()
      if (!alive()) throw new Superseded()
      sliceStart = performance.now()
    }
  }
  return until === undefined
}

/** The store runs the 30 seeds in one deferred task and reports only through its state, so this polls it. */
async function waitForMonteCarlo(alive: Alive): Promise<string | null> {
  const failure: { message: string | null } = { message: null }
  const onError = (event: ErrorEvent): void => {
    failure.message = event.message
  }
  window.addEventListener('error', onError)
  try {
    app().runMonteCarlo()
    const started = performance.now()
    while (app().monteCarlo === null) {
      if (failure.message !== null) return `30 seed comparison failed: ${failure.message}`
      if (performance.now() - started > MONTE_CARLO_LIMIT_MS) return '30 seed comparison did not finish in time'
      await sleep(MONTE_CARLO_POLL_MS)
      if (!alive()) throw new Superseded()
    }
    return null
  } finally {
    window.removeEventListener('error', onError)
  }
}

/** Returns what went wrong, or null. */
async function performStep(step: ShotStep, alive: Alive): Promise<string | null> {
  switch (step.kind) {
    case 'run':
      await advanceTo(app().snap.timeS + step.seconds, alive)
      return null
    case 'decide': {
      const incident = app().snap.incidents.find((i) => i.stage === step.stage && i.status === 'new')
      if (!incident) return `no new ${step.stage} incident to decide`
      app().decide(incident.id, step.decision, step.action)
      return null
    }
    case 'dropLink':
      app().dropLink(step.seconds)
      return null
    case 'monteCarlo':
      return waitForMonteCarlo(alive)
  }
}

async function driveEngine(shot: ShotDef, alive: Alive): Promise<string[]> {
  const problems: string[] = []
  app().setAutopilot(shot.settings.autopilot)
  app().setLink(shot.settings.link)
  // The frame loop may already have stepped the engine by an uneven amount while this
  // module was loading. Starting over is what makes the frame repeatable. reset() turns
  // playing back on, so it is switched off again before the next frame can step.
  app().reset()
  app().setPlaying(false)

  const hit = await advanceTo(shot.reachLimitS, alive, shot.reach)
  if (!hit) problems.push(`state not reached by ${shot.reachLimitS} s`)
  // Steps still run when the state was missed: the still is flagged either way, and it
  // then shows as much of the intended state as the engine could give.
  for (const step of shot.steps) {
    const wrong = await performStep(step, alive)
    if (wrong) problems.push(wrong)
  }
  const wrong = shot.check(app().snap)
  if (wrong) problems.push(wrong)
  return problems
}

export async function runShot(shot: ShotDef, alive: Alive): Promise<ShotReport> {
  // First of all, stop the frame loop from stepping the engine underneath the run.
  app().setPlaying(false)
  app().setShot(shot.id)
  app().setStage(null)
  app().setPanel(null)
  app().setCompare(shot.settings.compare)

  const notes: string[] = []
  let reached = false
  if (app().fixture) {
    // No engine behind the fixture: the run is skipped and the predicate is read off the hand-made snapshot.
    const snap = app().snap
    reached = shot.reach(snap) && shot.check(snap) === null
    notes.push('fixture, run skipped')
  } else {
    try {
      const problems = await driveEngine(shot, alive)
      reached = problems.length === 0
      notes.push(...(reached ? [`state reached, frame at ${Math.round(app().snap.timeS)} s`] : problems))
    } catch (error) {
      if (error instanceof Superseded) throw error
      const message = error instanceof Error ? error.message : String(error)
      notes.push(`run failed: ${message}`)
      // A shot that could not be driven is not a valid still: fail it, do not just annotate it.
      pushPageError(`harness ${shot.id}: ${message}`)
    }
  }

  // The interface state goes on even after a failure, so the frame still shows which shot it was meant to be.
  app().setPlaying(false)
  app().setStage(shot.ui.stage)
  app().setPanel(shot.ui.panel)
  app().setCompare(shot.ui.compare)

  return { id: shot.id, timeS: app().snap.timeS, reached, note: notes.join('; '), wordBudget: shot.wordBudget }
}
