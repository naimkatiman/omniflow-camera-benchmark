// Keys, clicks on the left and right thirds, touch swipes and the address bar.

import type { Deck } from './deck'
import { parseHash } from './deck'

export interface InputHooks {
  toggleNotes(): void
  toggleGrid(): void
  toggleHelp(): void
  /** Closes whichever overlay is open. Returns true when one was. */
  closeOverlay(): boolean
  /** True while the grid is open (arrow keys and clicks belong to it). */
  gridOpen(): boolean
}

const INTERACTIVE = 'a, button, input, select, textarea, [role="button"], .drawer, .grid, .help'

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  else void document.documentElement.requestFullscreen?.().catch(() => undefined)
}

export function bindInput(deck: Deck, hooks: InputHooks): void {
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const target = event.target as Element | null
    const onControl = target?.closest?.('a, button, input, select, textarea') ?? null
    const key = event.key

    if (key === 'Escape') {
      if (hooks.closeOverlay()) event.preventDefault()
      return
    }
    if (key === 'n' || key === 'N') return void (hooks.toggleNotes(), event.preventDefault())
    if (key === 'g' || key === 'G') return void (hooks.toggleGrid(), event.preventDefault())
    if (key === '?' || (key === '/' && event.shiftKey)) return void (hooks.toggleHelp(), event.preventDefault())
    if (key === 'f' || key === 'F') return void (toggleFullscreen(), event.preventDefault())
    if (hooks.gridOpen()) return

    switch (key) {
      case 'ArrowRight':
      case 'PageDown':
        event.preventDefault()
        void deck.next()
        return
      case ' ':
      case 'Enter':
        // A focused link or button keeps its own Enter and Space.
        if (onControl) return
        event.preventDefault()
        void deck.next()
        return
      case 'ArrowLeft':
      case 'PageUp':
      case 'Backspace':
        event.preventDefault()
        void deck.prev()
        return
      case 'Home':
        event.preventDefault()
        void deck.goto(1, 0)
        return
      case 'End': {
        event.preventDefault()
        const last = deck.slides[deck.slides.length - 1]!
        void deck.goto(last.n, last.steps.length - 1)
        return
      }
      default:
        if (/^[0-9]$/.test(key)) {
          event.preventDefault()
          void deck.goto(key === '0' ? 10 : Number(key), 0)
        }
    }
  })

  // Click or tap the right third to go forward, the left third to go back.
  window.addEventListener('click', (event) => {
    if (hooks.gridOpen()) return
    const target = event.target as Element | null
    if (target?.closest?.(INTERACTIVE)) return
    if (window.getSelection()?.toString()) return
    const x = event.clientX / window.innerWidth
    if (x >= 2 / 3) void deck.next()
    else if (x <= 1 / 3) void deck.prev()
  })

  // Swipe: left goes forward, right goes back.
  let start: { x: number; y: number; t: number } | null = null
  window.addEventListener(
    'touchstart',
    (event) => {
      const t = event.touches[0]
      start = t && event.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: performance.now() } : null
    },
    { passive: true },
  )
  window.addEventListener(
    'touchend',
    (event) => {
      const t = event.changedTouches[0]
      if (!start || !t || hooks.gridOpen()) return
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      const quick = performance.now() - start.t < 800
      start = null
      if (quick && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        event.preventDefault()
        if (dx < 0) void deck.next()
        else void deck.prev()
      }
    },
    { passive: false },
  )

  // Typing an address (or using the browser's back button) moves the deck too.
  window.addEventListener('hashchange', () => {
    const pos = parseHash(window.location.hash)
    if (!pos) return
    const s = deck.state()
    if (pos.slide !== s.slide || pos.step !== s.step) void deck.goto(pos.slide, pos.step)
  })
}
