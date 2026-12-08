/**
 * Capture harness. Mounted by App.tsx outside the Canvas and invisible in
 * normal use. It turns the URL into a screen state and tells the capture
 * scripts when the frame is safe to take:
 *
 *   ?shot=S02          drive the store to that shot (see shots.ts), then set window.__ready
 *   ?shot=S01&perf=1   afterwards let the scene play and sample frame pacing into window.__perf
 *   ?debug=1           show a small readout of what the harness did
 *   (no shot)          set window.__ready once the first frames are on screen
 */
import { useEffect, useState, type ReactNode } from 'react'
import { useApp } from '../state/store'
import { color, font, radius } from '../theme/tokens'
import { pushPageError, type ShotReport } from './globals'
import { samplePerf, type PerfSample } from './perf'
import { runShot, Superseded, type Alive } from './runShot'
import { findShot } from './shots'
import { frames, resourcesQuiet, sleep } from './timing'

const query = new URLSearchParams(window.location.search)
const SHOT_PARAM = query.get('shot')
const PERF = query.get('perf') === '1'
const DEBUG = query.get('debug') === '1'

const FIRST_FRAMES = 3
const SETTLE_FRAMES = 8
/** Covers the interface's longest ease-in (420 ms) and the last number tick. */
const SETTLE_MS = 600
const RESOURCE_QUIET_MS = 500
const RESOURCE_LIMIT_MS = 10_000
const PERF_SPEED = 10
const PERF_SAMPLE_MS = 6000

// Published at import so scripts can reach the store even if the harness never finishes.
window.__app = useApp

interface HarnessStatus {
  report: ShotReport | null
  perf: PerfSample | null
  ready: boolean
}

async function settle(): Promise<void> {
  await document.fonts.ready
  await resourcesQuiet(RESOURCE_QUIET_MS, RESOURCE_LIMIT_MS)
  await frames(SETTLE_FRAMES)
  await sleep(SETTLE_MS)
  await frames(2)
}

/**
 * The perf gate is about the product a visitor sees, so the sample is taken
 * with the shot preset released (ambient motion and the live camera running)
 * and the scenario playing on from the shot's state at ten times speed.
 */
async function measurePerf(): Promise<PerfSample> {
  const app = useApp.getState()
  app.setShot(null)
  app.setSpeed(PERF_SPEED)
  app.setPlaying(true)
  await frames(2)
  const sample = await samplePerf(PERF_SAMPLE_MS)
  useApp.getState().setPlaying(false)
  return sample
}

async function drive(onStatus: (status: HarnessStatus) => void): Promise<void> {
  const run = (window.__harnessRun ?? 0) + 1
  window.__harnessRun = run
  const alive: Alive = () => window.__harnessRun === run
  window.__ready = false

  if (SHOT_PARAM === null) {
    await document.fonts.ready
    await frames(FIRST_FRAMES)
    if (!alive()) return
    window.__ready = true
    onStatus({ report: null, perf: null, ready: true })
    return
  }

  const shot = findShot(SHOT_PARAM)
  let report: ShotReport
  if (shot) {
    report = await runShot(shot, alive)
  } else {
    pushPageError(`harness: unknown shot ${SHOT_PARAM}`)
    report = { id: SHOT_PARAM, timeS: 0, reached: false, note: 'unknown shot', wordBudget: 0 }
  }
  onStatus({ report, perf: null, ready: false })
  await settle()
  if (!alive()) return
  window.__shot = report
  window.__ready = true
  onStatus({ report, perf: null, ready: true })

  if (PERF) {
    const perf = await measurePerf()
    if (!alive()) return
    window.__perf = perf
    onStatus({ report, perf, ready: true })
  }
}

// Module level, not a ref: StrictMode mounts effects twice in development and one page load must drive the store once.
let begun = false

function begin(onStatus: (status: HarnessStatus) => void): void {
  if (begun) return
  begun = true
  drive(onStatus).catch((error: unknown) => {
    if (error instanceof Superseded) return
    const message = error instanceof Error ? error.message : String(error)
    pushPageError(`harness: ${message}`)
    // Still report ready: the capture script then records the failure instead of timing out blind.
    if (SHOT_PARAM !== null) {
      const id = findShot(SHOT_PARAM)?.id ?? SHOT_PARAM
      window.__shot = { id, timeS: useApp.getState().snap.timeS, reached: false, note: `harness failed: ${message}`, wordBudget: 0 }
    }
    window.__ready = true
  })
}

interface DebugReadoutProps {
  status: HarnessStatus
}

function DebugReadout({ status }: DebugReadoutProps): ReactNode {
  const timeS = useApp((s) => s.snap.timeS)
  const { report, perf, ready } = status
  const parts = [
    report ? report.id : 'no shot',
    `${Math.round(timeS)} s`,
    ready ? 'ready' : 'working',
    report ? (report.reached ? 'reached' : 'not reached') : null,
    report?.note ?? null,
    perf ? `${perf.frames} frames, p95 ${perf.p95FrameMs.toFixed(1)} ms` : null,
  ].filter((part): part is string => part !== null && part !== '')
  return (
    <div
      style={{
        position: 'fixed',
        left: 12,
        top: 12,
        zIndex: 1000,
        maxWidth: 520,
        padding: '6px 10px',
        background: color.card,
        border: `1px solid ${color.line}`,
        borderRadius: radius.chip,
        color: color.inkSoft,
        fontFamily: font.family,
        fontSize: 12,
        fontWeight: 600,
        fontVariantNumeric: 'tabular-nums',
        pointerEvents: 'none',
      }}
    >
      {parts.join(' · ')}
    </div>
  )
}

export function Harness(): ReactNode {
  const [status, setStatus] = useState<HarnessStatus>({ report: null, perf: null, ready: false })
  useEffect(() => begin(setStatus), [])
  return DEBUG ? <DebugReadout status={status} /> : null
}
