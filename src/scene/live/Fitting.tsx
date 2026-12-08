/**
 * Live state of the eight fitting rooms. The curtain carries the state by
 * shape (drawn open is free, closed is occupied, half drawn with a tag means
 * vacated but not yet verified ready) and the door lamp repeats it in colour.
 * The display at the lane entrance shows free rooms as one numeral, and a
 * ring marks the attendant post when it is staffed. No camera, ever.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry,
} from 'three'
import { FITTING_ATTENDANT_POST, FITTING_DISPLAY, FITTING_ROOM_COUNT, fittingRoomCentre } from '../../sim/layout'
import type { RoomState } from '../../sim/types'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import type { Theme } from '../../theme/tokens'
import { CUBICLE } from '../dims'
import { FloorMarks, MARK_POST } from './floorMarks'
import { createScreen, drawFitting, whenTypeReady, type Screen } from './screens'
import { C, LAYER, LIT, PROP, ambientTime, damp, isUncertain } from './shared'

export interface FittingProps { arm: Arm }

const ROOMS = FITTING_ROOM_COUNT
const COLS = 26
const ROWS = 4
const VERTS = (COLS + 1) * ROWS
const WIDTH_M = CUBICLE.doorWidth - 0.02
const TOP_Y = PROP.curtainTopY - 0.02
const HEM_Y = 0.09
const TRIM_M = 0.17
const DOOR_Z = CUBICLE.doorZ - CUBICLE.panel / 2
const FOLDS = 6.5
/** How far the curtain is drawn back: closed when occupied, half when waiting for a reset, open when free. */
const DRAWN: Record<RoomState, number> = { occupied: 0, reset: 0.52, free: 1 }
const LAMP: Record<RoomState, Color> = { free: C.clear, occupied: C.ink, reset: C.building }
const DISPLAY = { w: 0.56, h: 0.7, turn: Math.PI / 4 }

interface Rig {
  curtains: Mesh<BufferGeometry, MeshStandardMaterial>
  rails: InstancedMesh<BoxGeometry, MeshStandardMaterial>
  lamps: InstancedMesh<SphereGeometry, MeshBasicMaterial>
  tags: InstancedMesh<BoxGeometry, MeshBasicMaterial>
  display: Mesh<BoxGeometry, MeshStandardMaterial>
  screen: Screen
  post: FloorMarks
  drawn: Float32Array
  tag: Float32Array
  lampColor: Color[]
  dispose: () => void
}

/** Writes one curtain's vertices for how far it is drawn back. It gathers toward alternate jambs room to room. */
function shapeCurtain(geo: BufferGeometry, room: number, drawn: number): void {
  const pos = (geo.getAttribute('position') as BufferAttribute).array as Float32Array
  const nor = (geo.getAttribute('normal') as BufferAttribute).array as Float32Array
  const cx = fittingRoomCentre(room)[0]
  const left = cx - WIDTH_M / 2
  const gatherLeft = room % 2 === 0
  const span = 1 - 0.82 * drawn
  const depth = 0.018 + 0.045 * drawn
  const phase = room * 1.9
  for (let c = 0; c <= COLS; c++) {
    const u = c / COLS
    const along = gatherLeft ? u * span : 1 - (1 - u) * span
    const wave = u * FOLDS * Math.PI * 2 + phase
    const dz = depth * FOLDS * Math.PI * 2 * Math.cos(wave)
    const dx = WIDTH_M * span
    const len = Math.hypot(dx, dz)
    for (let r = 0; r < ROWS; r++) {
      const y = r === 0 ? HEM_Y : r === 3 ? TOP_Y : HEM_Y + TRIM_M
      // The cloth hangs fuller toward the hem.
      const flare = r === 0 ? 1.35 : r === 3 ? 0.7 : 1.2
      const o = (room * VERTS + r * (COLS + 1) + c) * 3
      pos[o] = left + along * WIDTH_M
      pos[o + 1] = y
      pos[o + 2] = DOOR_Z + depth * flare * Math.sin(wave)
      nor[o] = (-dz * flare) / len
      nor[o + 1] = 0
      nor[o + 2] = dx / len
    }
  }
}

function paintTrim(geo: BufferGeometry, theme: Theme): void {
  const attr = geo.getAttribute('color') as BufferAttribute
  const col = attr.array as Float32Array
  const trim = theme === 'cny' ? LIT.maroon : LIT.raya
  for (let room = 0; room < ROOMS; room++) {
    for (let r = 0; r < ROWS; r++) {
      const tone = r < 2 ? trim : LIT.stone
      for (let c = 0; c <= COLS; c++) {
        const o = (room * VERTS + r * (COLS + 1) + c) * 3
        col[o] = tone.r; col[o + 1] = tone.g; col[o + 2] = tone.b
      }
    }
  }
  attr.needsUpdate = true
}

function createCurtainGeometry(): BufferGeometry {
  const geo = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(ROOMS * VERTS * 3), 3)
  const normal = new BufferAttribute(new Float32Array(ROOMS * VERTS * 3), 3)
  position.setUsage(DynamicDrawUsage)
  normal.setUsage(DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setAttribute('normal', normal)
  geo.setAttribute('color', new BufferAttribute(new Float32Array(ROOMS * VERTS * 3), 3))
  const index: number[] = []
  for (let room = 0; room < ROOMS; room++) {
    // Rows 0 to 1 are the trim band, rows 2 to 3 the body. Rows 1 and 2 share a height so the colour edge is hard.
    for (const r of [0, 2]) {
      for (let c = 0; c < COLS; c++) {
        const a = room * VERTS + r * (COLS + 1) + c
        const b = a + COLS + 1
        index.push(a, a + 1, b + 1, a, b + 1, b)
      }
    }
  }
  geo.setIndex(index)
  return geo
}

function createRig(): Rig {
  const curtainGeometry = createCurtainGeometry()
  for (let i = 0; i < ROOMS; i++) shapeCurtain(curtainGeometry, i, 0)
  const fabric = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: DoubleSide })
  const curtains = new Mesh(curtainGeometry, fabric)
  curtains.castShadow = true
  curtains.receiveShadow = true
  curtains.frustumCulled = false

  const ink = new MeshStandardMaterial({ color: LIT.ink, roughness: 0.38, metalness: 0 })
  const railGeometry = new BoxGeometry(CUBICLE.doorWidth, 0.022, 0.022)
  const rails = new InstancedMesh(railGeometry, ink, ROOMS)
  const lampGeometry = new SphereGeometry(0.09, 18, 12)
  const lampMaterial = new MeshBasicMaterial()
  const lamps = new InstancedMesh(lampGeometry, lampMaterial, ROOMS)
  const tagGeometry = new BoxGeometry(0.15, 0.2, 0.014)
  const tagMaterial = new MeshBasicMaterial({ color: C.building })
  const tags = new InstancedMesh(tagGeometry, tagMaterial, ROOMS)
  const m = new Matrix4()
  const lampColor: Color[] = []
  for (let i = 0; i < ROOMS; i++) {
    const cx = fittingRoomCentre(i)[0]
    rails.setMatrixAt(i, m.makeTranslation(cx, TOP_Y + 0.004, DOOR_Z))
    lamps.setMatrixAt(i, m.makeScale(1, 0.8, 1).setPosition(cx, CUBICLE.lampY - 0.03, DOOR_Z))
    lamps.setColorAt(i, C.ink)
    tags.setMatrixAt(i, m.makeScale(0, 0, 0))
    lampColor.push(new Color().copy(C.ink))
  }
  tags.instanceMatrix.setUsage(DynamicDrawUsage)
  lamps.instanceColor?.setUsage(DynamicDrawUsage)

  const screen = createScreen(256, 320)
  const panelGeometry = new PlaneGeometry(DISPLAY.w, DISPLAY.h)
  const panelMaterial = new MeshBasicMaterial({ map: screen.texture })
  const panel = new Mesh(panelGeometry, panelMaterial)
  const backGeometry = new BoxGeometry(DISPLAY.w + 0.05, DISPLAY.h + 0.05, 0.04)
  const display = new Mesh(backGeometry, ink)
  // Turned toward the aisle people arrive from, which is also toward the usual camera.
  display.position.set(FITTING_DISPLAY[0], PROP.standTopY + DISPLAY.h / 2 + 0.03, FITTING_DISPLAY[1])
  display.rotation.y = DISPLAY.turn
  display.castShadow = true
  panel.position.z = 0.0215
  display.add(panel)

  const post = new FloorMarks(1, 4)
  return {
    curtains, rails, lamps, tags, display, screen, post,
    drawn: new Float32Array(ROOMS),
    tag: new Float32Array(ROOMS),
    lampColor,
    dispose: () => {
      curtainGeometry.dispose()
      railGeometry.dispose()
      lampGeometry.dispose()
      tagGeometry.dispose()
      panelGeometry.dispose()
      backGeometry.dispose()
      fabric.dispose()
      ink.dispose()
      lampMaterial.dispose()
      tagMaterial.dispose()
      panelMaterial.dispose()
      screen.texture.dispose()
      post.dispose()
    },
  }
}

const matrix = new Matrix4()

export function Fitting({ arm }: FittingProps): ReactNode {
  const theme = useApp((s) => s.theme)
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ primed: false, displayKey: -2, attendant: 0 }), [])
  useEffect(() => {
    const cancel = whenTypeReady(() => { anim.displayKey = -2 })
    return () => {
      cancel()
      rig.dispose()
    }
  }, [rig, anim])
  useEffect(() => paintTrim(rig.curtains.geometry, theme), [rig, theme])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const fitting = snap.fitting
    const first = !anim.primed
    anim.primed = true

    let moved = false
    const lampColors = rig.lamps.instanceColor
    for (let i = 0; i < ROOMS; i++) {
      const state: RoomState = fitting.rooms[i]?.state ?? 'free'
      const target = DRAWN[state]
      const before = rig.drawn[i]
      rig.drawn[i] = first ? target : damp(before, target, 5, dt)
      if (first || Math.abs(rig.drawn[i] - before) > 1e-4) {
        shapeCurtain(rig.curtains.geometry, i, rig.drawn[i])
        moved = true
      }

      const tagTarget = state === 'reset' ? 1 : 0
      const tagBefore = rig.tag[i]
      rig.tag[i] = first ? tagTarget : damp(tagBefore, tagTarget, 8, dt)
      if (first || Math.abs(rig.tag[i] - tagBefore) > 1e-4) {
        // The tag hangs on the free edge of the half-drawn curtain.
        const cx = fittingRoomCentre(i)[0]
        const edge = (i % 2 === 0 ? 1 : -1) * (WIDTH_M * (0.5 - 0.82 * rig.drawn[i]) + 0.02)
        const s = rig.tag[i]
        matrix.makeScale(s, s, s).setPosition(cx + edge, 1.34, DOOR_Z + 0.07)
        rig.tags.setMatrixAt(i, matrix)
        rig.tags.instanceMatrix.needsUpdate = true
      }

      const colour = rig.lampColor[i]
      colour.lerp(LAMP[state], first ? 1 : 1 - Math.exp(-8 * dt))
      if (lampColors) colour.toArray(lampColors.array, i * 3)
    }
    if (lampColors) lampColors.needsUpdate = true
    if (moved) {
      rig.curtains.geometry.getAttribute('position').needsUpdate = true
      rig.curtains.geometry.getAttribute('normal').needsUpdate = true
    }

    const known = !isUncertain(snap.zones.C.quality)
    const key = known ? fitting.free : -1
    if (key !== anim.displayKey) {
      anim.displayKey = key
      drawFitting(rig.screen, fitting.free, known)
    }

    anim.attendant = first ? (fitting.attendant ? 1 : 0) : damp(anim.attendant, fitting.attendant ? 1 : 0, 6, dt)
    rig.post.begin(ambientTime())
    if (anim.attendant > 0.01) {
      rig.post.add(
        FITTING_ATTENDANT_POST[0], LAYER.route, FITTING_ATTENDANT_POST[1], 0.36 + 0.2 * anim.attendant,
        C.system, anim.attendant, MARK_POST, 0.08,
      )
    }
    rig.post.end()
  })

  return (
    <>
      <primitive object={rig.curtains} />
      <primitive object={rig.rails} />
      <primitive object={rig.lamps} />
      <primitive object={rig.tags} />
      <primitive object={rig.display} />
      <primitive object={rig.post.mesh} />
    </>
  )
}
