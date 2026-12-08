/**
 * The customer sign in zone A. At rest it is a quiet sale card. When OmniFlow
 * redirects demand it shows the deck's message with an arrow to zone B, and a
 * path of system-blue chevrons runs along the floor from zone A toward zone B.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three'
import { SALE_SIGN } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createChevronPath, type ChevronPath } from './chevrons'
import { CUT_STORE_S } from './held'
import { createScreen, drawSaleActive, drawSaleQuiet, whenTypeReady, type Screen } from './screens'
import { GUIDE_PATH, LIT, ambientTime, damp } from './shared'

export interface SaleSignProps { arm: Arm }

/** Same proportion as the 512 by 680 screens drawn on it. */
const PANEL = { w: 1.16, h: 1.54, depth: 0.05 }
/** The panel hangs in front of its post from this height, so the larger card does not stand taller than the old one. */
const PANEL_BOTTOM_Y = 1.06
/** Faces the walkway and a little west, toward the crowd in zone A and the browse camera. */
const SIGN_TURN = -0.2
/** Time the chevron path takes to draw itself from the sign to zone B. */
const PATH_DRAW_S = 0.9

interface Rig {
  body: Mesh<BoxGeometry, MeshStandardMaterial>
  quiet: Screen
  active: Screen
  activeFaces: MeshBasicMaterial
  guide: ChevronPath
  dispose: () => void
}

function createRig(): Rig {
  const quiet = createScreen(512, 680)
  const active = createScreen(512, 680)
  const bodyGeometry = new BoxGeometry(PANEL.w + 0.05, PANEL.h + 0.05, PANEL.depth)
  const bodyMaterial = new MeshStandardMaterial({ color: LIT.ink, roughness: 0.38, metalness: 0 })
  const body = new Mesh(bodyGeometry, bodyMaterial)
  body.position.set(SALE_SIGN[0], PANEL_BOTTOM_Y + PANEL.h / 2, SALE_SIGN[1])
  body.rotation.y = SIGN_TURN
  body.castShadow = true

  const faceGeometry = new PlaneGeometry(PANEL.w, PANEL.h)
  const quietFaces = new MeshBasicMaterial({ map: quiet.texture })
  // The active message fades in over the quiet card on both faces.
  const activeFaces = new MeshBasicMaterial({ map: active.texture, transparent: true, opacity: 0 })
  for (const side of [1, -1]) {
    for (const [material, lift] of [[quietFaces, 0.001], [activeFaces, 0.002]] as const) {
      const face = new Mesh(faceGeometry, material)
      face.position.z = side * (PANEL.depth / 2 + lift)
      if (side < 0) face.rotation.y = Math.PI
      body.add(face)
    }
  }

  const guide = createChevronPath(GUIDE_PATH)

  return {
    body, quiet, active, activeFaces, guide,
    dispose: () => {
      bodyGeometry.dispose()
      faceGeometry.dispose()
      bodyMaterial.dispose()
      quietFaces.dispose()
      activeFaces.dispose()
      guide.dispose()
      quiet.texture.dispose()
      active.texture.dispose()
    },
  }
}

export function SaleSign({ arm }: SaleSignProps): ReactNode {
  const theme = useApp((s) => s.theme)
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ primed: false, on: 0, drawn: 0, timeS: 0 }), [])
  useEffect(() => rig.dispose, [rig])
  useEffect(() => {
    const draw = (): void => {
      drawSaleQuiet(rig.quiet, theme)
      drawSaleActive(rig.active)
    }
    draw()
    return whenTypeReady(draw)
  }, [rig, theme])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const active = snap.sign.active
    // The first frame, and the frame after a jump in the store clock, show the sign as it is, with nothing in transit.
    const first = !anim.primed || Math.abs(snap.timeS - anim.timeS) > CUT_STORE_S
    anim.timeS = snap.timeS
    anim.on = first ? (active ? 1 : 0) : damp(anim.on, active ? 1 : 0, 5, dt)
    anim.primed = true
    rig.activeFaces.opacity = anim.on
    // The path draws itself from the sign toward zone B, and runs out the same way when the sign goes quiet.
    const drawn = active ? 1 : 0
    anim.drawn = first ? drawn : Math.min(Math.max(anim.drawn + (active ? dt : -dt) / PATH_DRAW_S, 0), 1)
    rig.guide.update(anim.drawn, ambientTime())
  })

  return (
    <>
      <primitive object={rig.body} />
      <primitive object={rig.guide.mesh} />
    </>
  )
}
