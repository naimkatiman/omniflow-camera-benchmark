/**
 * Festive ornaments as single vertex-coloured geometries, each with its
 * origin at the point it hangs from so a sway is one small rotation.
 */
import { ExtrudeGeometry, Shape, TorusGeometry, type BufferGeometry } from 'three'
import { color } from '../../theme/tokens'
import { blend, paint } from '../lighting'
import { tone } from '../materials'
import { BANNER } from './fixtures'
import { GeoBatch } from './GeoBatch'

export interface OrnamentSet {
  lantern: BufferGeometry
  ketupat: BufferGeometry
  crescent: BufferGeometry
  /** Gold trim and tassels of the sale banner, in store coordinates. */
  bannerTrim: BufferGeometry
}

/** Cord an ornament hangs by. Thick enough to hold a pixel from the overview, so nothing reads as floating. */
const CORD = 0.012
/**
 * Lantern silk: the festive crimson taken a step towards wine and a step down. As the token itself, the lit side of
 * a lantern came out within a few degrees of hue of the Blocked red (the warm key pushes it there), and the lanterns
 * hang along the walkway, exactly where the blocked hatch is drawn.
 */
const lanternSilk = paint(blend(blend(color.maroon, color.system, 0.06), color.ink, 0.14))

function lantern(): BufferGeometry {
  const b = new GeoBatch()
  const r = 0.25
  const squash = 0.84
  const centre = -0.24 - r * squash
  b.cyl(CORD, CORD, 0.22, 0, -0.11, 0, tone.gold, undefined, 6)
  b.cyl(0.07, 0.1, 0.06, 0, -0.235, 0, tone.gold, undefined, 16)
  b.ball(r, 0, centre, 0, lanternSilk, 1, squash, 1, 20)
  // Gold ribs: four hoops make eight meridians. Wide enough that gold carries as much of the lantern as the silk.
  const hoop = new TorusGeometry(r + 0.003, 0.011, 5, 28)
  for (let i = 0; i < 4; i++) b.add(hoop, 0, centre, 0, tone.gold, { ry: (i * Math.PI) / 4 }, 1, squash, 1)
  hoop.dispose()
  const bottom = centre - r * squash
  b.cyl(0.1, 0.07, 0.06, 0, bottom - 0.005, 0, tone.gold, undefined, 16)
  b.ball(0.03, 0, bottom - 0.06, 0, tone.gold)
  b.cyl(0.024, 0.03, 0.035, 0, bottom - 0.1, 0, tone.gold, undefined, 10)
  b.cyl(0.026, 0.044, 0.27, 0, bottom - 0.25, 0, tone.gold, undefined, 10)
  return b.build()
}

function ketupat(): BufferGeometry {
  const b = new GeoBatch()
  const side = 0.31
  const half = (side * Math.SQRT2) / 2
  const centre = -0.2 - half
  b.cyl(CORD, CORD, 0.2, 0, -0.1, 0, tone.gold, undefined, 6)
  // The pouch: a square on its corner.
  b.rbox(side, side, 0.11, 0.022, 0, centre, 0, tone.raya, { rz: Math.PI / 4 })
  // Woven palm strips, both ways, on both faces.
  for (const face of [1, -1]) {
    for (const turn of [Math.PI / 4, -Math.PI / 4]) {
      for (const offset of [-0.085, 0, 0.085]) {
        const dx = -Math.sin(turn) * offset
        const dy = Math.cos(turn) * offset
        b.box(side - 0.03, 0.034, 0.005, dx, centre + dy, face * 0.057 + (turn > 0 ? 0.0015 : 0) * face, tone.gold, { rz: turn })
      }
    }
  }
  // Ribbon tails from the bottom corner.
  const tail = centre - half
  b.box(0.03, 0.3, 0.006, -0.04, tail - 0.13, 0, tone.gold, { rz: -0.22 })
  b.box(0.03, 0.26, 0.006, 0.04, tail - 0.11, 0.004, tone.raya, { rz: 0.24 })
  b.ball(0.026, 0, tail + 0.005, 0, tone.gold)
  return b.build()
}

function crescent(): BufferGeometry {
  const b = new GeoBatch()
  const outer = 0.21
  // A disc with a smaller, offset disc bitten out of it. The outline is traced
  // explicitly (outer arc, then the bite's arc back) so it triangulates cleanly.
  const biteX = 0.075
  const biteY = 0.03
  const biteR = outer * 0.8
  const d = Math.hypot(biteX, biteY)
  const along = (outer * outer - biteR * biteR + d * d) / (2 * d)
  const phi = Math.atan2(biteY, biteX)
  const alpha = Math.acos(along / outer)
  const beta = Math.acos((along - d) / biteR)
  const moon = new Shape()
  moon.absarc(0, 0, outer, phi + alpha, phi - alpha + Math.PI * 2, false)
  moon.absarc(biteX, biteY, biteR, phi - beta, phi + beta - Math.PI * 2, true)
  moon.closePath()
  const moonGeo = new ExtrudeGeometry(moon, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 28 })
  moonGeo.translate(0, 0, -0.01)

  const star = new Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const rad = i % 2 === 0 ? 0.062 : 0.026
    if (i === 0) star.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
    else star.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
  }
  star.closePath()
  const starGeo = new ExtrudeGeometry(star, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 })
  starGeo.translate(0, 0, -0.01)

  const centre = -0.2 - outer
  b.cyl(CORD, CORD, 0.2, 0, -0.1, 0, tone.gold, undefined, 6)
  b.add(moonGeo, 0, centre, 0, tone.gold)
  b.add(starGeo, 0.085, centre + 0.03, 0, tone.gold)
  b.cyl(0.004, 0.004, 0.16, 0, centre - outer - 0.07, 0, tone.raya, undefined, 5)
  b.ball(0.03, 0, centre - outer - 0.16, 0, tone.raya)
  moonGeo.dispose()
  starGeo.dispose()
  return b.build()
}

function bannerTrim(): BufferGeometry {
  const b = new GeoBatch()
  const { x, z, width, height, centreY } = BANNER
  const face = 0.014
  for (const edge of [1, -1]) {
    b.box(width, 0.035, 0.03, x, centreY + edge * (height / 2 - 0.07), z, tone.gold)
  }
  // Grommet ties up to the rail.
  for (let i = 0; i < 8; i++) {
    const tx = x - width / 2 + 0.2 + (i * (width - 0.4)) / 7
    b.cyl(0.006, 0.006, 0.09, tx, centreY + height / 2 + 0.03, z, tone.gold, undefined, 5)
  }
  // A tassel at each lower corner.
  for (const side of [1, -1]) {
    const tx = x + side * (width / 2 - 0.02)
    b.ball(0.035, tx, centreY - height / 2 - 0.03, z + face, tone.gold)
    b.cyl(0.02, 0.04, 0.24, tx, centreY - height / 2 - 0.18, z + face, tone.gold, undefined, 10)
  }
  return b.build()
}

let built: OrnamentSet | null = null

export function ornamentGeometry(): OrnamentSet {
  built ??= { lantern: lantern(), ketupat: ketupat(), crescent: crescent(), bannerTrim: bannerTrim() }
  return built
}
