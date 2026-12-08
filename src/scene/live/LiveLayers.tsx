/**
 * Everything that moves or reports state inside one store model: the crowd,
 * the staff pool and its dispatch routes, zone state on the floor, heat,
 * gauges, the walkway obstruction, checkout and fitting room state, the
 * customer sign and the entrance counter.
 *
 * Drawn in the model's own coordinates (layout.ts), once for the main store
 * and once more for the same-seed baseline in comparison mode. Each layer
 * reads liveSnapshot(arm) inside its frame callback and writes to instance
 * buffers, uniforms and DOM nodes directly, so nothing here re-renders React
 * while the simulation runs.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useApp, type Arm } from '../../state/store'
import { Checkout } from './Checkout'
import { Dispatch } from './Dispatch'
import { ensureLiveStyles } from './dom'
import { Entrance } from './Entrance'
import { Fitting } from './Fitting'
import { HeatLayer } from './HeatLayer'
import { SaleSign } from './SaleSign'
import { Shoppers } from './Shoppers'
import { Staff } from './Staff'
import { Walkway } from './Walkway'
import { ZoneFloors } from './ZoneFloors'
import { ZoneGauges } from './ZoneGauges'
import { isOff } from './diag'
import { tickAmbient } from './shared'

export interface LiveLayersProps { arm: Arm }

/** Advances the idle-motion clock. Mounted first so every layer below reads this frame's value. */
function AmbientClock(): null {
  useFrame((state, dt) => {
    // A capture shot holds idle motion still only while its frame is frozen: once it plays, floor marks flow again.
    const app = useApp.getState()
    tickAmbient(state.gl.info.render.frame, Math.min(dt, 0.1), app.shot !== null && !app.playing)
  })
  return null
}

const query = new URLSearchParams(window.location.search)
/** Only the bare-floor preview of this part needs its own flag: inside the model, the scene raises it. */
const ownsReadyFlag = query.get('only') === 'live' && query.get('ready') === '1'
/** Enough frames for shaders to compile and the gauge DOM to mount before a capture is taken. */
const READY_AFTER_FRAMES = 24

/** Lets the capture probe run against this part alone, on the bare preview floor. */
function PreviewReadyFlag(): null {
  const frames = useRef(0)
  useFrame(() => {
    if (frames.current >= READY_AFTER_FRAMES) return
    frames.current += 1
    if (frames.current === READY_AFTER_FRAMES) (window as unknown as { __ready?: boolean }).__ready = true
  })
  return null
}

export function LiveLayers({ arm }: LiveLayersProps): ReactNode {
  useEffect(ensureLiveStyles, [])
  return (
    <group>
      <AmbientClock />
      {!isOff('zonefloors') && <ZoneFloors arm={arm} />}
      {!isOff('heatlayer') && <HeatLayer arm={arm} />}
      {!isOff('salesign') && <SaleSign arm={arm} />}
      {!isOff('walkway') && <Walkway arm={arm} />}
      {!isOff('checkout') && <Checkout arm={arm} />}
      {!isOff('fitting') && <Fitting arm={arm} />}
      {!isOff('entrance') && <Entrance arm={arm} />}
      {!isOff('shoppers') && <Shoppers arm={arm} />}
      {!isOff('staff') && <Staff arm={arm} />}
      {!isOff('dispatch') && <Dispatch arm={arm} />}
      {!isOff('zonegauges') && <ZoneGauges arm={arm} />}
      {arm === 'main' && ownsReadyFlag && <PreviewReadyFlag />}
    </group>
  )
}
