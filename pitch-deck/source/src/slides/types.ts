// What a slide renderer gets from the deck and gives back.

import type { AnchorName, ScreenPoint } from '../contracts'
import type { DeckEnv } from '../deck/env'

export interface StageView {
  /** Viewport point of an anchor, or null when the live stage is not drawing (fallback still, print, grid). */
  project(anchor: AnchorName): ScreenPoint | null
  /** Follow the camera. Returns an unsubscribe function. */
  onFrame(listener: () => void): () => void
}

export interface SlideContext {
  env: DeckEnv
  /** live: the presenting deck. static: print pages and grid thumbnails (last step, no stage, no playback). */
  mode: 'live' | 'static'
  /** Nothing animates: still capture, print, reduced motion, thumbnails. */
  calm: boolean
  /** Motion files (Lottie, video) may be loaded. */
  motion: boolean
  stage: StageView
}

export interface SlideView {
  /** Full-viewport layer: the 16:9 frame and the floating layer for gauges. */
  root: HTMLElement
  /** Show a step. `immediate` lands on the end state with no transition or playback. */
  setStep(step: number, immediate: boolean): void
  /** The stage became ready or failed: re-place anything that follows it. */
  onStageChange(): void
  /** Recompute positions after a resize. */
  layout(): void
  dispose(): void
}
