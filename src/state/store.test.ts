import { afterEach, describe, expect, it, vi } from 'vitest'
import { runComparison } from '../sim'

/** The store reads the address once, when its module loads, so each case loads a fresh copy behind its own address. */
async function loadStore(search: string): Promise<typeof import('./store')> {
  vi.resetModules()
  vi.stubGlobal('window', { location: { search } })
  return import('./store')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('advance', () => {
  it('stops both stores at the end of the run, with the figures of the full engine run', async () => {
    const { useApp, liveSnapshot } = await loadStore('?seed=7')
    const app = useApp.getState()
    app.setAutopilot(true)
    app.reset() // rebuilt with autopilot on, so the main store runs the OmniFlow policy from the first second
    app.setSpeed(60)
    app.setPlaying(true)
    // Uneven frames, as a browser gives them: at 60x each one asks for somewhat under the 2 s cap.
    const frames = [1 / 30, 1 / 32, 1 / 29, 1 / 31]
    for (let i = 0, last = -1; liveSnapshot('main').timeS !== last; i++) {
      last = liveSnapshot('main').timeS
      useApp.getState().advance(frames[i % frames.length])
    }
    const main = liveSnapshot('main')
    const shadow = liveSnapshot('shadow')
    expect(main.timeS).toBe(main.durationS)
    expect(shadow.timeS).toBe(shadow.durationS)
    const engine = runComparison(7)
    expect(main.metrics).toEqual(engine.omniflow.metrics)
    expect(shadow.metrics).toEqual(engine.baseline.metrics)
  })
})

describe('address', () => {
  it('opens on autopilot, running the OmniFlow policy, with ?autopilot=1', async () => {
    const { useApp, liveSnapshot } = await loadStore('?autopilot=1&autostart=1')
    const s = useApp.getState()
    expect(s.autopilot).toBe(true)
    expect(s.started).toBe(true)
    expect(s.playing).toBe(true)
    expect(liveSnapshot('main').policy).toBe('omniflow')
    expect(liveSnapshot('shadow').policy).toBe('baseline')
  })

  it('opens part-way through the recorded run with ?at=, and still ends on the full run\'s figures', async () => {
    const { useApp, liveSnapshot } = await loadStore('?autopilot=1&autostart=1&at=1040')
    expect(liveSnapshot('main').timeS).toBe(1040)
    expect(liveSnapshot('shadow').timeS).toBe(1040)
    expect(liveSnapshot('main').policy).toBe('omniflow')
    useApp.getState().setSpeed(60)
    for (let last = -1; liveSnapshot('main').timeS !== last;) {
      last = liveSnapshot('main').timeS
      useApp.getState().advance(1 / 30)
    }
    const engine = runComparison(7)
    expect(liveSnapshot('main').metrics).toEqual(engine.omniflow.metrics)
    expect(liveSnapshot('shadow').metrics).toEqual(engine.baseline.metrics)
    // Reset means the start of the run, not the address's moment.
    useApp.getState().reset()
    expect(liveSnapshot('main').timeS).toBe(0)
  })

  it('ignores an ?at= that is not a time and caps one past the end', async () => {
    const odd = await loadStore('?at=soon')
    expect(odd.liveSnapshot('main').timeS).toBe(0)
    const late = await loadStore('?at=99999')
    expect(late.liveSnapshot('main').timeS).toBe(late.liveSnapshot('main').durationS)
  })

  it('opens on the staff phone with ?stage=staff, and still ends on the full run\'s figures', async () => {
    const { useApp, liveSnapshot } = await loadStore('?autopilot=1&autostart=1&at=1037&stage=staff')
    expect(useApp.getState().stage).toBe('staff')
    expect(liveSnapshot('main').timeS).toBe(1037)
    useApp.getState().setSpeed(60)
    for (let last = -1; liveSnapshot('main').timeS !== last;) {
      last = liveSnapshot('main').timeS
      useApp.getState().advance(1 / 30)
    }
    // On autopilot the simulated staff answer their own phones, so the phone on screen changes nothing in the run.
    const engine = runComparison(7)
    expect(liveSnapshot('main').metrics).toEqual(engine.omniflow.metrics)
    expect(liveSnapshot('shadow').metrics).toEqual(engine.baseline.metrics)
  })

  it('ignores a ?stage= that is not a stage', async () => {
    const { useApp } = await loadStore('?stage=roof')
    expect(useApp.getState().stage).toBe(null)
  })

  it('opens on manual, not started, with no address options', async () => {
    const { useApp, liveSnapshot } = await loadStore('')
    const s = useApp.getState()
    expect(s.autopilot).toBe(false)
    expect(s.started).toBe(false)
    expect(s.playing).toBe(false)
    expect(liveSnapshot('main').policy).toBe('manual')
  })
})
