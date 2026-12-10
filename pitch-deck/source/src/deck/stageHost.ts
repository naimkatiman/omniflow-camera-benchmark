// Owns the full-bleed stage canvas behind every slide. When the 3D stage cannot start (no WebGL, model
// missing) it shows a still of the store for the cue's pose instead, and a paper veil where the cue asks.

import type { AnchorName, ScreenPoint, Stage, StageCue } from '../contracts'
import { createStage } from '../stage/index'
import { assetUrl, type DeckEnv } from './env'
import { loadImage } from './assets'
import { h } from '../ui/dom'

export type StageStatus = 'loading' | 'ready' | 'failed'

export class StageHost {
  readonly canvas: HTMLCanvasElement
  readonly el: HTMLElement
  status: StageStatus = 'loading'
  /** Resolves once the stage is ready or has failed; never rejects. */
  readonly settledStart: Promise<void>
  private stage: Stage | null = null
  private readonly still: HTMLImageElement
  private readonly veil: HTMLElement
  private stillPose = ''
  private lastCue: StageCue | null = null
  private readonly listeners = new Set<() => void>()

  constructor(
    parent: HTMLElement,
    private readonly env: DeckEnv,
    private readonly onStatus: (status: StageStatus) => void,
  ) {
    this.canvas = h('canvas', { class: 'stage__canvas', 'aria-hidden': 'true' })
    this.still = h('img', { class: 'stage__still', alt: '', decoding: 'sync' })
    this.still.hidden = true
    this.veil = h('div', { class: 'stage__veil' })
    this.el = h('div', { class: 'stage', 'aria-hidden': 'true' }, this.canvas, this.still, this.veil)
    // In the document before the stage starts, so it sizes its drawing buffer from the real canvas box.
    parent.appendChild(this.el)

    let ready: Promise<void>
    try {
      this.stage = createStage({ canvas: this.canvas, assetBase: env.assetBase, still: env.still, reducedMotion: env.reducedMotion })
      ready = this.stage.ready
    } catch (err) {
      ready = Promise.reject(err)
    }
    const timeout = new Promise<void>((_, reject) => window.setTimeout(() => reject(new Error('stage timed out')), 45000))
    this.settledStart = Promise.race([ready, timeout]).then(
      () => {
        this.status = 'ready'
        this.stage?.resize()
        this.stage?.onFrame(() => this.listeners.forEach((l) => l()))
        this.el.dataset.status = 'ready'
        this.onStatus('ready')
      },
      (err: unknown) => {
        console.info(`Stage unavailable, showing stills: ${err instanceof Error ? err.message : String(err)}`)
        this.status = 'failed'
        this.el.dataset.status = 'failed'
        try {
          this.stage?.dispose()
        } catch {
          // ignore
        }
        this.stage = null
        this.canvas.hidden = true
        if (this.lastCue) this.showStill(this.lastCue)
        this.onStatus('failed')
      },
    )
  }

  apply(cue: StageCue, immediate: boolean): void {
    this.lastCue = cue
    if (this.status === 'ready' && this.stage) this.stage.apply(cue, { immediate })
    else if (this.status === 'failed') this.showStill(cue)
    else if (this.stage) {
      try {
        this.stage.apply(cue, { immediate: true })
      } catch {
        // The stage may not accept cues before it is ready; the cue is re-applied then.
      }
    }
  }

  /** Re-apply the latest cue at once (after the stage becomes ready). */
  reapply(): void {
    if (this.lastCue) this.apply(this.lastCue, true)
  }

  private showStill(cue: StageCue): void {
    this.veil.style.opacity = String(cue.veil ?? 0)
    if (cue.pose === this.stillPose) return
    this.stillPose = cue.pose
    const pose = cue.pose
    void loadImage(this.still, assetUrl(this.env, `models/stills/${pose}.jpg`)).then((ok) => {
      if (this.stillPose !== pose) return
      this.still.hidden = !ok
      this.el.classList.toggle('has-still', ok)
    })
  }

  project(anchor: AnchorName): ScreenPoint | null {
    if (this.status !== 'ready' || !this.stage) return null
    return this.stage.project(anchor)
  }

  onFrame(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  isSettled(): boolean {
    if (this.status === 'loading') return false
    if (this.status === 'ready' && this.stage) return this.stage.isSettled()
    return true
  }

  resize(): void {
    this.stage?.resize()
  }
}
