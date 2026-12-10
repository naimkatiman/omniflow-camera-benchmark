// Lottie and video players with graceful fallback. A motion file is always an enhancement: if it is
// missing or fails, the caller's DOM rendering of the same words stays on screen.

import type { AnimationItem } from 'lottie-web'
import type { SlideContext } from '../slides/types'
import { assetUrl } from '../deck/env'
import { fetchJson, loadImage, mayExist, motionManifest } from '../deck/assets'
import { track } from '../deck/settle'
import { h } from './dom'

type LottieModule = typeof import('lottie-web/build/player/lottie_light')
let lottieModule: Promise<LottieModule['default'] | null> | null = null

function lottie(): Promise<LottieModule['default'] | null> {
  if (!lottieModule) {
    lottieModule = track(
      import('lottie-web/build/player/lottie_light').then(
        (m) => m.default,
        () => null,
      ),
    )
  }
  return lottieModule
}

/** A Lottie animation (SVG renderer) that is driven frame by frame; it never free-runs or loops. */
export class LottiePiece {
  readonly el: HTMLElement
  /** True once the animation is loaded and drawn; false when it is missing or failed. */
  readonly ready: Promise<boolean>
  private anim: AnimationItem | null = null
  private frame = 0
  /** Length of the whole animation. Lottie's own totalFrames shrinks to the segment while one is playing. */
  private total = 0
  /** Counts shows and plays, so a play that was overtaken can tell. */
  private playId = 0

  constructor(
    private readonly ctx: SlideContext,
    readonly path: string,
    className: string,
  ) {
    this.el = h('div', { class: `lottie ${className}`, 'aria-hidden': 'true' })
    this.ready = track(this.load())
  }

  private async load(): Promise<boolean> {
    if (!this.ctx.motion || !(await mayExist(this.ctx.env, this.path))) return false
    const [lib, data] = await Promise.all([lottie(), fetchJson<Record<string, unknown>>(this.ctx.env, this.path)])
    if (!lib || !data || !Array.isArray(data.layers)) return false
    try {
      const anim = lib.loadAnimation({
        container: this.el,
        renderer: 'svg',
        loop: false,
        autoplay: false,
        animationData: data,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false },
      })
      await new Promise<void>((resolve, reject) => {
        anim.addEventListener('DOMLoaded', () => resolve())
        anim.addEventListener('data_failed', () => reject(new Error('lottie data failed')))
        window.setTimeout(resolve, 3000)
      })
      this.anim = anim
      this.total = anim.totalFrames
      anim.goToAndStop(0, true)
      return true
    } catch {
      this.el.replaceChildren()
      return false
    }
  }

  get totalFrames(): number {
    return this.anim ? this.total : 0
  }

  get lastFrame(): number {
    return Math.max(0, this.totalFrames - 1)
  }

  /** Land on a frame at once. */
  show(frame: number): void {
    if (!this.anim) return
    this.playId++
    this.anim.resetSegments(true)
    this.anim.goToAndStop(frame, true)
    this.frame = frame
  }

  /** Play from the current frame to `frame` in real time and hold there. Backwards or calm: jump. */
  playTo(frame: number, calm: boolean): Promise<void> {
    const anim = this.anim
    if (!anim) return Promise.resolve()
    if (calm || frame <= this.frame) {
      this.show(frame)
      return Promise.resolve()
    }
    const from = this.frame
    this.frame = frame
    const id = ++this.playId
    const ms =((frame - from) / (anim.frameRate || 30)) * 1000
    return track(
      new Promise<void>((resolve) => {
        let done = false
        const finish = (): void => {
          if (done) return
          done = true
          // The slide may have been left mid-play: a destroyed animation must not be touched again.
          if (this.anim !== anim) return resolve()
          off()
          // A later show or playTo owns the frame now: an older play must not pull it back.
          if (id === this.playId) {
            // Hold exactly on the target frame.
            anim.resetSegments(true)
            anim.goToAndStop(frame, true)
          }
          resolve()
        }
        const off = anim.addEventListener('complete', finish)
        window.setTimeout(finish, ms + 600)
        anim.playSegments([from, frame], true)
      }),
    )
  }

  dispose(): void {
    this.anim?.destroy()
    this.anim = null
  }
}

// ---------------------------------------------------------------------------

export interface VideoSource {
  webm: string
  mp4?: string
  poster: string
}

/**
 * A motion video (muted, inline, plays once, holds its last frame) with its poster. In calm modes the
 * poster (the last frame) is shown as an image so captures are deterministic. The words it carries are
 * repeated as real text for screen readers.
 */
export class VideoPiece {
  readonly el: HTMLElement
  /** True when the video (or, calm, its poster) can be shown; false means use the DOM version. */
  readonly ready: Promise<boolean>
  private video: HTMLVideoElement | null = null
  private played = false

  constructor(
    private readonly ctx: SlideContext,
    private readonly source: VideoSource,
    words: string,
    className: string,
    /** Segmented pieces are stepped through named moments, so they stay a video even when calm. */
    private readonly segmented = false,
  ) {
    this.el = h('div', { class: `media ${className}` }, h('p', { class: 'sr-only' }, words))
    this.ready = track(this.load())
  }

  private async load(): Promise<boolean> {
    const { env } = this.ctx
    if (!this.ctx.motion) return false
    const [hasVideo, hasPoster] = await Promise.all([mayExist(env, this.source.webm), mayExist(env, this.source.poster)])
    if (this.ctx.calm && !this.segmented) {
      if (!hasPoster) return false
      const img = h('img', { class: 'media__frame', alt: '', decoding: 'sync' })
      const ok = await loadImage(img, assetUrl(env, this.source.poster))
      if (ok) this.el.prepend(img)
      return ok
    }
    if (!hasVideo) return false
    const video = h('video', { class: 'media__frame', muted: true, playsinline: true, preload: 'auto', 'aria-hidden': 'true' })
    video.muted = true
    video.playsInline = true
    if (hasPoster) video.poster = assetUrl(env, this.source.poster)
    video.appendChild(h('source', { src: assetUrl(env, this.source.webm), type: 'video/webm' }))
    if (this.source.mp4) video.appendChild(h('source', { src: assetUrl(env, this.source.mp4), type: 'video/mp4' }))
    const ok = await new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), 8000)
      video.addEventListener('loadeddata', () => (window.clearTimeout(timer), resolve(true)), { once: true })
      const sources = video.querySelectorAll('source')
      sources[sources.length - 1]?.addEventListener('error', () => (window.clearTimeout(timer), resolve(false)), { once: true })
      video.addEventListener('error', () => (window.clearTimeout(timer), resolve(false)), { once: true })
      video.load()
    })
    if (!ok) {
      video.removeAttribute('src')
      video.replaceChildren()
      return false
    }
    this.video = video
    this.el.prepend(video)
    return true
  }

  /** Play once from the start (only the first time), resolving when it ends. Calm: nothing to play. */
  play(): Promise<void> {
    const video = this.video
    if (!video || this.ctx.calm || this.played) return Promise.resolve()
    this.played = true
    video.currentTime = 0
    return track(
      new Promise<void>((resolve) => {
        const finish = (): void => resolve()
        video.addEventListener('ended', finish, { once: true })
        window.setTimeout(finish, (Number.isFinite(video.duration) ? video.duration * 1000 : 6000) + 800)
        video.play().catch(finish)
      }),
    )
  }

  /** Jump to a time and wait until that frame is decoded. */
  seek(seconds: number): Promise<void> {
    const video = this.video
    if (!video) return Promise.resolve()
    video.pause()
    if (Math.abs(video.currentTime - seconds) < 0.01) return Promise.resolve()
    return track(
      new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 3000)
        video.addEventListener('seeked', () => (window.clearTimeout(timer), resolve()), { once: true })
        video.currentTime = seconds
      }),
    )
  }

  /** Play forward to a time and hold there. Backwards or calm: seek. */
  playTo(seconds: number): Promise<void> {
    const video = this.video
    if (!video) return Promise.resolve()
    if (this.ctx.calm || seconds <= video.currentTime + 0.02) return this.seek(seconds)
    return track(
      new Promise<void>((resolve) => {
        let done = false
        const finish = (): void => {
          if (done) return
          done = true
          video.pause()
          void this.seek(seconds).then(resolve)
        }
        const watch = (): void => {
          if (done) return
          if (video.ended || video.currentTime >= seconds - 0.03) finish()
          else requestAnimationFrame(watch)
        }
        window.setTimeout(finish, (seconds - video.currentTime) * 1000 + 1500)
        video.play().then(() => requestAnimationFrame(watch), finish)
      }),
    )
  }

  get duration(): number {
    return this.video && Number.isFinite(this.video.duration) ? this.video.duration : 0
  }

  /** Land on the end state without playing. */
  end(): void {
    const video = this.video
    if (!video) return
    this.played = true
    if (Number.isFinite(video.duration)) video.currentTime = Math.max(0, video.duration - 0.04)
  }

  dispose(): void {
    if (this.video) {
      this.video.pause()
      this.video.removeAttribute('src')
      this.video.replaceChildren()
      this.video.load()
    }
  }
}

// ---------------------------------------------------------------------------
// Frames of named moments from public/motion/manifest.json, read leniently.

export interface Moment {
  name: string
  frame: number
}

function findEntry(value: unknown, file: string): Record<string, unknown> | null {
  const stem = file.replace(/\.[a-z0-9]+$/i, '')
  if (Array.isArray(value)) {
    for (const v of value) {
      const hit = findEntry(v, file)
      if (hit) return hit
    }
    return null
  }
  if (!value || typeof value !== 'object') return null
  const obj = value as Record<string, unknown>
  for (const v of Object.values(obj)) {
    if (typeof v === 'string' && (v.endsWith(file) || v === stem)) return obj
  }
  for (const [k, v] of Object.entries(obj)) {
    if ((k === file || k === stem) && v && typeof v === 'object') return v as Record<string, unknown>
  }
  for (const v of Object.values(obj)) {
    const hit = findEntry(v, file)
    if (hit) return hit
  }
  return null
}

function momentsOf(value: unknown): Moment[] {
  const out: Moment[] = []
  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      if (typeof v === 'number') out.push({ name: String(i), frame: v })
      else if (Array.isArray(v) && typeof v[1] === 'number') out.push({ name: String(i), frame: v[1] })
      else if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>
        const frame = [o.frame, o.at, o.f, o.end, o.to].find((x) => typeof x === 'number') as number | undefined
        const name = [o.name, o.label, o.id, o.state].find((x) => typeof x === 'string') as string | undefined
        if (frame !== undefined) out.push({ name: name ?? String(i), frame })
      }
    })
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'number') out.push({ name: k, frame: v })
      else if (Array.isArray(v) && typeof v[1] === 'number') out.push({ name: k, frame: v[1] })
      else if (v && typeof v === 'object') {
        const frame = (v as Record<string, unknown>).frame
        if (typeof frame === 'number') out.push({ name: k, frame })
      }
    }
  }
  return out.sort((a, b) => a.frame - b.frame)
}

/** The named moments of one motion file, sorted by frame, plus its frame rate. Empty when not given. */
export async function moments(ctx: SlideContext, file: string): Promise<{ fps: number; list: Moment[] }> {
  const manifest = ctx.motion ? await motionManifest(ctx.env) : null
  const entry = findEntry(manifest, file)
  if (!entry) return { fps: 0, list: [] }
  const fps = typeof entry.fps === 'number' ? entry.fps : 0
  let best: Moment[] = []
  for (const [k, v] of Object.entries(entry)) {
    if (!/moment|marker|station|state|segment|named|frames/i.test(k)) continue
    const list = momentsOf(v)
    if (list.length > best.length) best = list
  }
  return { fps, list: best }
}
