import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { ExtrudeGeometry, MeshBasicMaterial, Path, PlaneGeometry, Shape, type BufferGeometry, type Mesh, type MeshStandardMaterial } from 'three'
import { ENTRANCE, STORE, WALKWAY, ZONES, ZONE_ORDER, type Rect } from '../sim/layout'
import type { StageId } from '../sim/types'
import { useApp } from '../state/store'
import { borderIdle, borderInk, borderSelected } from './materials'

/** Things on the floor a pointer can pick: the four zones, the walkway and the entrance mat. */
type AreaKey = 'A' | 'B' | 'C' | 'D' | 'W' | 'E'

interface Area { key: AreaKey; rect: Rect; stage: StageId; /** Zones carry an ink hairline at rest; the walkway and entrance show theirs only when touched. */ outlined: boolean }

const ENTRANCE_MAT: Rect = { x0: ENTRANCE.x0, z0: WALKWAY.z1, x1: ENTRANCE.x1, z1: STORE.z1 }

const AREAS: Area[] = [
  // Checked in this order: the entrance mat sits inside nothing, the zones never overlap the walkway.
  { key: 'E', rect: ENTRANCE_MAT, stage: 'enter', outlined: false },
  { key: 'W', rect: WALKWAY, stage: 'pay', outlined: false },
  ...ZONE_ORDER.map((id): Area => ({ key: id, rect: ZONES[id].rect, stage: id === 'C' ? 'fit' : id === 'D' ? 'pay' : 'browse', outlined: true })),
]

function areaAt(x: number, z: number): Area | null {
  for (const a of AREAS) if (x >= a.rect.x0 && x <= a.rect.x1 && z >= a.rect.z0 && z <= a.rect.z1) return a
  return null
}

const HAIRLINE = 0.04
const REST_Y = 0.004
const LIFT_Y = 0.11
const THICKNESS = 0.007

/** A flat picture-frame on the floor, drawn inside the rectangle's edge. */
function frameGeometry(r: Rect): BufferGeometry {
  // Plan drawn with shape y standing in for -z, then laid flat.
  const outer = new Shape()
  outer.moveTo(r.x0, -r.z1)
  outer.lineTo(r.x1, -r.z1)
  outer.lineTo(r.x1, -r.z0)
  outer.lineTo(r.x0, -r.z0)
  outer.closePath()
  const hole = new Path()
  hole.moveTo(r.x0 + HAIRLINE, -r.z1 + HAIRLINE)
  hole.lineTo(r.x0 + HAIRLINE, -r.z0 - HAIRLINE)
  hole.lineTo(r.x1 - HAIRLINE, -r.z0 - HAIRLINE)
  hole.lineTo(r.x1 - HAIRLINE, -r.z1 + HAIRLINE)
  hole.closePath()
  outer.holes.push(hole)
  return new ExtrudeGeometry(outer, { depth: THICKNESS, bevelEnabled: false }).rotateX(-Math.PI / 2)
}

const hitGeometry = new PlaneGeometry(STORE.x1 - STORE.x0, STORE.z1 - STORE.z0).rotateX(-Math.PI / 2)
/** Never drawn; it only gives the pointer something to hit. */
const hitMaterial = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })

interface BorderProps { area: Area; hovered: boolean; selected: boolean }

/** The hairline around one area. It rises off the floor under the pointer and turns system blue when its stage is selected. */
function Border({ area, hovered, selected }: BorderProps): ReactNode {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => frameGeometry(area.rect), [area])
  const material = useMemo<MeshStandardMaterial>(() => {
    const m = borderInk.clone()
    m.transparent = !area.outlined
    m.opacity = area.outlined ? 1 : 0
    return m
  }, [area])
  const state = useRef({ lift: 0, tint: 0, shown: area.outlined ? 1 : 0 })
  const shot = useApp((s) => s.shot)

  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])

  useFrame((_, dt) => {
    const m = mesh.current
    if (!m) return
    const s = state.current
    const liftGoal = hovered ? 1 : 0
    const tintGoal = selected ? 1 : 0
    const shownGoal = area.outlined || hovered || selected ? 1 : 0
    // About 280 ms to settle, no bounce. Stills cut straight to the resting pose.
    const k = shot !== null ? 1 : 1 - Math.exp(-dt * 13)
    if (Math.abs(liftGoal - s.lift) + Math.abs(tintGoal - s.tint) + Math.abs(shownGoal - s.shown) < 1e-4) return
    s.lift += (liftGoal - s.lift) * k
    s.tint += (tintGoal - s.tint) * k
    s.shown += (shownGoal - s.shown) * k
    m.position.y = REST_Y + s.lift * LIFT_Y
    m.scale.y = 1 + s.lift * 2.2
    material.color.copy(borderIdle).lerp(borderSelected, s.tint)
    material.opacity = s.shown
    m.visible = s.shown > 0.01
    m.castShadow = s.lift > 0.05
  })

  return <mesh ref={mesh} geometry={geometry} material={material} position={[0, REST_Y, 0]} visible={area.outlined} receiveShadow />
}

/**
 * Selection by touch. One unseen sheet over the store floor takes the
 * pointer; which rectangle the point falls in decides the stage. Racks and
 * figures do not block it, so a crowded zone is as easy to pick as an empty one.
 */
export function ZoneTouch(): ReactNode {
  const [hovered, setHovered] = useState<AreaKey | null>(null)
  const stage = useApp((s) => s.stage)

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : ''
    return () => {
      document.body.style.cursor = ''
    }
  }, [hovered])

  const local = (e: ThreeEvent<PointerEvent | MouseEvent>): Area | null => {
    // The store may be shifted sideways in the comparison, so work in its own frame.
    const p = e.object.worldToLocal(e.point.clone())
    return areaAt(p.x, p.z)
  }

  const handleMove = (e: ThreeEvent<PointerEvent>): void => {
    e.stopPropagation()
    const key = local(e)?.key ?? null
    setHovered((prev) => (prev === key ? prev : key))
  }

  const handleClick = (e: ThreeEvent<MouseEvent>): void => {
    // The click is ours even between zones: it must not fall through to the table and clear the selection.
    e.stopPropagation()
    if (e.delta > 5) return
    const area = local(e)
    if (area) useApp.getState().setStage(area.stage)
  }

  return (
    <>
      <mesh geometry={hitGeometry} material={hitMaterial} position={[0, 0.001, 0]} renderOrder={-100} onPointerMove={handleMove} onPointerOut={() => setHovered(null)} onClick={handleClick} />
      {AREAS.map((area) => (
        <Border key={area.key} area={area} hovered={hovered === area.key} selected={stage === area.stage} />
      ))}
    </>
  )
}
