/**
 * Collects many small coloured parts and bakes them into one BufferGeometry,
 * so a whole class of static objects (every rack, every wall) is one draw call.
 * Parts are placed with a matrix stack, which keeps the builders readable:
 * a rack is built around its own origin and dropped onto the plan.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, Matrix3, Matrix4, Quaternion,
  SphereGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { LightAtlas, unwrapByFacing, type ChartRect, type Unwrap } from '../bake/atlas'

interface Chunk {
  position: Float32Array; normal: Float32Array; r: number; g: number; b: number
  /** Lightmap charts of this part, one per facing direction, or null when the batch has no atlas. */
  unwrap: Unwrap | null
  charts: Int32Array | null
}

export interface Placement {
  /** Rotation in radians. Tilts (rx, rz) are applied first, then the turn around the vertical (ry). */
  rx?: number
  ry?: number
  rz?: number
}

const unitBox = new BoxGeometry(1, 1, 1).toNonIndexed()
const cache = new Map<string, BufferGeometry>()

function cached(key: string, make: () => BufferGeometry): BufferGeometry {
  let geo = cache.get(key)
  if (!geo) {
    const made = make()
    geo = made.index ? made.toNonIndexed() : made
    cache.set(key, geo)
  }
  return geo
}

const mm = (v: number): number => Math.round(v * 1000)

export class GeoBatch {
  private chunks: Chunk[] = []
  private vertexCount = 0
  private stack: Matrix4[] = [new Matrix4()]
  private readonly m = new Matrix4()
  private readonly local = new Matrix4()
  private readonly n3 = new Matrix3()
  private readonly v = new Vector3()
  private readonly q = new Quaternion()
  private readonly e = new Euler()
  private readonly s = new Vector3()
  private readonly p = new Vector3()
  /**
   * Lightmap texel density for the parts added next, relative to the rest of
   * the model. Lower it for surfaces that are mostly hidden.
   */
  lightmapWeight = 1

  /** With an atlas, every part gets lightmap coordinates (attribute uv1) for the baked sky light. */
  constructor(private readonly atlas: LightAtlas | null = null) {}

  /** Runs `build` inside a local frame at (x, y, z) turned by `ry` around the vertical. */
  at(x: number, y: number, z: number, ry: number, build: () => void): void {
    const top = this.stack[this.stack.length - 1]
    const next = new Matrix4().makeRotationY(ry).setPosition(x, y, z)
    this.stack.push(new Matrix4().multiplyMatrices(top, next))
    build()
    this.stack.pop()
  }

  /** Runs `build` inside an arbitrary local frame. */
  within(frame: Matrix4, build: () => void): void {
    const top = this.stack[this.stack.length - 1]
    this.stack.push(new Matrix4().multiplyMatrices(top, frame))
    build()
    this.stack.pop()
  }

  /** Adds any geometry with position and normal attributes. */
  add(geo: BufferGeometry, x: number, y: number, z: number, tint: Color, place?: Placement, sx = 1, sy = 1, sz = 1): void {
    const src = geo.index ? cached(`nonindexed:${geo.uuid}`, () => geo.toNonIndexed()) : geo
    this.e.set(place?.rx ?? 0, place?.ry ?? 0, place?.rz ?? 0, 'YXZ')
    this.q.setFromEuler(this.e)
    this.local.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz))
    this.m.multiplyMatrices(this.stack[this.stack.length - 1], this.local)
    this.n3.getNormalMatrix(this.m)

    const srcP = src.getAttribute('position').array as Float32Array
    const srcN = src.getAttribute('normal').array as Float32Array
    const position = new Float32Array(srcP.length)
    const normal = new Float32Array(srcN.length)
    for (let i = 0; i < srcP.length; i += 3) {
      this.v.set(srcP[i], srcP[i + 1], srcP[i + 2]).applyMatrix4(this.m)
      position[i] = this.v.x
      position[i + 1] = this.v.y
      position[i + 2] = this.v.z
      this.v.set(srcN[i], srcN[i + 1], srcN[i + 2]).applyMatrix3(this.n3).normalize()
      normal[i] = this.v.x
      normal[i + 1] = this.v.y
      normal[i + 2] = this.v.z
    }
    let unwrap: Unwrap | null = null
    let charts: Int32Array | null = null
    if (this.atlas) {
      unwrap = unwrapByFacing(src, srcP)
      charts = new Int32Array(6)
      const el = this.m.elements
      // Lengths of the matrix columns: how many metres one local unit covers along each axis.
      const scale = [Math.hypot(el[0], el[1], el[2]), Math.hypot(el[4], el[5], el[6]), Math.hypot(el[8], el[9], el[10])]
      for (let d = 0; d < 6; d++) {
        const axis = d >> 1
        const w = unwrap.extent[d * 2] * scale[(axis + 1) % 3]
        const h = unwrap.extent[d * 2 + 1] * scale[(axis + 2) % 3]
        charts[d] = unwrap.extent[d * 2] >= 0 ? this.atlas.add(w, h, this.lightmapWeight) : -1
      }
    }
    this.chunks.push({ position, normal, r: tint.r, g: tint.g, b: tint.b, unwrap, charts })
    this.vertexCount += srcP.length / 3
  }

  /** Sharp box, centred on (x, y, z). */
  box(w: number, h: number, d: number, x: number, y: number, z: number, tint: Color, place?: Placement): void {
    this.add(unitBox, x, y, z, tint, place, w, h, d)
  }

  /** Box with eased edges, centred on (x, y, z). Use for anything a hand would touch. */
  rbox(w: number, h: number, d: number, radius: number, x: number, y: number, z: number, tint: Color, place?: Placement, segments = 2): void {
    const geo = cached(`rbox:${mm(w)}:${mm(h)}:${mm(d)}:${mm(radius)}:${segments}`, () => new RoundedBoxGeometry(w, h, d, segments, radius))
    this.add(geo, x, y, z, tint, place)
  }

  /** Upright cylinder or cone, centred on (x, y, z). */
  cyl(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, tint: Color, place?: Placement, sides = 12): void {
    const geo = cached(`cyl:${mm(rTop)}:${mm(rBottom)}:${sides}`, () => new CylinderGeometry(rTop, rBottom, 1, sides, 1))
    this.add(geo, x, y, z, tint, place, 1, h, 1)
  }

  /** A rod between two points, for rails, braces and threads. */
  rod(ax: number, ay: number, az: number, bx: number, by: number, bz: number, radius: number, tint: Color, sides = 8): void {
    const dx = bx - ax
    const dy = by - ay
    const dz = bz - az
    const len = Math.hypot(dx, dy, dz)
    if (len < 1e-6) return
    const geo = cached(`cyl:${mm(radius)}:${mm(radius)}:${sides}`, () => new CylinderGeometry(radius, radius, 1, sides, 1))
    const frame = new Matrix4().compose(
      new Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2),
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(dx / len, dy / len, dz / len)),
      new Vector3(1, len, 1),
    )
    this.within(frame, () => this.add(geo, 0, 0, 0, tint))
  }

  ball(radius: number, x: number, y: number, z: number, tint: Color, sx = 1, sy = 1, sz = 1, detail = 14): void {
    const geo = cached(`ball:${detail}`, () => new SphereGeometry(1, detail, Math.max(6, Math.round(detail * 0.7))))
    this.add(geo, x, y, z, tint, undefined, radius * sx, radius * sy, radius * sz)
  }

  get triangles(): number {
    return this.vertexCount / 3
  }

  build(): BufferGeometry {
    const position = new Float32Array(this.vertexCount * 3)
    const normal = new Float32Array(this.vertexCount * 3)
    const colour = new Float32Array(this.vertexCount * 3)
    const lightUv = this.atlas ? new Float32Array(this.vertexCount * 2) : null
    const rect: ChartRect = { x: 0, y: 0, w: 0, h: 0, turned: false }
    let o = 0
    for (const c of this.chunks) {
      if (lightUv && this.atlas && c.unwrap && c.charts) {
        const { dir, local, extent } = c.unwrap
        const size = this.atlas.size
        const base = (o / 3) * 2
        let current = -1
        for (let v = 0; v < dir.length; v++) {
          const d = dir[v]
          if (d !== current) {
            this.atlas.rect(c.charts[d], rect)
            current = d
          }
          const fu = extent[d * 2] > 0 ? local[v * 2] / extent[d * 2] : 0.5
          const fv = extent[d * 2 + 1] > 0 ? local[v * 2 + 1] / extent[d * 2 + 1] : 0.5
          LightAtlas.place(rect, fu, fv, size, lightUv, base + v * 2)
        }
      }
      position.set(c.position, o)
      normal.set(c.normal, o)
      for (let i = 0; i < c.position.length; i += 3) {
        colour[o + i] = c.r
        colour[o + i + 1] = c.g
        colour[o + i + 2] = c.b
      }
      o += c.position.length
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(position, 3))
    geo.setAttribute('normal', new BufferAttribute(normal, 3))
    geo.setAttribute('color', new BufferAttribute(colour, 3))
    if (lightUv) geo.setAttribute('uv1', new BufferAttribute(lightUv, 2))
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    this.chunks = []
    return geo
  }
}
