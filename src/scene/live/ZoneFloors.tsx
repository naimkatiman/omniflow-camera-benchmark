/**
 * State of each zone painted on its floor inlay: a very light wash and one
 * crisp border in the state colour, laid over the model's own hairline and a
 * little past it so a zone never carries two outlines. A clear zone keeps the bare
 * hairline. When the zone's data is stale or lost the colour goes away and a
 * quiet grey diagonal hatch with a grey border takes over, so "we cannot see"
 * never looks like any crowd state.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from 'three'
import { STORE, ZONES, ZONE_ORDER } from '../../sim/layout'
import type { ZoneState } from '../../sim/types'
import { liveSnapshot, type Arm } from '../../state/store'
import { C, GLSL_OUTPUT, LAYER, STATE_COLOR, damp, isUncertain } from './shared'
import { shownState } from './shownState'

export interface ZoneFloorsProps { arm: Arm }

/** A healthy zone stays nearly colourless: colour is kept for where a human is needed. */
const WASH_ALPHA: Record<ZoneState, number> = { clear: 0.02, building: 0.065, spilling: 0.08, blocked: 0.1 }
/** Clear needs nobody, so it gets no colour: the model's ink hairline is its outline. */
const BORDER_ALPHA: Record<ZoneState, number> = { clear: 0, building: 1, spilling: 1, blocked: 1 }
/** The painted area reaches this far past the zone edge, so no sliver of the model's hairline shows beside the border. */
const OUTSET_M = 0.03
const EASE = 7
const SWEEP_PERIOD_S = 1.5
const SWEEP_TAIL_M = 4

const vertexShader = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec4 uRect;
  uniform vec3 uColor;
  uniform vec3 uGrey;
  uniform vec3 uSystem;
  uniform float uUncertain;
  uniform float uWash;
  uniform float uBorder;
  uniform float uSweepX;
  uniform float uSweep;
  varying vec2 vPos;

  // The static model keeps a 4 cm hairline just inside the zone edge. The state border starts a little outside that
  // edge (uRect is already grown) and is wide enough to cover the hairline, so there is one line round a zone, in
  // one colour.
  const float BORDER_M = 0.14;
  const float CORNER_M = 0.02;
  const float HATCH_PERIOD_M = 0.62;
  // Share of a hatch period that is stripe, and the alpha a hatch too fine to draw settles at.
  const float HATCH_STRIPE = 0.34;

  void main() {
    vec2 centre = (uRect.xy + uRect.zw) * 0.5;
    vec2 halfSize = (uRect.zw - uRect.xy) * 0.5;
    vec2 q = abs(vPos - centre) - halfSize + CORNER_M;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER_M;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float edge = smoothstep(-BORDER_M - aa, -BORDER_M, d) * inside;

    // Uncertain: diagonal hatch in model metres, so it runs unbroken from zone to zone. The stripes are low in
    // contrast with soft edges, and where a stripe would be only a few pixels wide (far side of the store, the
    // comparison view) they melt into a flat tone instead of shimmering as the camera moves.
    float h = (vPos.x + vPos.y) / HATCH_PERIOD_M;
    float hAa = fwidth(h);
    float soft = max(hAa, 0.07);
    float stripe = 1.0 - smoothstep(HATCH_STRIPE * 0.5 - soft * 0.5, HATCH_STRIPE * 0.5 + soft * 0.5, abs(fract(h) - 0.5));
    float hatch = mix(HATCH_STRIPE, stripe, 1.0 - smoothstep(0.1, 0.28, hAa));

    float seenAlpha = max(uWash, edge * uBorder);
    float blindAlpha = max(0.05 + hatch * 0.17, edge * 0.95);
    vec3 col = mix(uColor, uGrey, uUncertain);
    float alpha = mix(seenAlpha, blindAlpha, uUncertain) * inside;

    // Backfill: late counts arriving after an outage sweep in from the west in system blue.
    float behind = uSweepX - vPos.x;
    float sweep = step(0.0, behind) * (1.0 - smoothstep(0.0, ${SWEEP_TAIL_M.toFixed(1)}, behind)) * uSweep * inside;
    float lead = (1.0 - smoothstep(0.0, 0.07 + fwidth(behind), abs(behind - 0.04))) * uSweep * inside;
    float sweepAlpha = max(sweep * 0.26, lead * 0.9);
    col = mix(col, uSystem, sweepAlpha / max(alpha + sweepAlpha, 1e-4));
    alpha = alpha + sweepAlpha * (1.0 - alpha);

    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface ZoneFloor {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>
  color: Color
  uncertain: number
  wash: number
  border: number
}

function createFloors(): ZoneFloor[] {
  return ZONE_ORDER.map((id) => {
    const { rect } = ZONES[id]
    const geo = new PlaneGeometry(rect.x1 - rect.x0 + OUTSET_M * 2, rect.z1 - rect.z0 + OUTSET_M * 2)
    geo.rotateX(-Math.PI / 2)
    geo.translate((rect.x0 + rect.x1) / 2, LAYER.wash, (rect.z0 + rect.z1) / 2)
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uRect: { value: new Vector4(rect.x0 - OUTSET_M, rect.z0 - OUTSET_M, rect.x1 + OUTSET_M, rect.z1 + OUTSET_M) },
        uColor: { value: new Color() },
        uGrey: { value: C.uncertain },
        uSystem: { value: C.system },
        uUncertain: { value: 0 },
        uWash: { value: 0 },
        uBorder: { value: 0 },
        uSweepX: { value: STORE.x0 },
        uSweep: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    })
    const mesh = new Mesh(geo, material)
    mesh.renderOrder = 1
    return { mesh, color: material.uniforms.uColor.value as Color, uncertain: 0, wash: 0, border: 0 }
  })
}

export function ZoneFloors({ arm }: ZoneFloorsProps): ReactNode {
  const floors = useMemo(createFloors, [])
  const anim = useMemo(() => ({ primed: false, sweepT: 0, sweep: 0 }), [])
  useEffect(() => () => {
    for (const f of floors) {
      f.mesh.geometry.dispose()
      f.mesh.material.dispose()
    }
  }, [floors])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const k = anim.primed ? 1 - Math.exp(-EASE * dt) : 1

    const backfilling = snap.link.backfilling
    anim.sweep = anim.primed ? damp(anim.sweep, backfilling ? 1 : 0, 6, dt) : backfilling ? 1 : 0
    if (anim.sweep > 0.01) anim.sweepT = (anim.sweepT + dt / SWEEP_PERIOD_S) % 1
    else anim.sweepT = 0
    const sweepX = STORE.x0 + anim.sweepT * (STORE.x1 - STORE.x0 + SWEEP_TAIL_M)

    for (let i = 0; i < ZONE_ORDER.length; i++) {
      const zone = snap.zones[ZONE_ORDER[i]]
      const f = floors[i]
      const u = f.mesh.material.uniforms
      const blind = isUncertain(zone.quality)
      // The same steadied state as the zone's pill, so the two never disagree.
      const state = shownState(arm, ZONE_ORDER[i], zone.state, snap.timeS)
      f.color.lerp(STATE_COLOR[state], k)
      f.uncertain += ((blind ? 1 : 0) - f.uncertain) * k
      f.wash += (WASH_ALPHA[state] - f.wash) * k
      f.border += (BORDER_ALPHA[state] - f.border) * k
      u.uUncertain.value = f.uncertain
      u.uWash.value = f.wash
      u.uBorder.value = f.border
      u.uSweepX.value = sweepX
      u.uSweep.value = anim.sweep
    }
    anim.primed = true
  })

  return (
    <>
      {floors.map((f, i) => (
        <primitive key={ZONE_ORDER[i]} object={f.mesh} />
      ))}
    </>
  )
}
