// Solves the deck's camera poses and writes public/models/poses.json.
//
//   node scripts/stage/solve-poses.mjs            solve and write
//   node scripts/stage/solve-poses.mjs --try journey -20,8,24 50,58
//                                                 print the scale each azimuth and elevation would give, write nothing
//
// Each pose keeps a view direction (azimuth and elevation round the look-at point) and a field of view. The solver
// finds the look-at point and the distance that make the pose's subject (points sampled along the edges of a few
// boxes in the store) as large as it can be inside a frame of the 1920 x 1080 picture while staying out of the
// regions the deck's overlays take (headline block, right column, journey rail) or, for the loop, inside a circle.
// 1366 x 768 is the same 16:9 picture, so the same pose frames it the same way.
// 'overview' is not solved: it is the product's S01 pose, which the Blender title clip ends on.
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PerspectiveCamera, Vector3 } from 'three'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const W = 1920
const H = 1080
const deg = Math.PI / 180

/** Points every `step` metres along the twelve edges of a box (x0, x1, z0, z1, y0, y1). */
function box(x0, x1, z0, z1, y0 = 0, y1 = 0, step = 0.8) {
  const out = []
  const corners = []
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) corners.push(new Vector3(x, y, z))
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      const a = corners[i]
      const b = corners[j]
      const differ = (a.x !== b.x) + (a.y !== b.y) + (a.z !== b.z)
      if (differ !== 1) continue
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / step))
      for (let k = 0; k <= n; k++) out.push(a.clone().lerp(b, k / n))
    }
  }
  return out
}

/** The whole model: slab, walls (back 3.0 m with the sale banner, sides 2.6 m) and the sensor masts. */
const WHOLE = [
  ...box(-15.58, 15.58, -10.58, 10.58, -0.5, 0),
  ...box(-15.2, 15.2, -10.3, -9.8, 0, 3.1),
  ...box(-15.2, -14.8, -10.2, 10.2, 0, 2.6),
  ...box(14.8, 15.2, -10.2, 10.2, 0, 2.6),
  ...box(12.6, 13, -9.5, -9.1, 0, 4.0),
]
/**
 * The journey's subject: the whole floor with the route and its five stations, and the walls to 1.2 m. The tops of
 * the back rooms may pass under the headline's paper fade; every station and the route stay clear of it.
 */
const FLOOR_AND_LOW_WALLS = [
  ...box(-15.58, 15.58, -10.58, 10.58, -0.5, 0),
  ...box(-15.2, 15.2, -10.3, -9.8, 0, 1.2),
  ...box(-15.2, -14.8, -10.2, 10.2, 0, 1.2),
  ...box(14.8, 15.2, -10.2, 10.2, 0, 1.2),
]

// Regions of the 1080p picture the deck's overlays take, [left, top, right, bottom], with a margin added below.
const HEADLINE = [0, 0, 1152, 260]
const RIGHT_COLUMN = [1920 - 24 - 576, 0, 1920, 1080]
const RAIL = [0, 1080 - 300, 1920, 1080]
/** The foot card (closing line and caveats), bottom left, about two lines high. */
const FOOT = [48, 1080 - 32 - 132, 1232, 1080]
const MARGIN = 28
/** Stage slides: the subject sits left and centre, clear of the headline block and the right column. */
const STAGE = { frame: [56, 40, 1880, 1080 - 40], keep: [HEADLINE, RIGHT_COLUMN, FOOT] }

const POSES = {
  journey: {
    // The whole route, entrance to staff area, with the bottom 300 px left for the station rail. Centred across.
    az: 6, el: 38, fov: 24,
    points: FLOOR_AND_LOW_WALLS,
    frame: [56, 40, 1880, 1080], keep: [HEADLINE, RAIL], margin: 14, prefer: [960, null],
  },
  enter: {
    // The entrance with its people counter and the front of zone A, where the arrivals spread out to.
    az: 18, el: 40, fov: 22,
    points: [...box(-14.6, -2.5, 0.5, 10.5, 0, 2.4)],
    ...STAGE,
  },
  browse: {
    // Zone A's crowd, the sale sign, the chevrons and zone B.
    az: -10, el: 50, fov: 22,
    points: [...box(-14, -1.5, -3, 4.5, 0, 1.8), ...box(0.5, 9, -9.3, -3, 0, 1.8), ...box(-1.4, -1.0, 2.4, 2.8, 0, 2.66)],
    ...STAGE,
  },
  fit: {
    // The eight rooms and the waiting lane, from outside and above: never a view into a room from inside.
    az: 14, el: 46, fov: 22,
    points: [...box(-14.2, -1.8, -9.8, -3.6, 0, 2.1), ...box(-2.6, -2.2, -6.4, -6.0, 0, 2.3)],
    ...STAGE,
  },
  pay: {
    // Counters, the line, the walkway it blocks and the exit.
    az: -24, el: 46, fov: 22,
    points: [...box(5, 14.3, -2.2, 10.2, 0, 1.8), ...box(10.2, 10.6, -1.8, -1.4, 0, 2.3)],
    ...STAGE,
  },
  staff: {
    // From the sales floor to counter 3, the whole dispatch route.
    az: 12, el: 47, fov: 22,
    points: box(-2.6, 14.4, -3.6, 6, 0, 1.8),
    ...STAGE,
  },
  loop: {
    // The whole model, small and centred, inside the loop's ring (radius 360 px round the centre), with room for
    // the ring's node cards.
    az: 12, el: 56, fov: 24,
    points: WHOLE,
    circle: [960, 540, 330],
  },
  backdrop: {
    // Far and calm, behind the veil.
    az: 22, el: 30, fov: 24,
    points: WHOLE,
    frame: [430, 340, 1490, 860], keep: [],
  },
}

function project(camera, points) {
  const p = new Vector3()
  return points.map((q) => {
    p.copy(q).project(camera)
    return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H]
  })
}

const inside = (x, y, r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]
const grow = (r, m) => [r[0] - m, r[1] - m, r[2] + m, r[3] + m]

/** Is the screen layout q (relative to its centroid) at scale s and centre o allowed? */
function fits(spec, q, s, ox, oy) {
  if (spec.circle) {
    const [cx, cy, R] = spec.circle
    return q.every(([x, y]) => Math.hypot(ox + s * x - cx, oy + s * y - cy) <= R)
  }
  const keep = spec.keep.map((r) => grow(r, spec.margin ?? MARGIN))
  for (const [x, y] of q) {
    const px = ox + s * x
    const py = oy + s * y
    if (px < spec.frame[0] || px > spec.frame[2] || py < spec.frame[1] || py > spec.frame[3]) return false
    for (const r of keep) if (inside(px, py, r)) return false
  }
  return true
}

/** Largest scale with an allowed centre, and the allowed centre nearest the middle of all allowed centres. */
function bestPlacement(spec, q) {
  const xs = q.map((p) => p[0])
  const ys = q.map((p) => p[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const frame = spec.circle ? [spec.circle[0] - spec.circle[2], spec.circle[1] - spec.circle[2], spec.circle[0] + spec.circle[2], spec.circle[1] + spec.circle[2]] : spec.frame
  const centres = (s) => {
    const out = []
    const x0 = frame[0] - s * minX, x1 = frame[2] - s * maxX
    const y0 = frame[1] - s * minY, y1 = frame[3] - s * maxY
    if (x1 < x0 || y1 < y0) return out
    const N = 24
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const ox = x0 + ((x1 - x0) * i) / N
        const oy = y0 + ((y1 - y0) * j) / N
        if (fits(spec, q, s, ox, oy)) out.push([ox, oy])
      }
    }
    return out
  }
  let lo = 0.05, hi = 8
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2
    if (centres(mid).length) lo = mid
    else hi = mid
  }
  // A little under the largest scale, so there is a choice of centres and the subject is not pressed on an edge.
  let s = lo * 0.97
  let ok = centres(s)
  if (!ok.length) {
    s = lo
    ok = centres(s)
  }
  const mx = spec.prefer?.[0] ?? ok.reduce((a, c) => a + c[0], 0) / ok.length
  const my = spec.prefer?.[1] ?? ok.reduce((a, c) => a + c[1], 0) / ok.length
  let best = ok[0]
  for (const c of ok) if (Math.hypot(c[0] - mx, c[1] - my) < Math.hypot(best[0] - mx, best[1] - my)) best = c
  return { s, ox: best[0], oy: best[1] }
}

function solve(spec) {
  const { az, el, fov, points } = spec
  const dir = new Vector3(Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg))
  const camera = new PerspectiveCamera(fov, W / H, 0.3, 900)
  const target = points.reduce((a, q) => a.add(q), new Vector3()).multiplyScalar(1 / points.length)
  let radius = 60
  const right = new Vector3()
  const up = new Vector3()
  const place = () => {
    camera.position.copy(target).addScaledVector(dir, radius)
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }
  for (let i = 0; i < 24; i++) {
    place()
    const P = project(camera, points)
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length
    const cy = P.reduce((a, p) => a + p[1], 0) / P.length
    const q = P.map(([x, y]) => [x - cx, y - cy])
    const { s, ox, oy } = bestPlacement(spec, q)
    // Closer by the scale, then slide the look-at point so the centroid lands where the placement wants it.
    radius /= 1 + (s - 1) * 0.7
    place()
    const P2 = project(camera, points)
    const cx2 = P2.reduce((a, p) => a + p[0], 0) / P2.length
    const cy2 = P2.reduce((a, p) => a + p[1], 0) / P2.length
    const perPx = (2 * radius * Math.tan((fov * deg) / 2)) / H
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    up.setFromMatrixColumn(camera.matrixWorld, 1)
    target.addScaledVector(right, (cx2 - ox) * perPx * 0.7).addScaledVector(up, -(cy2 - oy) * perPx * 0.7)
  }
  place()
  const P = project(camera, points)
  const bb = [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))]
  const breaches = spec.circle ? P.filter(([x, y]) => Math.hypot(x - spec.circle[0], y - spec.circle[1]) > spec.circle[2] + 1).length : P.filter(([x, y]) => spec.keep.some((r) => inside(x, y, r)) || x < 0 || x > W || y < 0 || y > H).length
  // Same camera, with its look-at point moved along the line of sight to the floor, so glides orbit the floor.
  const position = camera.position.clone()
  const onFloor = position.clone().addScaledVector(dir, -(position.y / dir.y))
  // Pixels per metre at the subject's centroid, a measure of how big the subject is on screen.
  const centroid = points.reduce((a, q) => a.add(q), new Vector3()).multiplyScalar(1 / points.length)
  const pxPerM = H / (2 * camera.position.distanceTo(centroid) * Math.tan((fov * deg) / 2))
  return { position, target: onFloor, bb, breaches, pxPerM }
}

const r3 = (v) => Number(v.toFixed(3))
const args = process.argv.slice(2)
if (args[0] === '--try') {
  const spec = POSES[args[1]]
  const azs = (args[2] ?? String(spec.az)).split(',').map(Number)
  const els = (args[3] ?? String(spec.el)).split(',').map(Number)
  for (const az of azs) {
    for (const el of els) {
      const { bb, breaches, pxPerM } = solve({ ...spec, az, el })
      console.log(`${args[1]} az ${az} el ${el}: ${pxPerM.toFixed(1)} px/m, subject x ${bb[0].toFixed(0)}..${bb[2].toFixed(0)}, y ${bb[1].toFixed(0)}..${bb[3].toFixed(0)}, breaches ${breaches}`)
    }
  }
  process.exit(0)
}

const out = {
  note: 'Written by scripts/stage/solve-poses.mjs. three.js axes: x west to east, y up, z back wall to shopfront. overview is the product S01 pose exactly; the Blender title clip ends on it.',
  poses: {
    overview: { position: [19.998, 30.048, 47.145], target: [0.439, 0, 3.215], fov: 24, tilt: 1 },
  },
}
for (const [name, spec] of Object.entries(POSES)) {
  const { position, target, bb, breaches, pxPerM } = solve(spec)
  out.poses[name] = { position: position.toArray().map(r3), target: target.toArray().map(r3), fov: spec.fov, tilt: 0 }
  console.log(`${name.padEnd(9)} ${pxPerM.toFixed(1)} px/m, subject x ${bb[0].toFixed(0)}..${bb[2].toFixed(0)}, y ${bb[1].toFixed(0)}..${bb[3].toFixed(0)}, breaches ${breaches}`)
}
const file = resolve(root, 'public/models/poses.json')
writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`)
console.log(`wrote ${file}`)
