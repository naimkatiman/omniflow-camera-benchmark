/** How long a figure takes to tick to a new value. */
export const TICK_MS = 320

/**
 * Each new value restarts the tick before its first frame, so on a screen that draws slower than the values arrive
 * (a weak GPU, a headless capture) the figure would never move and trail the clock. Once a whole tick has gone by
 * with no frame drawn, the figure jumps to the value in place of ticking to it.
 */
export function starved(waitingSinceMs: number | null, nowMs: number): boolean {
  return waitingSinceMs !== null && nowMs - waitingSinceMs >= TICK_MS
}
