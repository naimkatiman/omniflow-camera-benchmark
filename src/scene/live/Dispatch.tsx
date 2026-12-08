/**
 * A dispatched task in the store: the way the staff member will walk, drawn
 * as a system-blue line that ends in one arrowhead at the destination, a
 * mark on the destination (the counter itself when the task is to open one),
 * and a ring and role tag on the person so they can be found in the crowd.
 * The line is broken into dashes while the task still waits on the phone and
 * becomes solid once it is accepted. It carries its length in metres, the
 * same number the staff phone shows, so phone and map can be checked against
 * each other. Roles only, never names.
 *
 * The role tag and the length are told to the marker placer (gaugeObstacles),
 * so no pill is ever put on one, and the route is never under a pill either.
 *
 * Staff who are held at their last seen place during an outage get the same
 * still grey ring as held shoppers.
 */
import { Navigation } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type BufferGeometry, type Camera } from 'three'
import { COUNTERS, COUNTER_SIZE } from '../../sim/layout'
import type { StaffTask, StaffView } from '../../sim/types'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { crispPosition } from './dom'
import { FloorMarks, MARK_LAST_SEEN, MARK_STANDING, MARK_TARGET } from './floorMarks'
import { addTag, beginTags, boxesTouching, obstaclesOf, projectInto, type Obstacles, type StoreObstacles } from './gaugeObstacles'
import { createRibbonGeometry, roundCornersInto, writeRibbon } from './ribbon'
import { C, GLSL_OUTPUT, LAYER, ambientTime, damp } from './shared'
import { MAX_STAFF, staffPose } from './staffPose'

export interface DispatchProps { arm: Arm }

const MAX_ROUTE_POINTS = 24
const CORNER_STEPS = 4
const CORNER_RADIUS_M = 0.7
const MAX_RIBBON_POINTS = 2 + (MAX_ROUTE_POINTS - 2) * (CORNER_STEPS + 1)
/** Half the width of the strip the line and its arrowheads are drawn in. */
const STRIP_HALF_M = 0.44
const WALKER_RING_M = 0.52
const TARGET_RADIUS_M = 0.4
const LAST_SEEN_RING_M = 0.38
/** The arrowhead's tip stops this far short of the destination, where its mark begins. */
const END_GAP_M = 0.42
/** The length is written on the line this far back from the destination, at the first of these places nobody stands on. */
const LENGTH_BACK_M = [4, 6.5, 9, 2.6, 11.5, 14]
/** The line has to run on this much past the length on the walker's side, and a route shorter than this carries none. */
const LENGTH_CLEAR_M = 1.6
const LENGTH_MIN_ROUTE_M = 5
/** Size of the length on screen, for keeping it off people before it has been laid out. */
const LENGTH_PX = { w: 44, h: 22 }
/** A length keeps its place at least this long, then moves on only if somebody stands on it. */
const LENGTH_DWELL_S = 4
const LENGTH_FADE_S = 0.22
/** Where the role tag floats: clear of the tallest staff figure's head. */
const TAG_Y = 2.02
/** When a sign or a screen is behind the head, the tag moves beside the person instead, at shoulder height. */
const TAG_SIDE_Y = 1.4
type TagSide = 'top' | 'right' | 'left'
/** The places tried, in order: above the head, then beside the person, nearer first. away is the extra length of the stem in pixels. */
const TAG_SEATS: readonly { side: TagSide; away: number }[] = [
  { side: 'top', away: 0 },
  { side: 'right', away: 0 }, { side: 'left', away: 0 },
  { side: 'right', away: 28 }, { side: 'left', away: 28 },
  { side: 'right', away: 56 }, { side: 'left', away: 56 },
]
/** Offsets the stylesheet gives the tag from its anchor (dom.ts), and the clear space kept round a prop. */
const TAG_LIFT_PX = 13
const TAG_ASIDE_PX = 16
const TAG_PROP_GAP_PX = 4
const SLOTS = Array.from({ length: MAX_STAFF }, (_, i) => i)
const COUNTER_OF: Partial<Record<StaffTask, number>> = { counter1: 0, counter2: 1, counter3: 2 }
/** Outline round a counter and the place its cashier stands, east of it. */
const BAY = { west: COUNTER_SIZE.w / 2 + 0.16, east: COUNTER_SIZE.w / 2 + 0.86, halfDepth: COUNTER_SIZE.d / 2 + 0.16 }

const routeVertex = /* glsl */ `
  attribute vec2 aLine;
  varying vec2 vLine;
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const routeFragment = /* glsl */ `
  uniform float uAlpha;
  uniform float uLength;
  uniform float uPlanned;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vLine;
  const float STRIP_HALF_M = ${STRIP_HALF_M.toFixed(3)};
  const float LINE_HALF_M = 0.075;
  const float CASING_M = 0.04;
  const float DASH_PERIOD_M = 0.62;
  const float DASH_HALF_M = 0.19;
  const float HEAD_LENGTH_M = 0.95;
  const float HEAD_HALF_M = 0.4;
  const float END_GAP_M = ${END_GAP_M.toFixed(2)};
  void main() {
    float across = abs(vLine.y) * STRIP_HALF_M;
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * STRIP_HALF_M);
    // Measured back from the destination, so the pattern stays put on the floor while the walker shortens the line.
    float along = vLine.x - uLength;

    // One arrowhead, at the destination: a solid triangle with its tip where the destination's mark begins.
    float back = (-END_GAP_M - along) / HEAD_LENGTH_M;
    float slope = HEAD_LENGTH_M / length(vec2(HEAD_LENGTH_M, HEAD_HALF_M));
    float headD = max((across - HEAD_HALF_M * back) * slope, (back - 1.0) * HEAD_LENGTH_M);

    // Still waiting on the phone: the line is a row of dashes. Accepted: one solid line. It ends inside the arrowhead.
    float dashCell = abs(fract(along / DASH_PERIOD_M) - 0.5) * DASH_PERIOD_M;
    float lineD = max(across - LINE_HALF_M, mix(-1.0, dashCell - DASH_HALF_M, uPlanned));
    lineD = max(lineD, along + END_GAP_M + HEAD_LENGTH_M * 0.5);

    float d = min(lineD, headD);
    float inner = 1.0 - smoothstep(-aa, aa, d);
    float outer = 1.0 - smoothstep(-aa, aa, d - CASING_M);
    // Clear of the ring round the walker.
    float ends = smoothstep(${(WALKER_RING_M + 0.06).toFixed(2)}, ${(WALKER_RING_M + 0.26).toFixed(2)}, vLine.x);
    gl_FragColor = vec4(mix(uCasing, uColor, inner), max(inner, outer * 0.92) * ends * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

const bayVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const bayFragment = /* glsl */ `
  uniform vec2 uSize;
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  const float CORNER_M = 0.22;
  const float STROKE_M = 0.13;
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    vec2 q = abs(p) - uSize * 0.5 + CORNER_M;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER_M;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float stroke = smoothstep(-STROKE_M - aa, -STROKE_M, d) * inside;
    gl_FragColor = vec4(uColor, max(stroke, inside * 0.22) * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface Route {
  mesh: Mesh<BufferGeometry, ShaderMaterial>
  alpha: number
  planned: number
  endX: number
  endZ: number
  /** Index of the counter the route leads to, or -1 for a place on the floor. */
  counter: number
}

interface Bay { mesh: Mesh<PlaneGeometry, ShaderMaterial>; alpha: number }

interface Rig {
  routes: Route[]
  bays: Bay[]
  marks: FloorMarks
  dispose: () => void
}

function createRig(): Rig {
  const routes: Route[] = SLOTS.map(() => {
    const material = new ShaderMaterial({
      vertexShader: routeVertex,
      fragmentShader: routeFragment,
      uniforms: {
        uAlpha: { value: 0 }, uLength: { value: 0 }, uPlanned: { value: 0 },
        uColor: { value: C.system }, uCasing: { value: C.card },
      },
      transparent: true,
      depthWrite: false,
    })
    const mesh = new Mesh(createRibbonGeometry(MAX_RIBBON_POINTS), material)
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = 5
    return { mesh, alpha: 0, planned: 0, endX: 0, endZ: 0, counter: -1 }
  })

  const bayGeometry = new PlaneGeometry(1, 1)
  bayGeometry.rotateX(-Math.PI / 2)
  const bays: Bay[] = COUNTERS.map((c) => {
    const w = BAY.west + BAY.east
    const d = BAY.halfDepth * 2
    const material = new ShaderMaterial({
      vertexShader: bayVertex,
      fragmentShader: bayFragment,
      uniforms: { uSize: { value: new Vector2(w, d) }, uColor: { value: C.system }, uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
    })
    const mesh = new Mesh(bayGeometry, material)
    mesh.position.set(c.x + (BAY.east - BAY.west) / 2, LAYER.route, c.z)
    mesh.scale.set(w, 1, d)
    mesh.renderOrder = 5
    mesh.visible = false
    return { mesh, alpha: 0 }
  })

  // One ring per walker, one mark per destination and one last-seen ring per held person.
  const marks = new FloorMarks(MAX_STAFF * 2, 5)
  return {
    routes, bays, marks,
    dispose: () => {
      marks.dispose()
      bayGeometry.dispose()
      for (const r of routes) {
        r.mesh.geometry.dispose()
        r.mesh.material.dispose()
      }
      for (const b of bays) b.mesh.material.dispose()
    },
  }
}

function hasRoute(s: StaffView): boolean {
  return s.taskState !== 'working' && s.route.length > 0
}

function onDispatchedTask(s: StaffView): boolean {
  return s.taskState !== 'working' || s.incidentId !== null
}

// Reused every frame: the frame loop allocates nothing.
const rawPts = new Float32Array(MAX_ROUTE_POINTS * 2)
const routePts = new Float32Array(MAX_RIBBON_POINTS * 2)
const bayWanted = new Uint8Array(COUNTERS.length)

/** Copies the walker's position and the remaining route into rawPts, dropping points that coincide. Returns the point count. */
function collectRoute(x: number, z: number, route: [number, number][]): number {
  rawPts[0] = x
  rawPts[1] = z
  let n = 1
  for (let i = 0; i < route.length && n < MAX_ROUTE_POINTS; i++) {
    const px = route[i][0]
    const pz = route[i][1]
    if (Math.hypot(px - rawPts[n * 2 - 2], pz - rawPts[n * 2 - 1]) < 0.12) continue
    rawPts[n * 2] = px
    rawPts[n * 2 + 1] = pz
    n++
  }
  return n
}

const tagPoint = new Vector3()
/** Where a tag would be on screen. Filled by tagOnProp. */
const tagBox = { left: 0, top: 0, right: 0, bottom: 0 }

/** Would the tag, in this seat beside a person at (x, z), lie on a sign or a screen? Leaves the tag's place on screen in tagBox. */
function tagOnProp(
  seat: number, x: number, z: number, w: number, h: number, anchor: Group, camera: Camera, size: { width: number; height: number }, props: Obstacles,
): boolean {
  const { side, away } = TAG_SEATS[seat]
  tagPoint.set(x, side === 'top' ? TAG_Y : TAG_SIDE_Y, z)
  if (anchor.parent) tagPoint.applyMatrix4(anchor.parent.matrixWorld)
  tagPoint.project(camera)
  const px = (tagPoint.x * 0.5 + 0.5) * size.width
  const py = (-tagPoint.y * 0.5 + 0.5) * size.height
  const left = side === 'top' ? px - w / 2 : side === 'right' ? px + TAG_ASIDE_PX + away : px - TAG_ASIDE_PX - away - w
  const top = side === 'top' ? py - TAG_LIFT_PX - h : py - h / 2
  tagBox.left = left
  tagBox.top = top
  tagBox.right = left + w
  tagBox.bottom = top + h
  for (let i = 0; i < props.propN; i++) {
    const o = i * 4
    if (
      left < props.props[o + 2] + TAG_PROP_GAP_PX && left + w > props.props[o] - TAG_PROP_GAP_PX
      && top < props.props[o + 3] + TAG_PROP_GAP_PX && top + h > props.props[o + 1] - TAG_PROP_GAP_PX
    ) return true
  }
  return false
}

/** Metres still to walk, counted the way the staff phone counts them (StaffPhone.tsx), so both show one number. */
function routeLength(s: StaffView): number {
  let fromX = s.x
  let fromZ = s.z
  let total = 0
  for (const to of s.route) {
    total += Math.hypot(to[0] - fromX, to[1] - fromZ)
    fromX = to[0]
    fromZ = to[1]
  }
  return total
}

const linePoint = { x: 0, z: 0 }

/** The point of the drawn line `back` metres before its end. Fills linePoint; false when the line is shorter than that. */
function pointBack(count: number, back: number): boolean {
  let left = back
  for (let i = count - 1; i > 0; i--) {
    const ax = routePts[i * 2], az = routePts[i * 2 + 1]
    const bx = routePts[i * 2 - 2], bz = routePts[i * 2 - 1]
    const seg = Math.hypot(bx - ax, bz - az)
    if (seg >= left && seg > 1e-6) {
      linePoint.x = ax + ((bx - ax) * left) / seg
      linePoint.z = az + ((bz - az) * left) / seg
      return true
    }
    left -= seg
  }
  return false
}

/** Would the length, written at linePoint, lie on a person, a sign or a staff tag? Leaves its place on screen in tagBox. */
function lengthCovers(o: StoreObstacles, w: number, h: number, keep: boolean): boolean {
  const at = projectInto(o, linePoint.x, LAYER.route, linePoint.z)
  if (!at.ok) return true
  tagBox.left = at.x - w / 2
  tagBox.top = at.y - h / 2
  tagBox.right = at.x + w / 2
  tagBox.bottom = at.y + h / 2
  // A place it already has is given up once somebody is properly on it, not at the first pixel.
  const pad = keep ? -3 : 5
  return boxesTouching(o.people, o.peopleN, tagBox.left, tagBox.top, tagBox.right, tagBox.bottom, pad) > 0
    || boxesTouching(o.props, o.propN, tagBox.left, tagBox.top, tagBox.right, tagBox.bottom, pad) > 0
    || boxesTouching(o.tags, o.tagN, tagBox.left, tagBox.top, tagBox.right, tagBox.bottom, pad) > 0
}

export function Dispatch({ arm }: DispatchProps): ReactNode {
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ stamp: -1 }), [])
  const tagAnchors = useRef<(Group | null)[]>([])
  const tags = useRef<(HTMLDivElement | null)[]>([])
  const tagLabels = useRef<(HTMLSpanElement | null)[]>([])
  const tagSides = useRef<(HTMLDivElement | null)[]>([])
  const tagState = useMemo(() => SLOTS.map(() => ({ text: '', show: '', tone: '', seat: 0, w: 0, h: 0 })), [])
  const lengthAnchors = useRef<(Group | null)[]>([])
  const lengths = useRef<(HTMLDivElement | null)[]>([])
  const lengthValues = useRef<(HTMLSpanElement | null)[]>([])
  /** at: which of LENGTH_BACK_M the length is written at, or -1. since: when it took that place. hiddenAt: when it last began to fade out. */
  const lengthState = useMemo(() => SLOTS.map(() => ({ text: '', show: '', tone: '', at: -1, since: 0, hiddenAt: -Infinity })), [])
  useEffect(() => rig.dispose, [rig])
  const showRoutes = arm === 'main'

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const staff = liveSnapshot(arm).staff
    // The phone draws from the interface's copy of the snapshot: the length on the line is counted from the same one.
    const uiStaff = useApp.getState().snap.staff
    const props = obstaclesOf(arm)
    const nowS = performance.now() / 1000
    const pose = staffPose(arm)
    // Nothing is drawn until the staff layer reports where its figures are: a ring beside the feet is worse than none.
    const posed = pose.stamp !== anim.stamp
    anim.stamp = pose.stamp
    const t = ambientTime()
    const n = posed ? Math.min(staff.length, MAX_STAFF) : 0
    bayWanted.fill(0)
    rig.marks.begin(t)
    beginTags(props)
    // Every role tag first, so a length written on a line stays off all of them.
    for (let i = 0; i < n; i++) {
      const st = tagState[i]
      const anchor = tagAnchors.current[i]
      if (!showRoutes || !anchor || st.w === 0 || !onDispatchedTask(staff[i])) continue
      tagOnProp(st.seat, pose.x[i], pose.z[i], st.w, st.h, anchor, state.camera, state.size, props)
      addTag(props, tagBox.left, tagBox.top, tagBox.right, tagBox.bottom)
    }
    for (let i = 0; i < n; i++) {
      const s = staff[i]
      const x = pose.x[i]
      const z = pose.z[i]
      if (pose.held[i] === 1) rig.marks.add(x, LAYER.disc, z, LAST_SEEN_RING_M, C.uncertain, 1, MARK_LAST_SEEN, 0.1)

      const route = rig.routes[i]
      const active = showRoutes && hasRoute(s)
      route.alpha = damp(route.alpha, active ? 1 : 0, 7, dt)
      // Points of the line as drawn, in routePts until the next person's line is worked out.
      let count = 0
      if (active) {
        count = roundCornersInto(rawPts, collectRoute(x, z, s.route), CORNER_RADIUS_M, CORNER_STEPS, routePts)
        route.mesh.material.uniforms.uLength.value = writeRibbon(route.mesh.geometry, routePts, count, STRIP_HALF_M, LAYER.route)
        route.endX = routePts[count * 2 - 2]
        route.endZ = routePts[count * 2 - 1]
        route.counter = COUNTER_OF[s.task] ?? -1
        route.planned = damp(route.planned, s.taskState === 'assigned' ? 1 : 0, 9, dt)
        if (route.counter >= 0) bayWanted[route.counter] = 1
      }
      // The length of the way, written on the line: at a place measured back from the destination, so it stays put
      // on the floor while the walker comes nearer, and off anybody who stands on the line.
      const length = lengths.current[i]
      const lengthAnchor = lengthAnchors.current[i]
      const lengthValue = lengthValues.current[i]
      if (length && lengthAnchor && lengthValue) {
        const ls = lengthState[i]
        const ui = i < uiStaff.length ? uiStaff[i] : null
        const metres = ui !== null && active && ui.id === s.id ? routeLength(ui) : 0
        const drawn = active ? route.mesh.material.uniforms.uLength.value as number : 0
        let at = -1
        const w = length.offsetWidth || LENGTH_PX.w
        const h = length.offsetHeight || LENGTH_PX.h
        if (metres >= LENGTH_MIN_ROUTE_M) {
          const fits = (k: number): boolean => LENGTH_BACK_M[k] + LENGTH_CLEAR_M <= drawn && pointBack(count, LENGTH_BACK_M[k])
          // The place it has is kept while it fits and nobody stands on it, and for a few seconds even then.
          if (ls.at >= 0 && fits(ls.at) && (!lengthCovers(props, w, h, true) || nowS - ls.since < LENGTH_DWELL_S)) at = ls.at
          for (let k = 0; at < 0 && k < LENGTH_BACK_M.length; k++) {
            if (fits(k) && !lengthCovers(props, w, h, false)) at = k
          }
          // Somebody on every place: it stays where it was instead of trading one covered place for another.
          if (at < 0 && ls.at >= 0 && fits(ls.at)) at = ls.at
          if (at >= 0 && at !== ls.at) {
            // A change of place is a fade out here and a fade in there, never a slide across the floor.
            if (ls.at >= 0 && ls.show === '1') ls.hiddenAt = nowS
            ls.at = at
            ls.since = nowS
          }
        }
        if (at < 0) ls.at = -1
        const fading = nowS - ls.hiddenAt < LENGTH_FADE_S
        if (at >= 0 && !fading && pointBack(count, LENGTH_BACK_M[at])) {
          lengthAnchor.position.set(linePoint.x, LAYER.route, linePoint.z)
          lengthCovers(props, w, h, true)
          const index = addTag(props, tagBox.left, tagBox.top, tagBox.right, tagBox.bottom)
          if (props.lengthTag === undefined || props.lengthTag < 0) props.lengthTag = index
          const text = String(Math.round(metres))
          if (ls.text !== text) { ls.text = text; lengthValue.textContent = text }
        }
        const show = at >= 0 && !fading ? '1' : '0'
        const tone = s.taskState === 'assigned' ? 'asked' : 'going'
        if (ls.show !== show) { ls.show = show; length.dataset.show = show }
        if (ls.tone !== tone) { ls.tone = tone; length.dataset.tone = tone }
      }
      route.mesh.visible = route.alpha > 0.01
      if (route.mesh.visible) {
        const u = route.mesh.material.uniforms
        u.uAlpha.value = route.alpha
        u.uPlanned.value = route.planned
        rig.marks.add(x, LAYER.disc, z, WALKER_RING_M * (0.7 + 0.3 * route.alpha), C.system, route.alpha, MARK_STANDING, 0.16)
        if (route.counter < 0) {
          rig.marks.add(route.endX, LAYER.route, route.endZ, TARGET_RADIUS_M * (0.6 + 0.4 * route.alpha), C.system, route.alpha, MARK_TARGET, 0)
        }
      }

      const tagged = showRoutes && onDispatchedTask(s)
      // A hidden tag stays where it was: moving it would cost a style write per person per frame for nothing.
      const anchor = tagAnchors.current[i]
      const tag = tags.current[i]
      const label = tagLabels.current[i]
      if (tag && label) {
        const st = tagState[i]
        const show = tagged ? '1' : '0'
        const tone = s.taskState === 'assigned' ? 'asked' : 'going'
        if (st.text !== s.id) {
          st.text = s.id
          label.textContent = s.id
          st.w = tag.offsetWidth
          st.h = tag.offsetHeight
        }
        if (anchor && tagged) {
          // Above the head unless that would cover a sign or a screen. A seat beside the person is kept while it
          // stays clear and the place above the head is still taken, so the tag does not hop about.
          let seat = st.seat
          if (!tagOnProp(0, x, z, st.w, st.h, anchor, state.camera, state.size, props)) {
            seat = 0
          } else if (tagOnProp(seat, x, z, st.w, st.h, anchor, state.camera, state.size, props)) {
            seat = 0
            for (let k = 1; k < TAG_SEATS.length; k++) {
              if (!tagOnProp(k, x, z, st.w, st.h, anchor, state.camera, state.size, props)) { seat = k; break }
            }
          }
          if (seat !== st.seat) {
            st.seat = seat
            const holder = tagSides.current[i]
            if (holder) {
              holder.dataset.side = TAG_SEATS[seat].side
              holder.style.setProperty('--ofl-away', `${TAG_SEATS[seat].away}px`)
            }
          }
          anchor.position.set(x, TAG_SEATS[seat].side === 'top' ? TAG_Y : TAG_SIDE_Y, z)
        }
        if (st.show !== show) { st.show = show; tag.dataset.show = show }
        if (st.tone !== tone) { st.tone = tone; tag.dataset.tone = tone }
      }
    }
    for (let i = n; i < MAX_STAFF; i++) {
      rig.routes[i].alpha = 0
      rig.routes[i].mesh.visible = false
      const tag = tags.current[i]
      if (tag && tagState[i].show !== '0') { tagState[i].show = '0'; tag.dataset.show = '0' }
      const length = lengths.current[i]
      if (length && lengthState[i].show !== '0') { lengthState[i].show = '0'; lengthState[i].at = -1; length.dataset.show = '0' }
    }
    rig.marks.end()

    for (let c = 0; c < rig.bays.length; c++) {
      const bay = rig.bays[c]
      bay.alpha = damp(bay.alpha, bayWanted[c], 7, dt)
      bay.mesh.visible = bay.alpha > 0.01
      // The counter somebody is on the way to breathes slowly, so the eye finds the end of the line.
      bay.mesh.material.uniforms.uAlpha.value = bay.alpha * (0.86 + 0.14 * Math.cos(t * 2.4))
    }
  })

  return (
    <>
      <primitive object={rig.marks.mesh} />
      {showRoutes && rig.routes.map((r, i) => <primitive key={i} object={r.mesh} />)}
      {showRoutes && rig.bays.map((b, i) => <primitive key={i} object={b.mesh} />)}
      {showRoutes && SLOTS.map((i) => (
        <group key={i} ref={(g) => { tagAnchors.current[i] = g }}>
          <Html zIndexRange={[0, 0]} calculatePosition={crispPosition} style={{ pointerEvents: 'none' }}>
            <div className="ofl-anchor" data-side="top" ref={(el) => { tagSides.current[i] = el }}>
              <div className="ofl-tag" data-show="0" data-tone="going" ref={(el) => { tags.current[i] = el }}>
                <Navigation size={12} strokeWidth={2.6} />
                <span ref={(el) => { tagLabels.current[i] = el }} />
              </div>
            </div>
          </Html>
        </group>
      ))}
      {showRoutes && SLOTS.map((i) => (
        <group key={i} ref={(g) => { lengthAnchors.current[i] = g }}>
          <Html zIndexRange={[0, 0]} calculatePosition={crispPosition} style={{ pointerEvents: 'none' }}>
            <div className="ofl-anchor" data-side="on">
              <div className="ofl-length" data-show="0" data-tone="going" ref={(el) => { lengths.current[i] = el }}>
                <span ref={(el) => { lengthValues.current[i] = el }} />
                <i>m</i>
              </div>
            </div>
          </Html>
        </group>
      ))}
    </>
  )
}
