import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { COUNTERS } from '../sim/layout'
import { liveSnapshot, type Arm } from '../state/store'
import { floorMaterial } from './FloorMaterial'
import { FloorMarkings } from './FloorMarkings'
import { Festive } from './Festive'
import { PrivacyNotice } from './PrivacyNotice'
import { ZoneTouch } from './ZoneTouch'
import { loadSkyLight } from './bake/skyLight'
import { storeGeometry } from './build'
import { closedLaneGeometry } from './build/closedLane'
import { followViewport, hairlineMaterial } from './build/hairlines'
import { matte, satin, satinUnbaked } from './materials'

export interface StoreModelProps {
  /** Which run of the engine this store shows. */
  arm: Arm
  /** The live layers for this store, in store-local coordinates. */
  children?: ReactNode
}

/** Drawn after every floor layer and the festive frames, so nothing that writes no depth is laid over a line. */
const HAIRLINE_ORDER = 40

/** How fast a barrier is put away when its counter opens, and set out when it shuts: per second, as a decay rate. */
const LANE_RATE = 7

/** The barrier and till cover of every counter that is shut. They sink away as a counter starts to open. */
function ClosedLanes({ arm }: { arm: Arm }): ReactNode {
  const group = useRef<Group>(null)
  const out = useMemo(() => COUNTERS.map(() => -1), [])
  useFrame((_, rawDt) => {
    const lanes = group.current?.children
    if (!lanes) return
    const counters = liveSnapshot(arm).checkout.counters
    const k = 1 - Math.exp(-LANE_RATE * Math.min(rawDt, 0.1))
    for (let i = 0; i < lanes.length; i++) {
      const target = (counters[i]?.state ?? 'closed') === 'closed' ? 1 : 0
      // The first frame shows the counters as they stand.
      out[i] = out[i] < 0 ? target : out[i] + (target - out[i]) * k
      const lane = lanes[i]
      lane.visible = out[i] > 0.02
      lane.scale.set(1, Math.max(out[i], 0.02), 1)
    }
  })
  return (
    <group ref={group}>
      {COUNTERS.map((c) => (
        <mesh key={c.id} geometry={closedLaneGeometry()} material={satinUnbaked} position={[c.x, 0, c.z]} castShadow receiveShadow />
      ))}
    </group>
  )
}

/**
 * One complete store on its base slab. Geometry and materials are shared
 * module-wide, so mounting a second store for the comparison adds draw calls
 * but no new buffers, textures or shader programs.
 */
export function StoreModel({ arm, children }: StoreModelProps): ReactNode {
  const geo = storeGeometry()
  const lines = useRef<Mesh>(null)
  useEffect(loadSkyLight, [])
  useEffect(() => {
    if (lines.current) followViewport(lines.current)
  }, [])
  return (
    <>
      <mesh geometry={geo.matte} material={matte} castShadow receiveShadow />
      <mesh geometry={geo.satin} material={satin} castShadow receiveShadow />
      <mesh geometry={geo.floor} material={floorMaterial} receiveShadow />
      <mesh ref={lines} geometry={geo.lines} material={hairlineMaterial} renderOrder={HAIRLINE_ORDER} />
      <FloorMarkings />
      <ZoneTouch />
      <PrivacyNotice />
      <Festive arm={arm} />
      <ClosedLanes arm={arm} />
      {children}
    </>
  )
}
