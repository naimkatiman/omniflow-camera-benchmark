import { describe, expect, it } from 'vitest'
import { createStoreSim } from './sim'
import type { Incident } from './types'

function run(decideDelayS?: number, durationS = 1800): { incidents: readonly Incident[]; metrics: unknown } {
  const sim = createStoreSim(decideDelayS === undefined ? { seed: 7, policy: 'omniflow', durationS } : { seed: 7, policy: 'omniflow', durationS, decideDelayS })
  sim.runTo(durationS)
  const end = sim.snapshot()
  return { incidents: end.incidents, metrics: end.metrics }
}

/** Seconds from an alert being raised to the stand-in manager's decision on it, for every alert that got one. */
function waits(incidents: readonly Incident[]): number[] {
  return incidents.filter((i) => i.decidedAtS !== null).map((i) => (i.decidedAtS as number) - i.raisedAtS)
}

describe('a manager who acts late', () => {
  it('does not change a run that does not ask for it', () => {
    expect(run(0, 600).metrics).toEqual(run(undefined, 600).metrics)
  })

  it('holds every decision of the stand-in manager back by the delay', () => {
    const prompt = waits(run().incidents)
    const late = waits(run(120).incidents)
    expect(prompt.length).toBeGreaterThan(0)
    expect(Math.min(...prompt)).toBeLessThan(30)
    expect(late.length).toBeGreaterThan(0)
    expect(Math.min(...late)).toBeGreaterThanOrEqual(120)
  })
})
