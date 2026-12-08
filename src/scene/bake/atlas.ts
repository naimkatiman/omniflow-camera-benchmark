/**
 * Lightmap atlas for the static model. Every part the builders add is cut into
 * up to six flat charts (one per facing direction), and the charts are packed
 * into one square texture here. The unwrap is done in code rather than in
 * Blender so the baked texture fits the code-built geometry exactly: Blender
 * only fills in the pixels (blender/bake.py), it never touches a vertex.
 */

/** Side of the baked texture in texels. blender/bake.py reads the same number from the export. */
export const ATLAS_SIZE = 4096
/** Empty texels kept around every chart, filled by the bake's margin so bilinear taps never reach a neighbour. */
const PAD = 1
/** Texels per metre asked for before fitting. The packer lowers it until everything fits. */
const START_DENSITY = 96
/** A block in the corner that stays white: geometry without lightmap coordinates samples it. */
const WHITE_BLOCK = 4

/** A chart's place in the atlas. Charts taller than wide are laid on their side (`turned`) so shelves stay low. */
export interface ChartRect { x: number; y: number; w: number; h: number; turned: boolean }

export class LightAtlas {
  readonly size = ATLAS_SIZE
  private readonly widthM: number[] = []
  private readonly heightM: number[] = []
  private readonly weight: number[] = []
  private rects: Int32Array = new Int32Array(0)
  private fixed = -1
  /** Texels per metre the pack settled on, for a chart of weight 1. */
  density = 0

  /** Registers a chart of the given size in metres and returns its id. */
  add(widthM: number, heightM: number, weight = 1): number {
    this.widthM.push(widthM)
    this.heightM.push(heightM)
    this.weight.push(weight)
    return this.widthM.length - 1
  }

  /** As add(), for the one chart that is large enough to anchor the layout (the floor). */
  addAnchor(widthM: number, heightM: number, weight = 1): number {
    this.fixed = this.add(widthM, heightM, weight)
    return this.fixed
  }

  get count(): number {
    return this.widthM.length
  }

  /** Inner rectangle of a chart in texels, padding excluded. Valid after pack(). */
  rect(id: number, out: ChartRect): ChartRect {
    const o = id * 4
    out.x = this.rects[o]
    out.y = this.rects[o + 1]
    out.w = this.rects[o + 2]
    out.h = this.rects[o + 3]
    out.turned = this.heightM[id] > this.widthM[id]
    return out
  }

  /** Atlas coordinates (0..1, origin top left) of the point at fractions (fu, fv) of a chart's own width and height. */
  static place(rect: ChartRect, fu: number, fv: number, size: number, out: Float32Array, at: number): void {
    const a = rect.turned ? fv : fu
    const b = rect.turned ? fu : fv
    // Texel centres of the chart's outer rows sit on its edges, so a bilinear tap never leaves the chart.
    out[at] = (rect.x + 0.5 + a * (rect.w - 1)) / size
    out[at + 1] = (rect.y + 0.5 + b * (rect.h - 1)) / size
  }

  /**
   * Shelf packing, tallest first. The anchor chart takes the top left corner;
   * the strip to its right is filled first, then the full width below it.
   * Deterministic: the same charts always land on the same texels.
   */
  pack(): void {
    const n = this.count
    const order = Array.from({ length: n }, (_, i) => i).filter((i) => i !== this.fixed)
    const wPx = new Int32Array(n)
    const hPx = new Int32Array(n)
    this.rects = new Int32Array(n * 4)
    let density = START_DENSITY
    for (let attempt = 0; attempt < 60; attempt++) {
      const limit = this.size - PAD * 2
      for (let i = 0; i < n; i++) {
        const d = density * this.weight[i]
        const long = Math.max(this.widthM[i], this.heightM[i])
        const short = Math.min(this.widthM[i], this.heightM[i])
        wPx[i] = Math.min(limit, Math.max(1, Math.ceil(long * d)))
        hPx[i] = Math.min(limit, Math.max(1, Math.ceil(short * d)))
      }
      order.sort((a, b) => hPx[b] - hPx[a] || wPx[b] - wPx[a] || a - b)
      if (this.place(order, wPx, hPx)) {
        this.density = density
        return
      }
      density *= 0.96
    }
    throw new Error('lightmap atlas: charts do not fit')
  }

  private place(order: number[], wPx: Int32Array, hPx: Int32Array): boolean {
    const size = this.size
    const r = this.rects
    // The white block owns the top left corner; the anchor chart starts beside it.
    const reserve = WHITE_BLOCK + PAD * 2
    let anchorRight = reserve
    let anchorBottom = reserve
    if (this.fixed >= 0) {
      const f = this.fixed
      anchorRight = reserve + wPx[f] + PAD * 2
      anchorBottom = hPx[f] + PAD * 2
      if (anchorRight > size || anchorBottom > size) return false
      r[f * 4] = reserve + PAD
      r[f * 4 + 1] = PAD
      r[f * 4 + 2] = wPx[f]
      r[f * 4 + 3] = hPx[f]
    }
    // Two bins filled side by side: the strip right of the anchor, then the full width below it.
    const bins: Bin[] = [
      { left: anchorRight, bottom: anchorBottom, x: anchorRight, y: 0, shelf: 0 },
      { left: 0, bottom: size, x: 0, y: anchorBottom, shelf: 0 },
    ]
    for (const i of order) {
      const w = wPx[i] + PAD * 2
      const h = hPx[i] + PAD * 2
      let placed = false
      for (const bin of bins) {
        // Charts arrive tallest first, so a shelf is as tall as the first chart on it.
        if (bin.x + w > size || bin.y + Math.max(bin.shelf, h) > bin.bottom) {
          if (bin.x === bin.left || bin.left + w > size || bin.y + bin.shelf + h > bin.bottom) continue
          bin.y += bin.shelf
          bin.x = bin.left
          bin.shelf = 0
        }
        r[i * 4] = bin.x + PAD
        r[i * 4 + 1] = bin.y + PAD
        r[i * 4 + 2] = wPx[i]
        r[i * 4 + 3] = hPx[i]
        bin.x += w
        if (h > bin.shelf) bin.shelf = h
        placed = true
        break
      }
      if (!placed) return false
    }
    return true
  }
}

interface Bin { left: number; bottom: number; x: number; y: number; shelf: number }

/** Per-vertex facing direction (0..5) and position inside that direction's chart, for one source geometry. */
export interface Unwrap {
  dir: Uint8Array
  /** Local chart coordinates per vertex, before the part's scale is applied. */
  local: Float32Array
  /** Local extent of each direction's chart: [uSize, vSize] x 6. Negative where a direction has no faces. */
  extent: Float32Array
}

const unwrapCache = new WeakMap<object, Unwrap>()

/**
 * Splits a non-indexed geometry by the dominant axis of each triangle's
 * normal. For the convex parts the builders use, faces that share a direction
 * never overlap when flattened along it, so each group is a valid chart.
 */
export function unwrapByFacing(key: object, position: Float32Array): Unwrap {
  const known = unwrapCache.get(key)
  if (known) return known
  const vertices = position.length / 3
  const dir = new Uint8Array(vertices)
  const local = new Float32Array(vertices * 2)
  const min = new Float32Array(12).fill(Infinity)
  const max = new Float32Array(12).fill(-Infinity)
  for (let t = 0; t < vertices; t += 3) {
    const o = t * 3
    const ax = position[o + 3] - position[o]
    const ay = position[o + 4] - position[o + 1]
    const az = position[o + 5] - position[o + 2]
    const bx = position[o + 6] - position[o]
    const by = position[o + 7] - position[o + 1]
    const bz = position[o + 8] - position[o + 2]
    const nx = ay * bz - az * by
    const ny = az * bx - ax * bz
    const nz = ax * by - ay * bx
    const mx = Math.abs(nx)
    const my = Math.abs(ny)
    const mz = Math.abs(nz)
    const axis = mx >= my && mx >= mz ? 0 : my >= mz ? 1 : 2
    const d = axis * 2 + ((axis === 0 ? nx : axis === 1 ? ny : nz) < 0 ? 1 : 0)
    const ua = (axis + 1) % 3
    const va = (axis + 2) % 3
    for (let k = 0; k < 3; k++) {
      const v = t + k
      const u = position[v * 3 + ua]
      const w = position[v * 3 + va]
      dir[v] = d
      local[v * 2] = u
      local[v * 2 + 1] = w
      if (u < min[d * 2]) min[d * 2] = u
      if (w < min[d * 2 + 1]) min[d * 2 + 1] = w
      if (u > max[d * 2]) max[d * 2] = u
      if (w > max[d * 2 + 1]) max[d * 2 + 1] = w
    }
  }
  const extent = new Float32Array(12)
  for (let i = 0; i < 12; i++) extent[i] = max[i] >= min[i] ? max[i] - min[i] : -1
  for (let v = 0; v < vertices; v++) {
    const d = dir[v]
    local[v * 2] -= min[d * 2]
    local[v * 2 + 1] -= min[d * 2 + 1]
  }
  const out: Unwrap = { dir, local, extent }
  unwrapCache.set(key, out)
  return out
}
