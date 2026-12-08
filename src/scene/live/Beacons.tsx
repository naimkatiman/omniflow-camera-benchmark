/**
 * Incident pins: one steady pin above the affected area for each incident
 * that is still waiting on the manager, in that area's state colour with the
 * journey stage icon. Clicking a pin selects the stage. Only the pin itself
 * takes pointer events; everything around it stays click-through.
 */
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import type { Group } from 'three'
import type { AreaId, Incident, Snapshot, StageId, ZoneState } from '../../sim/types'
import { liveSnapshot, useApp } from '../../state/store'
import { color, stateColor } from '../../theme/tokens'
import { crispPosition } from './dom'
import { STAGE_ICON, STAGE_ORDER } from './icons'

/** Just above head height, so the pin's stem stands on the crowd it is about. */
const PIN_Y = 1.82
/** Where the pin stands for each area: over the trouble, and clear of that zone's gauge. */
const AREA_SPOT: Record<AreaId, [number, number]> = {
  A: [-4.3, 2.3],
  B: [2.2, -4.5],
  C: [-4.6, -5.8],
  D: [10.4, 3.3],
  W: [10.4, 6.9],
}
const ENTRANCE_SPOT: [number, number] = [-9.4, 8.3]
const LIGHT_STATE = { green: 'clear', amber: 'spilling', red: 'blocked' } as const

function isOpen(incident: Incident): boolean {
  return incident.status === 'new' || incident.status === 'watching'
}

function areaState(snap: Snapshot, incident: Incident): ZoneState {
  if (incident.stage === 'enter') return snap.store.state
  if (incident.area === 'W') return LIGHT_STATE[snap.walkway.light]
  return snap.zones[incident.area].state
}

function select(stage: StageId): void {
  useApp.getState().setStage(stage)
}

export function Beacons(): ReactNode {
  const anchors = useRef<(Group | null)[]>([])
  const pins = useRef<(HTMLButtonElement | null)[]>([])
  const memo = useMemo(() => STAGE_ORDER.map(() => ({ show: '', tint: '' })), [])

  useFrame(() => {
    const snap = liveSnapshot('main')
    for (let i = 0; i < STAGE_ORDER.length; i++) {
      const stage = STAGE_ORDER[i]
      let incident: Incident | null = null
      for (const candidate of snap.incidents) {
        if (candidate.stage === stage && isOpen(candidate)) { incident = candidate; break }
      }
      const pin = pins.current[i]
      const m = memo[i]
      const show = incident ? '1' : '0'
      if (pin && m.show !== show) { m.show = show; pin.dataset.show = show; pin.tabIndex = incident ? 0 : -1 }
      if (!incident) continue
      const spot = incident.stage === 'enter' ? ENTRANCE_SPOT : AREA_SPOT[incident.area]
      anchors.current[i]?.position.set(spot[0], PIN_Y, spot[1])
      // A withheld recommendation means the data is not trusted: the pin goes grey rather than claim a state.
      const tint = incident.withheld ? color.uncertain : stateColor[areaState(snap, incident)]
      if (pin && m.tint !== tint) { m.tint = tint; pin.style.background = tint }
    }
  })

  return (
    <>
      {STAGE_ORDER.map((stage, i) => {
        const Icon = STAGE_ICON[stage]
        return (
          <group key={stage} ref={(g) => { anchors.current[i] = g }}>
            <Html zIndexRange={[0, 0]} calculatePosition={crispPosition} style={{ pointerEvents: 'none' }}>
              <div className="ofl-anchor">
                <button
                  type="button"
                  className="ofl-pin"
                  data-show="0"
                  tabIndex={-1}
                  aria-label={stage}
                  ref={(el) => { pins.current[i] = el }}
                  onClick={() => select(stage)}
                >
                  <Icon size={18} strokeWidth={2} />
                </button>
              </div>
            </Html>
          </group>
        )
      })}
    </>
  )
}
