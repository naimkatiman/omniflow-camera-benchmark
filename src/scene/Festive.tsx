import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, MathUtils, MeshStandardMaterial, Object3D, Vector3, type BufferGeometry, type InstancedMesh, type Mesh, type PerspectiveCamera,
} from 'three'
import { liveSnapshot, useApp, type Arm } from '../state/store'
import { FESTIVE_SATURATION_UNSEEN, color, type Theme } from '../theme/tokens'
import { storeGeometry } from './build'
import { BANNER, threadY } from './build/fixtures'
import { ornamentGeometry } from './build/ornaments'
import { FESTIVE } from './dims'
import { FONT } from './font'
import { publishDiag } from './live/diag'
import { paint } from './lighting'
import { createFrameLook, festiveLook, printGold, withFestiveSaturation } from './materials'
import { mulberry32 } from './rand'

interface Hang { x: number; z: number; scale: number; yaw: number; phase: number; phase2: number }

/** Where ornaments hang: evenly along both threads, the second row offset by half a step. */
function hangPoints(): Hang[] {
  const rand = mulberry32(88)
  const step = 1.9
  const out: Hang[] = []
  FESTIVE.rows.forEach((z, row) => {
    const span = FESTIVE.x1 - FESTIVE.x0 - 1.6
    const count = Math.floor(span / step) + (row === 0 ? 1 : 0)
    const start = -((count - 1) * step) / 2
    for (let i = 0; i < count; i++) {
      out.push({
        x: start + i * step, z,
        scale: FESTIVE.scales[(i + row) % 2],
        yaw: (rand() - 0.5) * 0.5,
        phase: rand() * Math.PI * 2,
        phase2: rand() * Math.PI * 2,
      })
    }
  })
  return out
}

const HANGS = hangPoints()
/** Sway amplitude in radians: about a degree and a half. Enough to feel air, not enough to draw the eye. */
const SWAY = 0.028
const ornamentMaterial = withFestiveSaturation(new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }))
const bannerCloth: Record<Theme, MeshStandardMaterial> = {
  cny: withFestiveSaturation(new MeshStandardMaterial({ color: paint(color.maroon), roughness: 0.85 })),
  raya: withFestiveSaturation(new MeshStandardMaterial({ color: paint(color.raya), roughness: 0.85 })),
}
/** Per second: the props lose and regain their colour over about half a second, with the people. */
const SATURATION_RATE = 5
const clothGeometry = new BoxGeometry(BANNER.width, BANNER.height, 0.016)
const dummy = new Object3D()

interface SwingingProps { geometry: BufferGeometry; hangs: Hang[] }

/** One instanced draw for a kind of ornament. The pose comes from the frame clock and holds still for capture shots. */
function Swinging({ geometry, hangs }: SwingingProps): ReactNode {
  const mesh = useRef<InstancedMesh>(null)
  const shot = useApp((s) => s.shot)
  const clock = useRef(0)

  const pose = (t: number): void => {
    const m = mesh.current
    if (!m) return
    hangs.forEach((h, i) => {
      dummy.position.set(h.x, threadY(h.x), h.z)
      dummy.rotation.set(Math.sin(t * 1.05 + h.phase) * SWAY, h.yaw, Math.sin(t * 0.83 + h.phase2) * SWAY * 0.7)
      dummy.scale.setScalar(h.scale)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }

  useLayoutEffect(() => {
    pose(clock.current)
    // Instances spread far from the mesh origin: without this the whole row is culled as one small sphere.
    mesh.current?.computeBoundingSphere()
  })

  useFrame((_, dt) => {
    if (shot !== null) return
    clock.current += Math.min(dt, 0.05)
    pose(clock.current)
  })

  // No cast shadow: an ornament hangs over three metres up, so its shadow lands well away from it and reads as a
  // stain on the walkway. The offline targets leave it out too (the shot export passes castShadow on).
  return <instancedMesh ref={mesh} args={[geometry, ornamentMaterial, hangs.length]} receiveShadow />
}

/**
 * When a goal frame steps back. Measured in screen pixels per metre at the frame: from the overview and the mid
 * shots a post is a thin line beside the walkway (40 to 55), in the close shots on the checkout and the entrance it
 * is the tallest thing in the frame and stands in front of the queue or the gate (95 and up).
 */
const FRAME_GHOST = { from: 62, to: 80, solid: 0.2 }
/** Per second: a frame steps back or returns during the camera's glide, not after it. */
const FRAME_RATE = 6
const FRAME_ENDS = [FESTIVE.x0, FESTIVE.x1] as const
const frameCentre = new Vector3()

/** The two goal frames. Each is let down to a ghost of itself while the camera is close enough for it to be in the way. */
function Frames(): ReactNode {
  const mesh = useRef<Mesh>(null)
  const look = useMemo(createFrameLook, [])
  const primed = useRef(false)
  const scales = useMemo(() => [0, 0], [])
  useEffect(() => {
    publishDiag('__frames', { scales, solid: look.solid })
    return () => look.material.dispose()
  }, [look, scales])
  useFrame((state, dt) => {
    const m = mesh.current
    if (!m) return
    const camera = state.camera as PerspectiveCamera
    const perMetreAtOne = state.size.height / (2 * Math.tan((camera.fov * Math.PI) / 360))
    // A capture shot shows the settled state; so does the first frame.
    const ease = primed.current && useApp.getState().shot === null ? 1 - Math.exp(-FRAME_RATE * Math.min(dt, 0.1)) : 1
    primed.current = true
    FRAME_ENDS.forEach((x, end) => {
      frameCentre.set(x, FESTIVE.postHeight / 2, (FESTIVE.zNorth + FESTIVE.zSouth) / 2).applyMatrix4(m.matrixWorld)
      const scale = perMetreAtOne / Math.max(camera.position.distanceTo(frameCentre), 0.01)
      scales[end] = scale
      const goal = 1 - (1 - FRAME_GHOST.solid) * MathUtils.smoothstep(scale, FRAME_GHOST.from, FRAME_GHOST.to)
      const now = look.solid.getComponent(end)
      look.solid.setComponent(end, now + (goal - now) * ease)
    })
    // Standing, a frame hides what is behind it like any solid. As a ghost it must not: the floor marks behind it show through.
    look.material.depthWrite = Math.min(look.solid.x, look.solid.y) > 0.98
  })
  return <mesh ref={mesh} geometry={storeGeometry().fine} material={look.material} receiveShadow renderOrder={30} />
}

/**
 * The festive layer. Chinese New Year hangs maroon lanterns with gold caps
 * and tassels; Raya hangs green and gold ketupat between gold crescents. Both
 * share the threads over the walkway and the sale banner on the back wall.
 */
export interface FestiveProps {
  /** The store whose link decides how strong the festive colours are. The comparison's second store only follows. */
  arm: Arm
}

export function Festive({ arm }: FestiveProps): ReactNode {
  const theme = useApp((s) => s.theme)
  const geo = ornamentGeometry()
  const primed = useRef(false)
  // The materials are shared by both stores, so one store drives them: the one the manager acts on.
  useFrame((_, dt) => {
    if (arm !== 'main') return
    const goal = liveSnapshot(arm).store.quality === 'good' ? 1 : FESTIVE_SATURATION_UNSEEN
    const now = primed.current ? goal + (festiveLook.saturation - goal) * Math.exp(-SATURATION_RATE * Math.min(dt, 0.1)) : goal
    primed.current = true
    festiveLook.saturation = now
    festiveLook.uniform.value = now
  })
  const [ketupatHangs, crescentHangs] = useMemo(() => [HANGS.filter((_, i) => i % 2 === 0), HANGS.filter((_, i) => i % 2 === 1)], [])
  return (
    <>
      <Frames />
      {theme === 'cny' ? (
        <Swinging key="lantern" geometry={geo.lantern} hangs={HANGS} />
      ) : (
        <>
          <Swinging key="ketupat" geometry={geo.ketupat} hangs={ketupatHangs} />
          <Swinging key="crescent" geometry={geo.crescent} hangs={crescentHangs} />
        </>
      )}
      <mesh geometry={clothGeometry} material={bannerCloth[theme]} position={[BANNER.x, BANNER.centreY, BANNER.z]} castShadow receiveShadow />
      <mesh geometry={geo.bannerTrim} material={ornamentMaterial} castShadow />
      <Text
        font={FONT.bold}
        fontSize={0.66}
        letterSpacing={0.16}
        material={printGold}
        position={[BANNER.x, BANNER.centreY - 0.01, BANNER.z + 0.011]}
        anchorX="center"
        anchorY="middle"
        renderOrder={-10}
      >
        SALE
      </Text>
    </>
  )
}
