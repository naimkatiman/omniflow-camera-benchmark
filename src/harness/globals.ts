/** What the harness publishes on window for the capture scripts (scripts/capture-stills.mjs, scripts/smoke.mjs). */
import type { useApp } from '../state/store'
import type { PerfSample } from './perf'

export interface ShotReport {
  /** The id asked for in the URL, even when it names no known shot. */
  id: string
  timeS: number
  /** True only when the store reached the state the shot exists to show and the final check held. */
  reached: boolean
  note: string
  wordBudget: number
}

declare global {
  interface Window {
    __app?: typeof useApp
    __ready?: boolean
    __shot?: ShotReport
    __perf?: PerfSample
    /** Shared with the error boundaries in App.tsx: anything here fails the still. */
    __errors?: string[]
    /** Bumped on every harness start, so a run superseded by a hot reload stops driving the store. */
    __harnessRun?: number
  }
}

export function pushPageError(message: string): void {
  window.__errors = [...(window.__errors ?? []), message]
}
