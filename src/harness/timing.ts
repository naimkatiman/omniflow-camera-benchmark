/** Small waits used by the harness. Every one has an upper bound, so readiness can never hang on a tab that stopped painting. */

const FRAME_FALLBACK_MS = 250

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Hands the main thread back so the page can paint and answer the capture script between chunks of work. */
export function yieldToPage(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/** Resolves on the next animation frame, or after a short timer when the tab is not being painted. */
export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    const finish = (): void => {
      if (done) return
      done = true
      resolve()
    }
    requestAnimationFrame(finish)
    setTimeout(finish, FRAME_FALLBACK_MS)
  })
}

export async function frames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame()
}

/**
 * Waits until no new resource has started loading for quietMs. The scene and
 * the interface arrive as lazy chunks after this module, and nothing in the
 * shared contract says when they have mounted, so a quiet network is the
 * signal that there is nothing left to arrive.
 */
export async function resourcesQuiet(quietMs: number, limitMs: number): Promise<void> {
  const started = performance.now()
  let seen = performance.getEntriesByType('resource').length
  let lastChange = started
  while (performance.now() - started < limitMs) {
    await sleep(100)
    const now = performance.getEntriesByType('resource').length
    if (now !== seen) {
      seen = now
      lastChange = performance.now()
    } else if (performance.now() - lastChange >= quietMs) {
      return
    }
  }
}
