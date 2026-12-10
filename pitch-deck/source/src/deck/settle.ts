// Tracks everything that is still arriving or moving, so capture mode knows when a slide is finished.

let pending = 0
const probes = new Set<() => boolean>()

/** Count a load or an animation as pending until the promise settles either way. */
export function track<T>(work: Promise<T>): Promise<T> {
  pending += 1
  const done = (): void => {
    pending -= 1
  }
  work.then(done, done)
  return work
}

/** Register a live check (for example "is the stage still gliding"). Returns an unsubscribe function. */
export function addSettleProbe(probe: () => boolean): () => void {
  probes.add(probe)
  return () => probes.delete(probe)
}

export function isSettled(): boolean {
  if (pending > 0) return false
  for (const probe of probes) {
    try {
      if (!probe()) return false
    } catch {
      // A broken probe must never hold a capture forever.
    }
  }
  return true
}

/** Resolves when nothing is pending and every probe agrees, polled once a frame. Gives up after the timeout. */
export function whenSettled(timeoutMs = 20000): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now()
    let stableFrames = 0
    const check = (): void => {
      if (isSettled()) {
        stableFrames += 1
        // Two settled frames in a row: the first lets layout and paint catch up with the last change.
        if (stableFrames >= 2) return resolve()
      } else {
        stableFrames = 0
      }
      if (performance.now() - started > timeoutMs) return resolve()
      requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
}

/** A promise that resolves after the given time, counted as pending work. */
export function trackedDelay(ms: number): Promise<void> {
  return track(new Promise<void>((resolve) => window.setTimeout(resolve, ms)))
}
