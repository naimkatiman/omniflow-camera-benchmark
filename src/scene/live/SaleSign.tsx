/**
 * The customer sign in zone A. At rest it is a quiet sale card. When OmniFlow
 * redirects demand it shows the deck's message with an arrow to zone B, and a
 * path of system-blue chevrons runs along the floor from zone A toward zone B.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, type BufferGeometry } from 'three'
import { SALE_SIGN, type Pt } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createRibbonGeometry, roundCorners, writeRibbon } from './ribbon'
import { createScreen, drawSaleActive, drawSaleQuiet, whenTypeReady, type Screen } from './screens'
import { C, GLSL_OUTPUT, LAYER, LIT, ambientTime, damp } from './shared'

export interface SaleSignProps { arm: Arm }

/** Same proportion as the 512 by 680 screens drawn on it. */
const PANEL = { w: 1.16, h: 1.54, depth: 0.05 }
/** The panel hangs in front of its post from this height, so the larger card does not stand taller than the old one. */
const PANEL_BOTTOM_Y = 1.06
/** Faces the walkway and a little west, toward the crowd in zone A and the browse camera. */
const SIGN_TURN = -0.2
const PATH_HALF_WIDTH_M = 0.46
/** Along the cross aisle of zone A, up the centre aisle, and into zone B beside its first rail. */
const GUIDE_PATH: Pt[] = [[-4.8, 2.05], [-0.6, 2.05], [-0.6, -2.7], [1.7, -4.7]]

const chevronVertex = /* glsl */ `
  attribute vec2 aLine;
  varying vec2 vLine;
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const chevronFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uLength;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vLine;
  const float PERIOD_M = 1.2;
  const float HALF_WIDTH_M = ${PATH_HALF_WIDTH_M.toFixed(3)};
  const float ARM_M = 0.36;
  const float STROKE_M = 0.085;
  const float CASING_M = 0.035;
  void main() {
    float cell = (fract((vLine.x - uTime * 0.42) / PERIOD_M) - 0.5) * PERIOD_M;
    float across = abs(vLine.y) * HALF_WIDTH_M;
    // Two bold arms meeting at a point that leads the way, with a white edge so they hold on any floor colour.
    float d = max(abs(cell + across - 0.18) * 0.7071, across - ARM_M + STROKE_M);
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * HALF_WIDTH_M);
    float chevron = 1.0 - smoothstep(STROKE_M - aa, STROKE_M + aa, d);
    float casing = 1.0 - smoothstep(STROKE_M + CASING_M - aa, STROKE_M + CASING_M + aa, d);
    float ends = smoothstep(0.0, 0.7, vLine.x) * (1.0 - smoothstep(uLength - 0.7, uLength, vLine.x));
    gl_FragColor = vec4(mix(uCasing, uColor, chevron), max(chevron, casing * 0.9) * ends * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface Rig {
  body: Mesh<BoxGeometry, MeshStandardMaterial>
  quiet: Screen
  active: Screen
  activeFaces: MeshBasicMaterial
  guide: Mesh<BufferGeometry, ShaderMaterial>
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

  const path = roundCorners(GUIDE_PATH, 0.9, 8)
  const pts = new Float32Array(path.length * 2)
  path.forEach(([x, z], i) => { pts[i * 2] = x; pts[i * 2 + 1] = z })
  const guideGeometry = createRibbonGeometry(path.length)
  const length = writeRibbon(guideGeometry, pts, path.length, PATH_HALF_WIDTH_M, LAYER.chevron)
  const guideMaterial = new ShaderMaterial({
    vertexShader: chevronVertex,
    fragmentShader: chevronFragment,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uLength: { value: length }, uColor: { value: C.system }, uCasing: { value: C.card } },
    transparent: true,
    depthWrite: false,
  })
  const guide = new Mesh(guideGeometry, guideMaterial)
  guide.frustumCulled = false
  guide.renderOrder = 3
  guide.visible = false

  return {
    body, quiet, active, activeFaces, guide,
    dispose: () => {
      bodyGeometry.dispose()
      faceGeometry.dispose()
      guideGeometry.dispose()
      bodyMaterial.dispose()
      quietFaces.dispose()
      activeFaces.dispose()
      guideMaterial.dispose()
      quiet.texture.dispose()
      active.texture.dispose()
    },
  }
}

export function SaleSign({ arm }: SaleSignProps): ReactNode {
  const theme = useApp((s) => s.theme)
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ primed: false, on: 0 }), [])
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
    const active = liveSnapshot(arm).sign.active
    anim.on = anim.primed ? damp(anim.on, active ? 1 : 0, 5, dt) : active ? 1 : 0
    anim.primed = true
    rig.activeFaces.opacity = anim.on
    rig.guide.visible = anim.on > 0.01
    if (rig.guide.visible) {
      const u = rig.guide.material.uniforms
      u.uAlpha.value = anim.on
      u.uTime.value = ambientTime()
    }
  })

  return (
    <>
      <primitive object={rig.body} />
      <primitive object={rig.guide} />
    </>
  )
}
