import { useEffect, useRef, type ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { MeshStandardMaterial, type Group } from 'three'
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
import { matte, printInkOnTop, satin, tone } from './materials'

/** A name card lying flat on the table: white face in a fine ink rim, the same object under both stores. */
const PLATE = { width: 5.6, depth: 1.5, height: 0.05, rim: 0.035 }
// Built through the batch so it carries vertex paint like the rest of the model.
const plateGeometry = (() => {
  const b = new GeoBatch()
  b.rbox(PLATE.width, PLATE.height, PLATE.depth, 0.02, 0, PLATE.height / 2, 0, tone.whiteTop, undefined, 2)
  return b.build()
})()
const plateRimGeometry = (() => {
  const b = new GeoBatch()
  b.box(PLATE.width + PLATE.rim * 2, PLATE.height * 0.5, PLATE.depth + PLATE.rim * 2, 0, PLATE.height * 0.25, 0, tone.inkTop)
  return b.build()
})()
/** The card's own paint: it has no lightmap coordinates, so it must not share the materials that carry the baked sky light. */
const platePaint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })
/** Out in front of the slab, and tucked back under it when only one store is on the table. */
const PLATE_OUT_Z = SLAB_RECT.z1 + 1.55
const PLATE_IN_Z = SLAB_RECT.z1 - 1.2

interface PlateProps { label: string }

/**
 * The name card in front of each store in the comparison: the same card under the middle of each shopfront,
 * between the two doors, where neither the entrance pill nor the walkway tag can land on it.
 */
function Plate({ label }: PlateProps): ReactNode {
  const group = useRef<Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    const t = compareState.t
    g.visible = t > 0.02
    g.position.z = PLATE_IN_Z + (PLATE_OUT_Z - PLATE_IN_Z) * t
  })
  return (
    <group ref={group} position={[0, TABLE_Y, PLATE_IN_Z]} visible={false}>
      <mesh geometry={plateRimGeometry} material={platePaint} receiveShadow />
      <mesh geometry={plateGeometry} material={platePaint} castShadow receiveShadow />
      <Text font={FONT.bold} fontSize={0.92} letterSpacing={-0.01} material={printInkOnTop} position={[0, PLATE.height + 0.003, 0.02]} rotation={[-Math.PI / 2, 0, 0]} anchorX="center" anchorY="middle" renderOrder={-10}>
        {label}
      </Text>
    </group>
  )
}

export interface StoreModelProps {
  /** Plinth plate text, shown in the comparison. */
  label: string
  /** No longer read: the card stands under the middle of the shopfront. Kept optional until StoreScene.tsx stops passing it. */
  plateSide?: 'left' | 'right'
  /** The live layers for this store, in store-local coordinates. */
  children?: ReactNode
}

/**
 * One complete store on its base slab. Geometry and materials are shared
 * module-wide, so mounting a second store for the comparison adds draw calls
 * but no new buffers, textures or shader programs.
 */
export function StoreModel({ label, children }: StoreModelProps): ReactNode {
  const geo = storeGeometry()
  useEffect(loadSkyLight, [])
  return (
    <>
      <mesh geometry={geo.matte} material={matte} castShadow receiveShadow />
      <mesh geometry={geo.satin} material={satin} castShadow receiveShadow />
      <mesh geometry={geo.fine} material={satin} receiveShadow />
      <mesh geometry={geo.floor} material={floorMaterial} receiveShadow />
      <FloorMarkings />
      <ZoneTouch />
      <PrivacyNotice />
      <Festive />
      <Plate label={label} />
      {children}
    </>
  )
}
