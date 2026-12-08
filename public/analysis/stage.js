/*
 * The checkout stage: a small orthographic 3D drawing on a 2D canvas, no library.
 * To scale, from results.json: the 4 m aisle, the queue footprint (measurement_bounds_m), the clear width,
 * the counters open, the waiting places, the mean queue and the mean spill. The aisle length (20 m) and the
 * 24 walkers in a 6 by 4 block are the walking experiment in scripts/retail_analysis/crowd.py.
 * The checkout bay behind the aisle is an illustrative layout: the queue model has no floor plan.
 */

const DEG = Math.PI / 180
const TAU = Math.PI * 2

/** Metres. x runs along the aisle, z across it; z below zero is the store side. */
const G = Object.freeze({
  aisle: { x0: 0, x1: 20, z0: 0, z1: 4 },
  slab: { x0: -0.9, x1: 20.9, z0: -7.2, z1: 4.9, thick: 0.42, round: 1.0 },
  bay: { x0: 6.4, x1: 13.6, z0: -6.5, z1: 0 },
  counter: { xs: [8.3, 10, 11.7], z: -4.95, w: 1.3, d: 0.8, h: 0.95 },
  cashierZ: -5.8,
  // The line: eight places in a row facing the counters, head at the west end; eight more in a second row in front.
  rows: { x0: 8.08, step: 0.55, z: [-3.15, -2.05], half: 0.55, west: 7.6, east: 12.4 },
  centre: { x: 10, z: -1.1 },
  // Shop fittings either side of the bay, as plain white blocks: scenery only.
  fittings: [[1.5, 4.7, -5.9, -5.2], [1.5, 4.7, -3.3, -2.6], [15.3, 18.5, -5.9, -5.2], [15.3, 18.5, -3.3, -2.6]],
  walker: { cols: 6, rows: 4, x: 0.8, dx: 0.85, z: 0.5, dz: 1 },
})

const POSE = Object.freeze({
  '3d': { yaw: 10 * DEG, pitch: 45 * DEG },
  plan: { yaw: 0, pitch: 90 * DEG },
})
const PITCH_MIN = 24 * DEG
const YAW_REACH = 70 * DEG
const SIM_RATE = 1.5
const PLACES = 8

/** Clothing in the twin's muted range: slates, stone, ink, with the festive maroon and green as the rare accents. */
const BODY = ['#4A5361', '#C5CBD3', '#2B3038', '#8A93A0', '#34466B', '#E4E7EB', '#6B1329', '#5B6472', '#1F6F5C', '#9AA2AE', '#3B424D', '#B4BBC5']
const FITTING = { top: '#FDFDFE', front: '#ECEEF1', side: '#E2E5E9' }
const LEGS = ['#2B3038', '#3B424D', '#232A3D', '#4A5361', '#1F2228']
const HEAD = ['#1F2228', '#2B2623', '#3D332D', '#D9DDE3', '#14171C', '#4B4038', '#C9CED6']

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const hash = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgba(hex, a) {
  const [r, g, b] = rgb(hex)
  return `rgba(${r},${g},${b},${a})`
}
function mix(a, b, t) {
  const p = rgb(a), q = rgb(b)
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`
}

function readTokens() {
  const cs = getComputedStyle(document.documentElement)
  const t = (name, fallback) => cs.getPropertyValue(name).trim() || fallback
  return {
    paper: t('--paper', '#F4F5F7'), model: t('--model', '#FBFBFC'), floor: t('--floor', '#E9EBEE'),
    ink: t('--ink', '#14171C'), inkSoft: t('--ink-soft', '#5B6472'), inkFaint: t('--ink-faint', '#9AA2AE'),
    line: t('--line', '#DDE1E6'), card: t('--card', '#FFFFFF'), system: t('--system', '#2F5BEA'),
    clear: t('--clear', '#1E9E6A'), spilling: t('--spilling', '#F26A1B'),
    font: t('--font', 'system-ui, sans-serif'),
  }
}

/** Where waiting place i is: eight along the first row from the head of the line, then back along the second row. */
function placeAt(i) {
  const { x0, step, z } = G.rows
  if (i < PLACES) return [x0 + step * i, z[0]]
  return [x0 + step * (2 * PLACES - 1 - i), z[1]]
}

function projection(yaw, pitch, s, ox, oy) {
  const c = Math.cos(yaw), sn = Math.sin(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
  return {
    yaw, pitch, s, c, sn, sp, cp,
    pt(x, y, z) {
      const dx = x - G.centre.x, dz = z - G.centre.z
      return [ox + s * (dx * c - dz * sn), oy + s * ((dx * sn + dz * c) * sp - y * cp)]
    },
    depth(x, z) { return (x - G.centre.x) * sn + (z - G.centre.z) * c },
  }
}

function roundedRect(r) {
  const pts = []
  const corners = [[r.x1 - r.round, r.z0 + r.round, -90], [r.x1 - r.round, r.z1 - r.round, 0], [r.x0 + r.round, r.z1 - r.round, 90], [r.x0 + r.round, r.z0 + r.round, 180]]
  for (const [cx, cz, from] of corners) {
    for (let k = 0; k <= 6; k++) {
      const a = (from + k * 15) * DEG
      pts.push([cx + r.round * Math.cos(a), cz + r.round * Math.sin(a)])
    }
  }
  return pts
}
const SLAB = roundedRect(G.slab)

/**
 * @param {{ canvas: HTMLCanvasElement, onTags: (tags: {id: string, x: number, y: number}[]) => void }} options
 */
export function createStage({ canvas, onTags }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const base = document.createElement('canvas')
  const bctx = base.getContext('2d')
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const T = readTokens()

  let w = 0, h = 0, dpr = 1
  let frame = { mode: 'flow', full: { x: 0, y: 0, w: 1, h: 1 }, hole: { x: 0, y: 0, w: 1, h: 1 } }
  let viewName = '3d'
  const cam = { yaw: POSE['3d'].yaw, pitch: POSE['3d'].pitch, s: 20, ox: 0, oy: 0 }
  const user = { yaw: 0, pitch: 0 }
  let camSettled = false
  let baseKey = ''

  /** The numbers being drawn, each easing towards its target. */
  const a = { dark3: 0, up3: 0, legUsed: 0, legShown: 0, depth: 0, spill: 0, speed: 1.14 }
  const target = { ...a }
  let model = null
  /** @type {Map<string, {x:number,z:number,tx:number,tz:number,a:number,ta:number,tone:number,kind:string}>} */
  const people = new Map()
  const walkers = []
  /** Starts with the walkers a few metres short of the queue, so the first frame shows both. */
  const SIM_START = 2.4
  let simT = SIM_START
  let last = 0
  let raf = 0
  let visible = true
  let lastTagKey = ''

  {
    const n = G.walker.cols * G.walker.rows
    const raw = Array.from({ length: n }, (_, i) => 0.86 + 0.28 * hash(i + 3))
    const mean = raw.reduce((p, v) => p + v, 0) / n
    for (let i = 0; i < n; i++) {
      const col = i % G.walker.cols, row = Math.floor(i / G.walker.cols)
      walkers.push({ x0: G.walker.x + col * G.walker.dx, z0: G.walker.z + row * G.walker.dz, k: raw[i] / mean, tone: i })
    }
  }

  // ---- camera ----------------------------------------------------------------------------------------------------

  function fitFor(name) {
    const pose = POSE[name]
    const unit = projection(pose.yaw, pose.pitch, 1, 0, 0)
    const box = (pts) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const [x, y, z] of pts) {
        const [px, py] = unit.pt(x, y, z)
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
      }
      return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 }
    }
    const rectPts = (r, ys) => ys.flatMap((y) => [[r.x0, y, r.z0], [r.x1, y, r.z0], [r.x0, y, r.z1], [r.x1, y, r.z1]])
    // What must stay in view: the aisle with the slab's front edge, and the checkout bay to head height.
    // The empty slab behind the aisle may run under the cards, as the twin's store does.
    const { slab } = G
    const all = box(rectPts({ x0: slab.x0, x1: slab.x1, z0: 0, z1: slab.z1 }, [-slab.thick, 0]).concat(rectPts(G.bay, [0, 1.85])))
    const bay = box(rectPts({ ...G.bay, x0: G.bay.x0 - 0.4, x1: G.bay.x1 + 0.4 }, [0, 1.85]))
    const { full, hole, mode } = frame
    let s
    if (mode === 'desk') {
      s = Math.min(full.w / all.w, hole.w / bay.w, full.h / all.h) * 0.97
    } else {
      // A narrow screen keeps the bay and a few metres of aisle either side: the ends of the aisle run off the edges.
      const near = box(rectPts({ x0: G.bay.x0 - 1.3, x1: G.bay.x1 + 1.3, z0: G.bay.z0, z1: slab.z1 }, [0]))
      s = Math.min(full.h / all.h, Math.max(full.w / near.w, full.w / all.w)) * 0.97
    }
    let ox = 0, oy = 0
    // The aisle should not run under a card: move the scene down if there is room, else draw it a little smaller.
    // On a short screen there is no such place, and the ends of the aisle pass under the cards as the twin's store does.
    const most = s
    let giveUp = false
    for (let pass = 0; pass < 40; pass++) {
      ox = hole.x + hole.w / 2 - s * (bay.x0 + bay.x1) / 2
      if (mode === 'desk') {
        // Keep the whole aisle on screen, between the left-aligned and right-aligned positions.
        const left = full.x - s * all.x0 + 4, right = full.x + full.w - s * all.x1 - 4
        ox = clamp(ox, Math.min(left, right), Math.max(left, right))
      }
      oy = full.y + (full.h - s * all.h) / 2 - s * all.y0
      const P = projection(pose.yaw, pose.pitch, s, ox, oy)
      let need = 0
      for (const b of frame.blocks || []) {
        for (let x = G.aisle.x0; x <= G.aisle.x1; x += 0.5) {
          const [px, py] = P.pt(x, 0, 0)
          if (px > b.x - 8 && px < b.x + b.w + 8) need = Math.max(need, b.y + b.h + 12 - py)
        }
      }
      const slack = full.y + full.h - (oy + s * all.y1)
      if (need <= 0) break
      if (need <= slack || giveUp) { oy += Math.min(need, Math.max(0, slack)); break }
      if (s * 0.98 >= most * 0.86) s *= 0.98
      else { s = most; giveUp = true }
    }
    return { yaw: pose.yaw, pitch: pose.pitch, s, ox, oy }
  }

  function stepCamera(dt, instant) {
    const goal = fitFor(viewName)
    goal.yaw += user.yaw
    goal.pitch = clamp(goal.pitch + user.pitch, PITCH_MIN, 90 * DEG)
    const k = instant ? 1 : 1 - Math.exp(-dt * 9)
    let moving = false
    for (const key of ['yaw', 'pitch', 's', 'ox', 'oy']) {
      const d = goal[key] - cam[key]
      if (Math.abs(d) > (key === 'yaw' || key === 'pitch' ? 0.0004 : 0.05)) { cam[key] += d * k; moving = true } else cam[key] = goal[key]
    }
    camSettled = !moving
    return moving
  }

  // ---- crowd -----------------------------------------------------------------------------------------------------

  function setPeople(instant) {
    const want = new Map()
    if (model) {
      const inPlaces = Math.max(0, model.queue - model.spill)
      const fullPlaces = Math.floor(inPlaces + 1e-6), partPlaces = inPlaces - fullPlaces
      const fullSpill = Math.floor(model.spill + 1e-6), partSpill = model.spill - fullSpill
      let order = 0
      for (let i = 0; i < fullPlaces; i++) { const [x, z] = placeAt(i); want.set(`p${order++}`, { tx: x, tz: z, ta: 1, kind: 'wait' }) }
      if (partPlaces >= 0.08) { const [x, z] = placeAt(fullPlaces); want.set(`p${order++}`, { tx: x, tz: z, ta: 0.2 + 0.5 * partPlaces, kind: 'wait' }) }
      const spillCount = fullSpill + (partSpill >= 0.08 ? 1 : 0)
      const zSpill = Math.max(model.depth / 2, 0.24)
      for (let i = 0; i < spillCount; i++) {
        const x = model.foot.x0 + (model.foot.x1 - model.foot.x0) * (i + 0.5) / spillCount
        want.set(`p${order++}`, { tx: x, tz: zSpill, ta: i < fullSpill ? 1 : 0.2 + 0.5 * partSpill, kind: 'spill' })
      }
      for (let i = 0; i < model.counters; i++) want.set(`c${i}`, { tx: G.counter.xs[i], tz: G.cashierZ, ta: 1, kind: 'staff' })
    }
    for (const [key, p] of people) if (!want.has(key)) { p.ta = 0; if (instant) people.delete(key) }
    for (const [key, t] of want) {
      const p = people.get(key)
      if (p) Object.assign(p, t)
      else {
        const tone = Number(key.slice(1)) + (key[0] === 'c' ? 40 : 0)
        // A newcomer walks in from the aisle side rather than appearing in place.
        const from = t.kind === 'staff' || instant ? [t.tx, t.tz] : [t.tx, Math.min(t.tz + 1.2, 0.6)]
        people.set(key, { ...t, x: from[0], z: from[1], a: instant ? t.ta : 0, tone })
      }
    }
  }

  function stepScene(dt, instant) {
    const k = instant ? 1 : 1 - Math.exp(-dt * 6)
    let moving = false
    for (const key of Object.keys(a)) {
      const d = target[key] - a[key]
      if (Math.abs(d) > 0.002) { a[key] += d * k; moving = true } else a[key] = target[key]
    }
    for (const [key, p] of people) {
      const dx = p.tx - p.x, dz = p.tz - p.z, da = p.ta - p.a
      if (Math.abs(dx) + Math.abs(dz) > 0.004) { p.x += dx * k; p.z += dz * k; moving = true } else { p.x = p.tx; p.z = p.tz }
      if (Math.abs(da) > 0.01) { p.a += da * (instant ? 1 : 1 - Math.exp(-dt * 8)); moving = true } else p.a = p.ta
      if (p.ta === 0 && p.a <= 0.01) people.delete(key)
    }
    return moving
  }

  // ---- drawing ---------------------------------------------------------------------------------------------------

  function poly(c, P, pts, y = 0) {
    c.beginPath()
    pts.forEach(([x, z], i) => { const [px, py] = P.pt(x, y, z); if (i) c.lineTo(px, py); else c.moveTo(px, py) })
    c.closePath()
  }
  const rect = (r) => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]]

  /** The slab, its shadow, the tiles, the aisle outline and its arrows: redrawn only when the camera moves. */
  function drawBase(P) {
    const key = [P.yaw, P.pitch, P.s, cam.ox, cam.oy, w, h, dpr].map((v) => v.toFixed(3)).join()
    if (key === baseKey) return
    baseKey = key
    const c = bctx
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    const drop = G.slab.thick * P.cp * P.s

    // Ground shadow: the slab's own shape, blurred, drawn by its shadow alone.
    c.save()
    c.shadowColor = rgba(T.ink, 0.2)
    c.shadowBlur = 38 * dpr
    c.shadowOffsetY = (h + drop + 16) * dpr
    c.translate(0, -h)
    poly(c, P, SLAB)
    c.fillStyle = '#000'
    c.fill()
    c.restore()

    // Edge of the slab.
    if (drop > 0.5) {
      c.fillStyle = '#E2E5E9'
      for (let i = 0; i < SLAB.length; i++) {
        const p = P.pt(SLAB[i][0], 0, SLAB[i][1]), q = P.pt(SLAB[(i + 1) % SLAB.length][0], 0, SLAB[(i + 1) % SLAB.length][1])
        c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(q[0], q[1] + drop); c.lineTo(p[0], p[1] + drop); c.closePath(); c.fill()
        c.strokeStyle = '#E2E5E9'; c.lineWidth = 1; c.stroke()
      }
    }
    poly(c, P, SLAB)
    c.fillStyle = T.model
    c.fill()

    // Floor tiles, one metre.
    c.save()
    poly(c, P, SLAB)
    c.clip()
    c.strokeStyle = T.floor
    c.lineWidth = 1
    c.beginPath()
    for (let x = Math.ceil(G.slab.x0); x <= G.slab.x1; x++) { const p = P.pt(x, 0, G.slab.z0), q = P.pt(x, 0, G.slab.z1); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]) }
    for (let z = Math.ceil(G.slab.z0); z <= G.slab.z1; z++) { const p = P.pt(G.slab.x0, 0, z), q = P.pt(G.slab.x1, 0, z); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]) }
    c.stroke()
    c.restore()
    poly(c, P, SLAB)
    c.strokeStyle = '#FFFFFF'
    c.lineWidth = 1.5
    c.stroke()

    // The aisle: outlined in system blue as the twin outlines its walkway, with the walking direction on the floor.
    poly(c, P, rect(G.aisle))
    c.fillStyle = rgba(T.system, 0.035)
    c.fill()
    c.strokeStyle = T.system
    c.lineWidth = 1.5
    c.stroke()
    c.strokeStyle = '#D3D7DD'
    c.lineWidth = Math.max(1.5, P.s * 0.05)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    letter(c, P, 'Aisle', 16.9, 3.25, 0.62)
    for (const x of [2.5, 5.2, 14.8, 17.5]) {
      for (const z of [1, 3]) {
        if (x > 16 && z > 2) continue // the floor lettering sits here
        const p = P.pt(x - 0.22, 0, z - 0.3), q = P.pt(x + 0.22, 0, z), r = P.pt(x - 0.22, 0, z + 0.3)
        c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(r[0], r[1]); c.stroke()
      }
    }
  }

  /** A word lying on the floor in the twin's floor-letter grey, reading along the aisle. */
  function letter(c, P, text, x, z, size) {
    const o = P.pt(x, 0, z), ux = P.pt(x + 1, 0, z), uz = P.pt(x, 0, z + 1)
    c.save()
    c.transform((ux[0] - o[0]), (ux[1] - o[1]), (uz[0] - o[0]), (uz[1] - o[1]), o[0], o[1])
    c.scale(size / 100, size / 100)
    c.font = `700 100px ${T.font}`
    c.textBaseline = 'alphabetic'
    c.fillStyle = '#D3D7DD'
    if ('letterSpacing' in c) c.letterSpacing = '6px'
    c.fillText(text, 0, 0)
    c.restore()
  }

  function drawFloor(P) {
    const state = a.spill > 0.5 ? T.spilling : T.clear
    const hot = clamp(a.spill, 0, 1)

    // The checkout bay: a thin ink outline when clear, the state colour and a tint when the queue spills.
    poly(ctx, P, rect(G.bay))
    if (hot > 0.01) { ctx.fillStyle = rgba(T.spilling, 0.06 * hot); ctx.fill() }
    ctx.strokeStyle = hot > 0.5 ? T.spilling : T.ink
    ctx.lineWidth = 1.25 + 1.5 * hot
    ctx.lineJoin = 'round'
    ctx.stroke()

    // Waiting places. The second eight are dashed until the line is rerouted through them.
    const mark = (i, alpha, dashed) => {
      const [x, z] = placeAt(i)
      const [px, py] = P.pt(x, 0, z)
      ctx.beginPath()
      ctx.ellipse(px, py, 0.19 * P.s, 0.19 * P.s * P.sp, 0, 0, TAU)
      ctx.setLineDash(dashed ? [3, 3] : [])
      ctx.strokeStyle = rgba(T.inkFaint, alpha)
      ctx.lineWidth = 1.25
      ctx.stroke()
    }
    for (let i = 0; i < PLACES; i++) mark(i, 1, false)
    if (a.legShown > 0.02) for (let i = PLACES; i < PLACES * 2; i++) mark(i, a.legShown, a.legUsed < 0.5)
    ctx.setLineDash([])

    // The queue's footprint in the aisle, to scale: hatched in the state colour.
    if (a.depth > 0.004) {
      const f = { x0: model.foot.x0, x1: model.foot.x1, z0: 0, z1: a.depth }
      ctx.save()
      poly(ctx, P, rect(f))
      ctx.fillStyle = rgba(state, 0.16)
      ctx.fill()
      ctx.clip()
      ctx.strokeStyle = rgba(state, 0.85)
      ctx.lineWidth = Math.max(1.25, P.s * 0.045)
      ctx.beginPath()
      for (let d = f.x0 - f.z1; d < f.x1; d += 0.22) {
        const p = P.pt(d, 0, 0), q = P.pt(d + f.z1, 0, f.z1)
        ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1])
      }
      ctx.stroke()
      ctx.restore()
      poly(ctx, P, rect(f))
      ctx.strokeStyle = state
      ctx.lineWidth = 2
      ctx.stroke()
    }

    // The clear width, as a dimension line across the aisle.
    if (model) {
      const x = model.foot.x1 + 1.1
      const p = P.pt(x, 0, a.depth), q = P.pt(x, 0, G.aisle.z1)
      ctx.strokeStyle = T.ink
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1])
      for (const z of [a.depth, G.aisle.z1]) { const u = P.pt(x - 0.22, 0, z), v = P.pt(x + 0.22, 0, z); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]) }
      ctx.stroke()
    }
  }

  function shadow(P, x, z, r, alpha) {
    const [px, py] = P.pt(x + 0.1, 0, z + 0.07)
    ctx.beginPath()
    ctx.ellipse(px, py, r * P.s, r * P.s * P.sp, 0, 0, TAU)
    ctx.fillStyle = rgba(T.ink, alpha)
    ctx.fill()
  }

  /** Contact shadow of a box: its footprint, slid a little towards the viewer, in two soft steps. */
  function boxShadow(P, x0, x1, z0, z1, alpha) {
    ctx.fillStyle = rgba(T.ink, alpha / 2)
    for (const grow of [0.1, 0.24]) {
      poly(ctx, P, [[x0 - grow * 0.4, z0], [x1 + grow, z0], [x1 + grow, z1 + grow], [x0 - grow * 0.4, z1 + grow]])
      ctx.fill()
    }
  }

  function drawPawn(P, x, z, tone, alpha, kind, lift = 0) {
    const [fx, fy0] = P.pt(x, 0, z)
    const fy = fy0 - lift * P.s * P.cp
    const s = P.s, ky = P.sp
    const rB = 0.14 * s, rT = 0.235 * s, rHip = 0.19 * s
    const hS = 1.36 * s * P.cp, hHip = 0.9 * s * P.cp, hH = 1.6 * s * P.cp
    const cap = rT * ky + 0.07 * s * P.cp
    const body = kind === 'staff' ? T.system : BODY[tone % BODY.length]
    // Two in three wear trousers darker than their top; the rest a single long garment.
    const legs = kind === 'staff' ? '#1F2D5C' : tone % 3 === 1 ? null : LEGS[tone % LEGS.length]
    ctx.globalAlpha = alpha
    if (kind === 'spill') {
      ctx.beginPath()
      ctx.ellipse(fx, fy0, 0.34 * s, 0.34 * s * ky, 0, 0, TAU)
      ctx.strokeStyle = T.spilling
      ctx.lineWidth = Math.max(1.5, s * 0.05)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.ellipse(fx, fy, rB, rB * ky, 0, 0, Math.PI)
    ctx.lineTo(fx - rT, fy - hS)
    ctx.ellipse(fx, fy - hS, rT, cap, 0, Math.PI, TAU)
    ctx.closePath()
    const shade = ctx.createLinearGradient(fx - rT, 0, fx + rT, 0)
    shade.addColorStop(0, mix(body, '#FFFFFF', 0.2))
    shade.addColorStop(0.5, body)
    shade.addColorStop(1, mix(body, T.ink, 0.26))
    ctx.fillStyle = shade
    ctx.fill()
    if (legs && P.cp > 0.15) {
      ctx.save()
      ctx.clip()
      ctx.beginPath()
      ctx.ellipse(fx, fy, rB, rB * ky, 0, 0, Math.PI)
      ctx.lineTo(fx - rHip, fy - hHip)
      ctx.ellipse(fx, fy - hHip, rHip, rHip * ky, 0, Math.PI, 0, true)
      ctx.closePath()
      const low = ctx.createLinearGradient(fx - rT, 0, fx + rT, 0)
      low.addColorStop(0, mix(legs, '#FFFFFF', 0.12))
      low.addColorStop(1, mix(legs, T.ink, 0.3))
      ctx.fillStyle = low
      ctx.fill()
      // The gap between the legs.
      ctx.beginPath()
      ctx.moveTo(fx, fy + rB * ky)
      ctx.lineTo(fx, fy - hHip * 0.78)
      ctx.strokeStyle = rgba(T.ink, 0.38)
      ctx.lineWidth = Math.max(0.75, s * 0.022)
      ctx.stroke()
      ctx.restore()
      ctx.beginPath()
      ctx.ellipse(fx, fy, rB, rB * ky, 0, 0, Math.PI)
      ctx.lineTo(fx - rT, fy - hS)
      ctx.ellipse(fx, fy - hS, rT, cap, 0, Math.PI, TAU)
      ctx.closePath()
    }
    ctx.strokeStyle = rgba(T.ink, 0.3)
    ctx.lineWidth = 0.75
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(fx, fy - hH, 0.15 * s, 0, TAU)
    ctx.fillStyle = HEAD[(tone * 5 + 2) % HEAD.length]
    ctx.fill()
    ctx.strokeStyle = rgba(T.ink, 0.35)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  function drawBox(P, x0, x1, z0, z1, y, tones, dashed) {
    const top = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
    const face = (pa, pb, fill) => {
      const p = P.pt(pa[0], 0, pa[1]), q = P.pt(pb[0], 0, pb[1]), r = P.pt(pb[0], y, pb[1]), t = P.pt(pa[0], y, pa[1])
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(t[0], t[1]); ctx.closePath()
      ctx.fillStyle = fill; ctx.fill()
      ctx.strokeStyle = fill; ctx.lineWidth = 0.75; ctx.stroke()
    }
    if (y * P.cp * P.s > 0.5) {
      if (P.sn > 0) face(top[1], top[2], tones.side); else if (P.sn < 0) face(top[3], top[0], tones.side)
      if (P.c > 0) face(top[2], top[3], tones.front); else face(top[0], top[1], tones.front)
    }
    poly(ctx, P, top, y)
    ctx.fillStyle = tones.top
    ctx.fill()
    if (dashed) { ctx.setLineDash([4, 3]); ctx.strokeStyle = T.inkFaint; ctx.lineWidth = 1.25; ctx.stroke(); ctx.setLineDash([]) }
  }

  /** A numeral lying on a counter top, reading along the aisle. */
  function drawNumeral(P, text, x, y, z, fill) {
    const o = P.pt(x, y, z), ux = P.pt(x + 1, y, z), uz = P.pt(x, y, z + 1)
    ctx.save()
    ctx.transform(ux[0] - o[0], ux[1] - o[1], uz[0] - o[0], uz[1] - o[1], o[0], o[1])
    ctx.scale(0.005, 0.005)
    ctx.font = `700 110px ${T.font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = fill
    ctx.fillText(text, 0, 6)
    ctx.restore()
  }

  function drawCounter(P, i) {
    const { xs, z, w: cw, d, h: ch } = G.counter
    const third = i === 2
    const dark = third ? a.dark3 : 1
    const up = third ? a.up3 : 1
    const x0 = xs[i] - cw / 2, x1 = xs[i] + cw / 2, z0 = z - d / 2, z1 = z + d / 2
    const tones = {
      top: mix('#F1F2F4', '#20242B', dark),
      front: mix('#E1E4E8', T.ink, dark),
      side: mix('#D6DAE0', '#0C0E11', dark),
    }
    const y = ch * (0.04 + 0.96 * up)
    drawBox(P, x0, x1, z0, z1, y, tones, dark < 0.5)
    // The till's screen, then the counter number on the customer side.
    if (dark > 0.5) {
      poly(ctx, P, [[xs[i] - 0.24, z - 0.3], [xs[i] + 0.24, z - 0.3], [xs[i] + 0.24, z - 0.02], [xs[i] - 0.24, z - 0.02]], y)
      ctx.fillStyle = rgba('#FFFFFF', 0.92 * dark)
      ctx.fill()
    }
    drawNumeral(P, String(i + 1), xs[i], y, z + 0.2, dark > 0.5 ? rgba('#FFFFFF', dark) : rgba(T.inkFaint, 0.35 + 0.65 * up))
  }

  function drawPost(P, x, z, alpha) {
    const [bx, by] = P.pt(x, 0, z), [tx, ty] = P.pt(x, 0.95, z)
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.ellipse(bx, by, 0.13 * P.s, 0.13 * P.s * P.sp, 0, 0, TAU)
    ctx.fillStyle = T.ink
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(bx, by); ctx.lineTo(tx, ty)
    ctx.strokeStyle = T.ink
    ctx.lineWidth = Math.max(1.5, 0.05 * P.s)
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(tx, ty, Math.max(1.5, 0.05 * P.s), 0, TAU)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  function drawRope(P, x0, z0, x1, z1, alpha) {
    const p = P.pt(x0, 0.9, z0), q = P.pt(x1, 0.9, z1), m = P.pt((x0 + x1) / 2, 0.72, (z0 + z1) / 2)
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    ctx.quadraticCurveTo(m[0], m[1], q[0], q[1])
    ctx.strokeStyle = rgba(T.ink, 0.8)
    ctx.lineWidth = Math.max(1, 0.028 * P.s)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  /** Posts and ropes either side of the line. Each run is a list of post positions and how visible it is. */
  function barriers() {
    const { west, east, half, z } = G.rows
    const back = z[0] - half, mid = (z[0] + z[1]) / 2, front = z[1] + half
    const gap = 0.95
    const used = a.legUsed
    const run = (x0, x1, zz) => { const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 1.3)); return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, zz]) }
    return [
      // Behind the first row, open at the west end where the head of the line leaves for a counter.
      { pts: run(west + gap, east, back).concat([[east, mid]]), alpha: 1 },
      { pts: [[west, back], [west, mid]], alpha: 1 },
      // Between the rows, open at the east end: the way in, or the turn into the second row.
      { pts: run(west, east - gap, mid), alpha: 1 },
      // The second row, roped only when the line is rerouted through it.
      { pts: [[east, mid], [east, front]].concat(run(east, west + gap, front).slice(1)), alpha: used },
      { pts: [[west, mid], [west, front]], alpha: used },
    ]
  }

  function walkerAt(wk) {
    const period = (20.7 - G.walker.x) / (target.speed * 0.86) + 1.4
    const t = still.matches ? 6.4 : simT % period
    const x = wk.x0 + a.speed * wk.k * t
    const zMin = a.depth > 0.01 ? a.depth + 0.36 : 0
    const bump = smooth(5.6, 7.9, x) * (1 - smooth(12.1, 14.4, x))
    const z = wk.z0 + Math.max(0, zMin - wk.z0) * bump
    const alpha = smooth(0, 0.7, t) * (1 - smooth(19.3, 20.4, x))
    const lift = still.matches ? 0 : Math.abs(Math.sin(t * 5.2 * wk.k + wk.tone)) * 0.035
    return { x, z, alpha, lift }
  }

  function render() {
    const P = projection(cam.yaw, cam.pitch, cam.s, cam.ox, cam.oy)
    drawBase(P)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(base, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawFloor(P)

    const items = []
    for (let i = 0; i < 3; i++) {
      items.push({ d: P.depth(G.counter.xs[i], G.counter.z), draw: () => drawCounter(P, i) })
      const up = i === 2 ? a.up3 : 1
      if (up > 0.05) boxShadow(P, G.counter.xs[i] - G.counter.w / 2, G.counter.xs[i] + G.counter.w / 2, G.counter.z - G.counter.d / 2, G.counter.z + G.counter.d / 2, 0.1 * up)
    }
    for (const [x0, x1, z0, z1] of G.fittings) {
      boxShadow(P, x0, x1, z0, z1, 0.07)
      items.push({ d: P.depth((x0 + x1) / 2, (z0 + z1) / 2), draw: () => drawBox(P, x0, x1, z0, z1, 1.25, FITTING, false) })
    }
    for (const run of barriers()) {
      if (run.alpha < 0.02) continue
      run.pts.forEach(([x, z], i) => {
        items.push({ d: P.depth(x, z), draw: () => drawPost(P, x, z, run.alpha) })
        if (i) { const [px, pz] = run.pts[i - 1]; items.push({ d: P.depth((x + px) / 2, (z + pz) / 2) - 0.01, draw: () => drawRope(P, px, pz, x, z, run.alpha) }) }
      })
    }
    for (const p of people.values()) {
      shadow(P, p.x, p.z, 0.25, 0.1 * p.a)
      items.push({ d: P.depth(p.x, p.z), draw: () => drawPawn(P, p.x, p.z, p.tone, p.a, p.kind) })
    }
    if (model) {
      for (const wk of walkers) {
        const at = walkerAt(wk)
        if (at.alpha < 0.02) continue
        shadow(P, at.x, at.z, 0.25, 0.1 * at.alpha)
        items.push({ d: P.depth(at.x, at.z), draw: () => drawPawn(P, at.x, at.z, wk.tone + 4, at.alpha, 'walk', at.lift) })
      }
    }
    items.sort((p, q) => p.d - q.d)
    for (const item of items) item.draw()
    placeTags(P)
  }

  /** Call-outs: an anchor in the scene, a card beside it, and a leader between the two as on the twin. */
  function placeTags(P) {
    if (!model) return
    const desk = frame.mode === 'desk'
    const plan = P.cp < 0.2
    const spec = [
      { id: 'queue', at: [G.rows.east, plan ? 0 : 0.95, G.rows.z[0]], off: desk ? [128, -44] : [64, -52], half: [62, 24] },
      { id: 'aisle', at: [model.foot.x0, 0, Math.max(a.depth / 2, 0.08)], off: desk ? [-150, -70] : [-64, 50], half: [58, 24] },
      { id: 'clear', at: [model.foot.x1 + 1.1, 0, (a.depth + G.aisle.z1) / 2], off: [0, 0], half: [40, 14] },
    ]
    const out = []
    for (const t of spec) {
      const [ax, ay] = P.pt(...t.at)
      const x = clamp(ax + t.off[0], frame.hole.x + t.half[0] + 4, frame.hole.x + frame.hole.w - t.half[0] - 4)
      const y = clamp(ay + t.off[1], frame.full.y + t.half[1] + 6, frame.full.y + frame.full.h - t.half[1] - 6)
      if (t.off[0] || t.off[1]) {
        ctx.beginPath()
        ctx.moveTo(ax, ay); ctx.lineTo(x, y)
        ctx.strokeStyle = T.ink
        ctx.lineWidth = 1.25
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(ax, ay, 4, 0, TAU)
        ctx.fillStyle = T.card
        ctx.fill()
        ctx.strokeStyle = t.id === 'aisle' ? (a.spill > 0.5 ? T.spilling : T.clear) : T.ink
        ctx.lineWidth = 1.75
        ctx.stroke()
      }
      out.push({ id: t.id, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 })
    }
    const key = out.map((t) => `${t.x},${t.y}`).join()
    if (key !== lastTagKey) { lastTagKey = key; onTags(out) }
  }

  // ---- loop ------------------------------------------------------------------------------------------------------

  function tick(now) {
    raf = 0
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    const instant = still.matches
    if (!instant) simT += dt * SIM_RATE
    const moving = stepCamera(dt, instant) | stepScene(dt, instant)
    render()
    if (visible && (moving || (!instant && model))) request()
    else last = 0
  }
  function request() { if (!raf) raf = requestAnimationFrame(tick) }

  function resize() {
    const box = canvas.getBoundingClientRect()
    const nextDpr = Math.min(2, window.devicePixelRatio || 1)
    if (Math.round(box.width) === w && Math.round(box.height) === h && nextDpr === dpr) return
    w = Math.max(1, Math.round(box.width)); h = Math.max(1, Math.round(box.height)); dpr = nextDpr
    for (const cv of [canvas, base]) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
    baseKey = ''
  }

  // ---- input -----------------------------------------------------------------------------------------------------

  let drag = null
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: user.yaw, pitch: user.pitch, touch: e.pointerType === 'touch' }
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('is-dragging')
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    user.yaw = clamp(drag.yaw - (e.clientX - drag.x) * 0.006, -YAW_REACH, YAW_REACH)
    if (!drag.touch) user.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.005, PITCH_MIN - POSE[viewName].pitch, 90 * DEG - POSE[viewName].pitch)
    request()
  })
  const release = (e) => { if (drag && e.pointerId === drag.id) { drag = null; canvas.classList.remove('is-dragging') } }
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('dblclick', () => { user.yaw = 0; user.pitch = 0; request() })
  canvas.addEventListener('keydown', (e) => {
    const step = 8 * DEG
    if (e.key === 'ArrowLeft') user.yaw = clamp(user.yaw + step, -YAW_REACH, YAW_REACH)
    else if (e.key === 'ArrowRight') user.yaw = clamp(user.yaw - step, -YAW_REACH, YAW_REACH)
    else if (e.key === 'ArrowUp') user.pitch = clamp(user.pitch + step, PITCH_MIN - POSE[viewName].pitch, 90 * DEG - POSE[viewName].pitch)
    else if (e.key === 'ArrowDown') user.pitch = clamp(user.pitch - step, PITCH_MIN - POSE[viewName].pitch, 90 * DEG - POSE[viewName].pitch)
    else if (e.key === 'Home') { user.yaw = 0; user.pitch = 0 }
    else return
    e.preventDefault()
    request()
  })

  const onVisibility = () => { visible = !document.hidden; if (visible) request() }
  document.addEventListener('visibilitychange', onVisibility)
  still.addEventListener('change', request)
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { baseKey = ''; request() })

  return {
    /** Stage-local rectangles: `full` is where the scene may draw, `hole` is the part no card covers. */
    setFrame(next) {
      frame = next
      resize()
      if (!camSettled && !last) stepCamera(0, true)
      request()
    },
    setModel(next, instant = false) {
      const first = !model
      model = next
      Object.assign(target, {
        dark3: next.counters >= 3 ? 1 : 0,
        up3: next.counters >= 3 || next.cashier ? 1 : 0,
        legUsed: next.places > PLACES ? 1 : 0,
        legShown: next.places > PLACES || next.space ? 1 : 0,
        depth: next.depth,
        spill: next.spill > 0 ? 1 : 0,
        speed: next.speed,
      })
      setPeople(first || instant || still.matches)
      if (first || instant) { Object.assign(a, target); stepCamera(0, true) }
      lastTagKey = ''
      request()
    },
    setView(name) {
      if (!POSE[name]) return
      viewName = name
      user.yaw = 0
      user.pitch = 0
      request()
    },
    replay() { simT = 0; request() },
    /** Where the walkers' clock stands, for the checks. */
    get time() { return simT },
    refresh() { baseKey = ''; resize(); request() },
    destroy() {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
    },
  }
}
