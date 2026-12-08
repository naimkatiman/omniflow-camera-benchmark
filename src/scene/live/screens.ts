/**
 * Faces of the in-world screens (customer sign, fitting display, checkout
 * screen), painted on canvases so they belong to the model: they take its
 * light, depth and lens blur. Each is redrawn only when what it says changes.
 */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import type { CounterState } from '../../sim/types'
import { color, font, type Theme } from '../../theme/tokens'

export interface Screen {
  ctx: CanvasRenderingContext2D
  texture: CanvasTexture
  w: number
  h: number
}

export function createScreen(w: number, h: number): Screen {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d canvas is not available')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 8
  return { ctx, texture, w, h }
}

function type(ctx: CanvasRenderingContext2D, weight: number, px: number): void {
  ctx.font = `${weight} ${px}px ${font.family}`
}

/** Runs redraw once the interface typeface is usable on a canvas. Returns a cancel function. */
export function whenTypeReady(redraw: () => void): () => void {
  let live = true
  const family = font.family.split(',')[0]
  Promise.all([document.fonts.load(`700 40px ${family}`), document.fonts.load(`600 40px ${family}`)])
    .then(() => { if (live) redraw() })
    .catch(() => { /* The fallback face is already drawn, which is a usable sign. */ })
  return () => { live = false }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Arrow from (x0, y0) to (x1, y1) with an open head, drawn as one rounded stroke. */
function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, head: number, width: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.moveTo(x1 - head * Math.cos(a - 0.72), y1 - head * Math.sin(a - 0.72))
  ctx.lineTo(x1, y1)
  ctx.lineTo(x1 - head * Math.cos(a + 0.72), y1 - head * Math.sin(a + 0.72))
  ctx.stroke()
}

/** The sign at rest: a quiet sale card in the festive colours. */
export function drawSaleQuiet(s: Screen, theme: Theme): void {
  const { ctx, w, h } = s
  const festive = theme === 'cny' ? color.maroon : color.raya
  ctx.fillStyle = color.model
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = festive
  ctx.fillRect(0, 0, w, h * 0.34)
  ctx.fillStyle = color.gold
  ctx.fillRect(0, h * 0.34, w, 8)
  // A swing tag: the one festive ornament on the card.
  ctx.save()
  ctx.translate(w / 2, h * 0.17)
  ctx.rotate(-0.16)
  ctx.fillStyle = color.gold
  roundRect(ctx, -58, -40, 116, 80, 14)
  ctx.fill()
  ctx.fillStyle = festive
  ctx.beginPath()
  ctx.arc(-34, 0, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = color.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  type(ctx, 700, 150)
  ctx.fillText('Sale', w / 2, h * 0.68)
  ctx.fillStyle = color.inkSoft
  type(ctx, 600, 50)
  ctx.fillText('Zone A', w / 2, h * 0.84)
  s.texture.needsUpdate = true
}

/** The sign when OmniFlow redirects demand: the deck's message, an arrow, and the zone to go to. */
export function drawSaleActive(s: Screen): void {
  const { ctx, w, h } = s
  ctx.fillStyle = color.card
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = color.ink
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  type(ctx, 700, 68)
  ctx.fillText('More styles.', 44, 118)
  ctx.fillText('Same sale.', 44, 200)
  ctx.strokeStyle = color.system
  arrow(ctx, w * 0.22, h * 0.67, w * 0.74, h * 0.37, 120, 44)
  ctx.fillStyle = color.system
  roundRect(ctx, 36, h - 176, w - 72, 132, 66)
  ctx.fill()
  ctx.fillStyle = color.card
  ctx.textAlign = 'center'
  type(ctx, 700, 84)
  ctx.fillText('Zone B', w / 2, h - 82)
  s.texture.needsUpdate = true
}

/** Checkout screen: one tile per counter, and the counter that is opening called out by number. */
export function drawCheckout(s: Screen, counters: { id: number; state: CounterState }[]): void {
  const { ctx, w, h } = s
  ctx.fillStyle = color.ink
  ctx.fillRect(0, 0, w, h)
  const opening = counters.find((c) => c.state === 'opening')
  const n = Math.max(counters.length, 1)
  const gap = 22
  const tile = Math.min((w - gap * (n + 1)) / n, h * 0.56)
  const top = opening ? 30 : (h - tile) / 2
  const left = (w - (tile * n + gap * (n - 1))) / 2
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  counters.forEach((c, i) => {
    const x = left + i * (tile + gap)
    roundRect(ctx, x, top, tile, tile, 22)
    if (c.state === 'open') {
      ctx.fillStyle = color.card
      ctx.fill()
      ctx.fillStyle = color.ink
    } else if (c.state === 'opening') {
      ctx.fillStyle = color.system
      ctx.fill()
      ctx.fillStyle = color.card
    } else {
      ctx.strokeStyle = color.inkSoft
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.fillStyle = color.inkSoft
    }
    type(ctx, 700, tile * 0.62)
    ctx.fillText(String(c.id), x + tile / 2, top + tile / 2 + tile * 0.03)
  })
  if (opening) {
    ctx.fillStyle = color.card
    type(ctx, 600, 38)
    ctx.fillText(`Counter ${opening.id} opening`, w / 2, top + tile + (h - top - tile) / 2)
  }
  s.texture.needsUpdate = true
}

/** Fitting display: free rooms as one big numeral. */
export function drawFitting(s: Screen, free: number, known: boolean): void {
  const { ctx, w, h } = s
  ctx.fillStyle = color.ink
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = known ? color.card : color.uncertain
  type(ctx, 700, 210)
  ctx.fillText(known ? String(free) : '?', w / 2, h * 0.62)
  ctx.fillStyle = !known ? color.uncertain : free > 0 ? color.clear : color.inkSoft
  roundRect(ctx, w / 2 - 74, h * 0.74, 148, 12, 6)
  ctx.fill()
  ctx.fillStyle = color.inkFaint
  type(ctx, 600, 40)
  ctx.fillText('free', w / 2, h * 0.9)
  s.texture.needsUpdate = true
}
