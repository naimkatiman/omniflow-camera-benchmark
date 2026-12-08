import { useEffect, useRef, type ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { ExtrudeGeometry, MeshStandardMaterial, Shape, type Group } from 'three'
import type { Arm } from '../state/store'
import { floorMaterial } from './FloorMaterial'
import { FloorMarkings } from './FloorMarkings'
import { Festive } from './Festive'
import { PrivacyNotice } from './PrivacyNotice'
import { ZoneTouch } from './ZoneTouch'
import { loadSkyLight } from './bake/skyLight'
import { storeGeometry } from './build'
import { GeoBatch } from './build/GeoBatch'
import { compareState } from './compareState'
import { SLAB_RECT, TABLE_Y } from './dims'
import { FONT } from './font'
import { matte, printInkOnTop, satin, satinUnbaked, tone } from './materials'

/**
 * A name block standing on the table in front of each store in the comparison: a wedge whose face leans back to
 * meet the comparison camera square on, so the name reads upright and unstretched in the interface typeface. Lying
 * flat it was seen at fifty degrees, which squashed the letters wide, and off to one side, which slanted them.
 */
const PLATE = { width: 5.2, face: 1.36, lean: 0.7, rim: 0.035, card: 0.03 }
const PLATE_RISE = PLATE.face * Math.sin(PLATE.lean)
const PLATE_RUN = PLATE.face * Math.cos(PLATE.lean)
// Built through the batch so it carries vertex paint like the rest of the model.
const plateBlockGeometry = (() => {
  // Side view: x runs back from the front edge, y up. Laid across the table afterwards.
  const side = new Shape()
  side.moveTo(0, 0)
  side.lineTo(PLATE_RUN, PLATE_RISE)
  side.lineTo(PLATE_RUN + 0.06, PLATE_RISE)
  side.lineTo(PLATE_RUN + 0.06, 0)
  side.closePath()
  const wedge = new ExtrudeGeometry(side, { depth: PLATE.width, bevelEnabled: false })
  wedge.rotateY(Math.PI / 2)
  wedge.translate(-PLATE.width / 2, 0, 0)
  const b = new GeoBatch()
  b.add(wedge, 0, 0, 0, tone.white)
  wedge.dispose()
  return b.build()
})()
/** The face: a white card in a fine ink rim, in the wedge's sloping plane. Local frame: x across, y up the slope, z out of the face. */
const plateFaceGeometry = (() => {
  const b = new GeoBatch()
  b.box(PLATE.width - 0.1, PLATE.face - 0.1, PLATE.card * 0.5, 0, 0, PLATE.card * 0.25, tone.inkTop)
  b.rbox(PLATE.width - 0.1 - PLATE.rim * 2, PLATE.face - 0.1 - PLATE.rim * 2, PLATE.card, 0.012, 0, 0, PLATE.card / 2, tone.whiteTop, undefined, 2)
  return b.build()
})()
/** The block's own paint: it has no lightmap coordinates, so it must not share the materials that carry the baked sky light. */
const platePaint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })
/** Front edge of the block on the table, clear of the slab. */
const PLATE_FRONT_Z = SLAB_RECT.z1 + 2.2

interface PlateProps { label: string }

/**
 * The name block in front of each store in the comparison, under the middle of each shopfront between the two
 * doors, where neither the entrance pill nor the walkway tag can land on it. It rises out of the table as the
 * second store glides in.
 */
function Plate({ label }: PlateProps): ReactNode {
  const group = useRef<Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    const t = Math.min(Math.max(compareState.t, 0), 1)
    g.visible = t > 0.02
    g.scale.setScalar(Math.max(t * t * (3 - 2 * t), 0.001))
  })
  return (
    <group ref={group} position={[0, TABLE_Y, PLATE_FRONT_Z]} visible={false}>
      <mesh geometry={plateBlockGeometry} material={platePaint} castShadow receiveShadow />
      <group position={[0, PLATE_RISE / 2, -PLATE_RUN / 2]} rotation={[-(Math.PI / 2 - PLATE.lean), 0, 0]}>
        <mesh geometry={plateFaceGeometry} material={platePaint} receiveShadow />
        <Text font={FONT.semibold} fontSize={0.8} letterSpacing={-0.01} material={printInkOnTop} position={[0, -0.02, PLATE.card + 0.003]} anchorX="center" anchorY="middle" renderOrder={-10}>
          {label}
        </Text>
      </group>
    </group>
  )
}

export interface StoreModelProps {
  /** Name on the block in front of the store, shown in the comparison. */
  label: string
  /** Which run of the engine this store shows. */
  arm: Arm
  /** The live layers for this store, in store-local coordinates. */
  children?: ReactNode
}

/**
 * One complete store on its base slab. Geometry and materials are shared
 * module-wide, so mounting a second store for the comparison adds draw calls
 * but no new buffers, textures or shader programs.
 */
export function StoreModel({ label, arm, children }: StoreModelProps): ReactNode {
  const geo = storeGeometry()
  useEffect(loadSkyLight, [])
  return (
    <>
      <mesh geometry={geo.matte} material={matte} castShadow receiveShadow />
      <mesh geometry={geo.satin} material={satin} castShadow receiveShadow />
      <mesh geometry={geo.fine} material={satinUnbaked} receiveShadow />
      <mesh geometry={geo.floor} material={floorMaterial} receiveShadow />
      <FloorMarkings />
      <ZoneTouch />
      <PrivacyNotice />
      <Festive arm={arm} />
      <Plate label={label} />
      {children}
    </>
  )
}
