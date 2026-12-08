/**
 * State of each zone painted on its floor inlay: a very light wash and a
 * crisp border in the state colour. When the zone's data is stale or lost the
 * colour goes away and a grey diagonal hatch with a dashed border takes over,
 * so "we cannot see" never looks like any crowd state.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from 'three'
import { STORE, ZONES, ZONE_ORDER } from '../../sim/layout'
import type { ZoneState } from '../../sim/types'
import { liveSnapshot, type Arm } from '../../state/store'
import { C, GLSL_OUTPUT, LAYER, STATE_COLOR, damp, isUncertain } from './shared'

export interface ZoneFloorsProps { arm: Arm }

/** A healthy zone stays nearly colourless: colour is kept for where a human is needed. */
const WASH_ALPHA: Record<ZoneState, number> = { clear: 0.02, building: 0.065, spilling: 0.08, blocked: 0.1 }
const BORDER_ALPHA: Record<ZoneState, number> = { clear: 0.55, building: 1, spilling: 1, blocked: 1 }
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

  // The static model keeps an ink hairline on the zone edge. The state border runs just inside it.
  const float BORDER_INSET_M = 0.06;
  const float BORDER_M = 0.075;
  const float CORNER_M = 0.14;
  const float HATCH_PERIOD_M = 0.42;

  void main() {
    vec2 centre = (uRect.xy + uRect.zw) * 0.5;
    vec2 halfSize = (uRect.zw - uRect.xy) * 0.5;
    vec2 q = abs(vPos - centre) - halfSize + CORNER_M;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER_M;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float edge = smoothstep(-BORDER_INSET_M - BORDER_M - aa, -BORDER_INSET_M - BORDER_M, d) * (1.0 - smoothstep(-BORDER_INSET_M - aa, -BORDER_INSET_M, d));

    // Uncertain: diagonal hatch in model metres, so it runs unbroken from zone to zone.
    float h = (vPos.x + vPos.y) / HATCH_PERIOD_M;
    float hAa = fwidth(h);
    float hatch = 1.0 - smoothstep(0.17, 0.17 + hAa, abs(fract(h) - 0.5));
    float dashCoord = (vPos.x - vPos.y) / 0.5;
    float dash = 1.0 - smoothstep(0.3, 0.3 + fwidth(dashCoord), abs(fract(dashCoord) - 0.5));

    float seenAlpha = max(uWash, edge * uBorder);
    float blindAlpha = max(0.07 + hatch * 0.34, edge * dash * 0.95);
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
    const geo = new PlaneGeometry(rect.x1 - rect.x0, rect.z1 - rect.z0)
    geo.rotateX(-Math.PI / 2)
    geo.translate((rect.x0 + rect.x1) / 2, LAYER.wash, (rect.z0 + rect.z1) / 2)
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uRect: { value: new Vector4(rect.x0, rect.z0, rect.x1, rect.z1) },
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
      f.color.lerp(STATE_COLOR[zone.state], k)
      f.uncertain += ((blind ? 1 : 0) - f.uncertain) * k
      f.wash += (WASH_ALPHA[zone.state] - f.wash) * k
      f.border += (BORDER_ALPHA[zone.state] - f.border) * k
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
