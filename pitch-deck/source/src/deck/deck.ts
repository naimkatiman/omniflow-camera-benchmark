// The presenting deck: position, steps, slide changes, the address, the stage and the test hooks.

import { SLIDES } from '../content/slides'
import type { SlideContent } from '../contracts'
import { renderSlide } from '../slides/index'
import type { SlideContext, SlideView } from '../slides/types'
import { h } from '../ui/dom'
import type { DeckEnv } from './env'
import { isSettled, track, trackedDelay, whenSettled } from './settle'
import { StageHost } from './stageHost'

export interface DeckState {
  slide: number
  step: number
  steps: number
}

const FADE_MS = 380

export function parseHash(hash: string): { slide: number; step: number } | null {
  const m = /^#\/(\d+)(?:\/(\d+))?/.exec(hash)
  if (!m) return null
  return { slide: Number(m[1]), step: m[2] ? Number(m[2]) : 0 }
}

export class Deck {
  readonly stage: StageHost
  readonly layer: HTMLElement
  private view: SlideView | null = null
  private slideIndex = -1
  private stepIndex = 0
  private transitioning = 0
  private readonly listeners = new Set<() => void>()
  readonly ctx: SlideContext

  constructor(
    readonly root: HTMLElement,
    readonly env: DeckEnv,
  ) {
    this.stage = new StageHost(root, env, () => {
      this.stage.reapply()
      this.view?.onStageChange()
    })
    this.layer = h('div', { class: 'slides' })
    root.append(this.layer)
    this.ctx = {
      env,
      mode: 'live',
      calm: env.calm,
      motion: env.motionFiles,
      stage: {
        project: (anchor) => this.stage.project(anchor),
        onFrame: (listener) => this.stage.onFrame(listener),
      },
    }
    window.addEventListener('resize', () => {
      this.stage.resize()
      this.view?.layout()
    })
  }

  get slides(): SlideContent[] {
    return SLIDES
  }

  state(): DeckState {
    const slide = SLIDES[this.slideIndex]
    return { slide: slide?.n ?? 1, step: this.stepIndex, steps: slide?.steps.length ?? 1 }
  }

  current(): SlideContent {
    return SLIDES[Math.max(0, this.slideIndex)]!
  }

  /** Called whenever the position changes (notes drawer, progress). */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  settled(): boolean {
    return this.transitioning === 0 && isSettled() && this.stage.isSettled()
  }

  /** Go to a slide (1 to 10) and step (0-based). Resolves once the change is applied. */
  goto(slideN: number, step = 0, options: { immediate?: boolean } = {}): Promise<void> {
    const index = Math.min(SLIDES.length - 1, Math.max(0, Math.round(slideN) - 1))
    const slide = SLIDES[index]!
    const k = Math.min(slide.steps.length - 1, Math.max(0, Math.round(step)))
    const immediate = this.env.calm || options.immediate === true
    const cue = slide.steps[k]!.stage

    if (index === this.slideIndex && this.view) {
      if (k !== this.stepIndex) {
        this.stepIndex = k
        this.view.setStep(k, immediate)
        this.stage.apply(cue, immediate)
        if (!immediate) void trackedDelay(760)
      }
    } else {
      const old = this.view
      this.slideIndex = index
      this.stepIndex = k
      const view = renderSlide(slide, this.ctx)
      this.view = view
      view.root.classList.add('is-entering')
      if (immediate) view.root.classList.add('no-anim')
      this.layer.appendChild(view.root)
      this.stage.apply(cue, immediate)
      view.setStep(k, immediate)
      view.layout()
      if (old) this.retire(old, immediate)
      if (immediate) view.root.classList.remove('is-entering')
      else {
        this.transitioning++
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            view.root.classList.remove('is-entering')
            window.setTimeout(() => {
              this.transitioning--
            }, FADE_MS)
          }),
        )
        void trackedDelay(760)
      }
      document.title = `${slide.n} / 10 · ${slide.headline} · OmniFlow AI`
    }
    this.writeHash()
    this.listeners.forEach((l) => l())
    const applied = new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    // Calm modes (still, print, reduced motion) have no motion to wait for, so the promise also covers the
    // new view's loads: whoever awaits goto gets the finished slide. Capped so a missing file never hangs it.
    if (this.env.calm) return applied.then(() => whenSettled(4000))
    return track(applied)
  }

  private retire(old: SlideView, immediate: boolean): void {
    if (immediate) {
      old.dispose()
      old.root.remove()
      return
    }
    old.root.classList.add('is-leaving')
    old.root.setAttribute('aria-hidden', 'true')
    this.transitioning++
    window.setTimeout(() => {
      old.dispose()
      old.root.remove()
      this.transitioning--
    }, FADE_MS)
  }

  next(): Promise<void> {
    const { slide, step, steps } = this.state()
    if (step < steps - 1) return this.goto(slide, step + 1)
    if (slide < SLIDES.length) return this.goto(slide + 1, 0)
    return Promise.resolve()
  }

  prev(): Promise<void> {
    const { slide, step } = this.state()
    if (step > 0) return this.goto(slide, step - 1)
    if (slide > 1) {
      const before = SLIDES[slide - 2]!
      return this.goto(slide - 1, before.steps.length - 1, { immediate: true })
    }
    return Promise.resolve()
  }

  private writeHash(): void {
    const { slide, step } = this.state()
    const hash = `#/${slide}/${step}`
    if (window.location.hash !== hash) history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`)
  }
}
