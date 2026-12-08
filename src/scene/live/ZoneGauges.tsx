/**
 * The count-over-capacity gauges from the pitch deck, one floating above each
 * zone and one for the whole store at the entrance. They are screen-space DOM
 * so the numerals stay sharp, and they are updated by writing to elements
 * directly from the frame loop.
 */
import { useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { ENTRANCE_SENSOR, ZONES } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { crispPosition } from './dom'
import { FittingCard, StoreCard, ZoneCard, createSink } from './gaugeParts'
import {
  createMemo, writeAge, writeArc, writeCapacity, writeCount, writeForecast, writeLook, writeRooms, writeShow,
  writeSub, writeTick,
} from './gaugeWrite'
import { PROP } from './shared'

export interface ZoneGaugesProps { arm: Arm }

const COUNT_ZONES = ['A', 'B', 'D'] as const
const NO_POINTER = { pointerEvents: 'none' } as const

/**
 * Metres from the zone anchor to where its gauge floats. B and D are moved off their anchors so the gauge does
 * not cover the sale banner behind zone B or the checkout screen from the overview and checkout cameras.
 */
const GAUGE_OFFSET: Record<'A' | 'B' | 'C' | 'D', [number, number]> = { A: [0, 0], B: [-1.6, 2.3], C: [0, 0], D: [-2.4, 1] }

function anchor(id: 'A' | 'B' | 'C' | 'D'): [number, number, number] {
  return [ZONES[id].anchor[0] + GAUGE_OFFSET[id][0], PROP.gaugeY, ZONES[id].anchor[1] + GAUGE_OFFSET[id][1]]
}
const STORE_ANCHOR: [number, number, number] = [ENTRANCE_SENSOR[0], PROP.gaugeY, ENTRANCE_SENSOR[1]]

export function ZoneGauges({ arm }: ZoneGaugesProps): ReactNode {
  const compact = useApp((s) => s.compare)
  const gauges = useMemo(() => ({
    A: { sink: createSink(), memo: createMemo() },
    B: { sink: createSink(), memo: createMemo() },
    D: { sink: createSink(), memo: createMemo() },
    C: { sink: createSink(), memo: createMemo() },
    store: { sink: createSink(), memo: createMemo() },
  }), [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)

    for (const id of COUNT_ZONES) {
      const { sink, memo } = gauges[id]
      if (!sink.root) continue
      const zone = snap.zones[id]
      const blind = writeLook(sink, memo, zone.state, zone.quality)
      writeCount(sink, memo, zone.count, blind, dt)
      writeCapacity(sink, memo, zone.capacity)
      writeArc(sink, memo, zone.count, zone.capacity, blind)
      writeTick(sink, memo, zone.count, zone.forecast.h5, zone.capacity, blind)
      writeAge(sink, memo, zone.ageS, blind)
      memo.primed = true
    }

    const fit = gauges.C
    if (fit.sink.root) {
      const zone = snap.zones.C
      const blind = writeLook(fit.sink, fit.memo, zone.state, zone.quality)
      writeCount(fit.sink, fit.memo, snap.fitting.free, blind, dt)
      writeSub(fit.sink, fit.memo, snap.fitting.queue, blind, dt)
      writeRooms(fit.sink, fit.memo, snap.fitting.rooms, blind)
      writeAge(fit.sink, fit.memo, zone.ageS, blind)
      fit.memo.primed = true
    }

    const whole = gauges.store
    if (whole.sink.root) {
      const store = snap.store
      const blind = writeLook(whole.sink, whole.memo, store.state, store.quality)
      writeCount(whole.sink, whole.memo, store.inside, blind, dt)
      writeCapacity(whole.sink, whole.memo, store.capacity)
      writeArc(whole.sink, whole.memo, store.inside, store.capacity, blind)
      writeTick(whole.sink, whole.memo, store.inside, store.forecast5, store.capacity, blind)
      writeForecast(whole.sink, whole.memo, store.forecast5, blind)
      writeAge(whole.sink, whole.memo, store.ageS, blind)
      // The store gauge appears when the entrance is the subject, or when the store itself starts to fill.
      writeShow(whole.sink, whole.memo, useApp.getState().stage === 'enter' || store.state !== 'clear')
      whole.memo.primed = true
    }
  })

  return (
    <>
      {COUNT_ZONES.map((id) => (
        <Html key={id} position={anchor(id)} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
          <ZoneCard sink={gauges[id].sink} compact={compact} />
        </Html>
      ))}
      <Html position={anchor('C')} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
        <FittingCard sink={gauges.C.sink} compact={compact} />
      </Html>
      <Html position={STORE_ANCHOR} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
        <StoreCard sink={gauges.store.sink} compact={compact} />
      </Html>
    </>
  )
}
