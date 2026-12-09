import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../state/store'
import type { Snapshot } from '../../sim/types'
import { previewShadow, previewSnapshot } from '../dev/preview'
import { STAGES } from './copy'
import { TICK_MS, starved } from './ticked'

/** The main arm's latest snapshot (refreshed about 8 times a second by the store). */
export function useSnap(): Snapshot {
  return previewSnapshot(useApp((s) => s.snap))
}

/** The same-seed baseline arm, for the comparison. */
export function useShadowSnap(): Snapshot {
  return previewShadow(useApp((s) => s.shadowSnap))
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const easeOut = (k: number): number => 1 - (1 - k) ** 3

/**
 * A number that ticks to its new value instead of jumping. Starts on the
 * target, so a still taken right after mount shows the true value.
 */
export function useTicked(target: number): number {
  const [shown, setShown] = useState(target)
  const shownRef = useRef(target)
  /** When a tick was first asked for that no frame has drawn yet. */
  const waitingSince = useRef<number | null>(null)
  useEffect(() => {
    const from = shownRef.current
    if (from === target) {
      waitingSince.current = null
      return
    }
    const start = performance.now()
    if (prefersReducedMotion() || starved(waitingSince.current, start)) {
      waitingSince.current = null
      shownRef.current = target
      setShown(target)
      return
    }
    waitingSince.current ??= start
    let frame = 0
    const step = (now: number): void => {
      waitingSince.current = null
      const k = Math.min(1, (now - start) / TICK_MS)
      const v = from + (target - from) * easeOut(k)
      shownRef.current = v
      setShown(v)
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return shown
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
}

/** 1 to 5 select a stage (again to clear), Escape closes the open panel or clears the stage, Space plays or pauses. */
export function useHotkeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return
      const app = useApp.getState()
      const stage = STAGES.find((s) => s.hotkey === e.key)
      if (stage) {
        app.setStage(app.stage === stage.id ? null : stage.id)
      } else if (e.key === 'Escape') {
        if (app.panel) app.setPanel(null)
        else app.setStage(null)
      } else if (e.code === 'Space') {
        e.preventDefault()
        if (app.started && !e.repeat) app.setPlaying(!app.playing)
      }
    }
    // Space belongs to play and pause everywhere, so it must not also press whichever
    // button was clicked last. Browsers fire that press on keyup; Enter still works.
    const onKeyUp = (e: KeyboardEvent): void => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])
}
