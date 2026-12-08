/**
 * Small print on the model is only drawn while it can be read. Seen from the
 * comparison view a line of notice text is two pixels high and a drawn code is
 * a speck: both alias to noise. Below the threshold the print is swapped for
 * plain bars, or left out.
 */
import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3, type Group, type PerspectiveCamera } from 'three'

const world = new Vector3()

/** How many screen pixels one metre covers at `point` (world space), for a perspective camera. */
function pixelsPerMetre(camera: PerspectiveCamera, viewportHeight: number, point: Vector3): number {
  const distance = camera.position.distanceTo(point)
  return viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(distance, 0.01))
}

/**
 * Two groups for the same place: `fine` is shown while a metre there covers at least `minPixelsPerMetre` pixels,
 * `coarse` otherwise. Either ref may stay unattached. A small dead band keeps the two from flickering at the edge.
 */
export function useDetailSwap(minPixelsPerMetre: number): { fine: RefObject<Group | null>; coarse: RefObject<Group | null> } {
  const fine = useRef<Group>(null)
  const coarse = useRef<Group>(null)
  const shown = useRef(true)
  useFrame((state) => {
    const anchor = fine.current ?? coarse.current
    if (!anchor) return
    anchor.getWorldPosition(world)
    const scale = pixelsPerMetre(state.camera as PerspectiveCamera, state.size.height, world)
    if (shown.current && scale < minPixelsPerMetre * 0.94) shown.current = false
    else if (!shown.current && scale > minPixelsPerMetre * 1.06) shown.current = true
    if (fine.current) fine.current.visible = shown.current
    if (coarse.current) coarse.current.visible = !shown.current
  })
  return { fine, coarse }
}
