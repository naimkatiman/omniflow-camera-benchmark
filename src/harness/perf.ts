/** Frame pacing sample for the perf gate: real requestAnimationFrame intervals, nothing derived. */

export interface PerfSample {
  frames: number
  meanFrameMs: number
  p95FrameMs: number
}

export function summarise(intervalsMs: readonly number[]): PerfSample {
  if (intervalsMs.length === 0) return { frames: 0, meanFrameMs: 0, p95FrameMs: 0 }
  const sorted = [...intervalsMs].sort((a, b) => a - b)
  const total = sorted.reduce((sum, ms) => sum + ms, 0)
  // Nearest-rank percentile: the frame time that 95 percent of frames were at or under.
  const rank = Math.max(1, Math.ceil(sorted.length * 0.95))
  return { frames: sorted.length, meanFrameMs: total / sorted.length, p95FrameMs: sorted[rank - 1] }
}

export function samplePerf(durationMs: number): Promise<PerfSample> {
  return new Promise((resolve) => {
    const intervals: number[] = []
    let first = 0
    let previous = 0
    let done = false
    const finish = (): void => {
      if (done) return
      done = true
      resolve(summarise(intervals))
    }
    const tick = (now: number): void => {
      if (done) return
      if (previous === 0) {
        first = now
      } else {
        intervals.push(now - previous)
      }
      previous = now
      if (now - first >= durationMs) {
        finish()
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    // A tab that is not being painted never calls back. Report the few frames it got
    // (too few for the gate) instead of leaving the capture script waiting.
    setTimeout(finish, durationMs * 2)
  })
}
