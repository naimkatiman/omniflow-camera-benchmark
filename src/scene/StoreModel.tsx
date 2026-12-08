import { useRef, type ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { PlaneGeometry, type Group } from 'three'
import { STORE } from '../sim/layout'
import { floorMaterial } from './FloorMaterial'
import { FloorMarkings } from './FloorMarkings'
import { Festive } from './Festive'
import { PrivacyNotice } from './PrivacyNotice'
import { ZoneTouch } from './ZoneTouch'
import { storeGeometry } from './build'
import { GeoBatch } from './build/GeoBatch'
import { compareState } from './compareState'
import { SLAB_RECT, TABLE_Y } from './dims'
import { FONT } from './font'
import { matte, printInk, satin, signalBlue, tone } from './materials'

const floorGeometry = new PlaneGeometry(STORE.x1 - STORE.x0, STORE.z1 - STORE.z0).rotateX(-Math.PI / 2)

const PLATE = { width: 6.4, depth: 1.7, height: 0.16, tilt: 0.5 }
// Built through the batch so it carries the vertex paint the shared matte material expects.
const plateGeometry = (() => {
  const b = new GeoBatch()
  b.rbox(PLATE.width, PLATE.height, PLATE.depth, 0.05, 0, 0, 0, tone.whiteTop, undefined, 3)
  return b.build()
})()
/** Out in front of the slab, and tucked back under its lip when only one store is on the table. */
const PLATE_OUT_Z = SLAB_RECT.z1 + 1.55
const PLATE_IN_Z = SLAB_RECT.z1 - 1.2

interface PlateProps { label: string; side: 'left' | 'right' }

/** The small name plate that leans in front of each store in the comparison. */
function Plate({ label, side }: PlateProps): ReactNode {
  // Outer corners: the scoreboard covers the middle of the frame in the comparison.
  const x = side === 'left' ? SLAB_RECT.x0 + PLATE.width / 2 + 0.9 : SLAB_RECT.x1 - PLATE.width / 2 - 0.9
  const group = useRef<Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    const t = compareState.t
    g.visible = t > 0.02
    g.position.z = PLATE_IN_Z + (PLATE_OUT_Z - PLATE_IN_Z) * t
  })
  return (
    <group ref={group} position={[x, TABLE_Y + 0.47, PLATE_IN_Z]} rotation={[PLATE.tilt, 0, 0]} visible={false}>
      <mesh geometry={plateGeometry} material={matte} castShadow receiveShadow />
      <Text font={FONT.bold} fontSize={0.92} letterSpacing={-0.01} material={printInk} position={[0, PLATE.height / 2 + 0.003, 0.02]} rotation={[-Math.PI / 2, 0, 0]} anchorX="center" anchorY="middle" renderOrder={-10}>
        {label}
      </Text>
    </group>
  )
}

export interface StoreModelProps {
  /** Plinth plate text, shown in the comparison. */
  label: string
  /** Which end of the slab front the plate stands at. */
  plateSide: 'left' | 'right'
  /** The live layers for this store, in store-local coordinates. */
  children?: ReactNode
}

/**
 * One complete store on its base slab. Geometry and materials are shared
 * module-wide, so mounting a second store for the comparison adds draw calls
 * but no new buffers, textures or shader programs.
 */
export function StoreModel({ label, plateSide, children }: StoreModelProps): ReactNode {
  const geo = storeGeometry()
  return (
    <>
      <mesh geometry={geo.matte} material={matte} castShadow receiveShadow />
      <mesh geometry={geo.satin} material={satin} castShadow receiveShadow />
      <mesh geometry={geo.signal} material={signalBlue} />
      <mesh geometry={floorGeometry} material={floorMaterial} receiveShadow />
      <FloorMarkings />
      <ZoneTouch />
      <PrivacyNotice />
      <Festive />
      <Plate label={label} side={plateSide} />
      {children}
    </>
  )
}
