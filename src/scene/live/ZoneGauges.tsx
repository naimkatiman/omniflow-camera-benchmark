/**
 * The count-over-capacity gauges from the pitch deck: one pill beside each
 * zone, joined to it by a short line, and one for the whole store at the
 * entrance. They are the only marker a zone carries. They are screen-space
 * DOM so the numerals stay sharp, and they are updated by writing to elements
 * directly from the frame loop.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { ENTRANCE, FITTING_ROOM_COUNT, STORE, ZONES } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { COUNTER_BAR_Y, CUBICLE } from '../dims'
import { createGaugePlacer, type GaugePlacer, type GaugeSubject } from './gaugePlace'
import { CUT_STORE_S } from './held'
import { shownState } from './shownState'
import { FittingCard, StoreCard, ZoneCard, createSink, type GaugeSink } from './gaugeParts'
import {
  createMemo, heldCount, writeArc, writeCapacity, writeCount, writeForecast, writeHide, writeLook, writeShow, writeTick,
  type GaugeMemo,
} from './gaugeWrite'

export interface ZoneGaugesProps { arm: Arm }

const COUNT_ZONES = ['A', 'B', 'D'] as const
const NO_POINTER = { pointerEvents: 'none' } as const
/** Length of the line between a pill and the edge of its zone. */
const LEAD_PX = 22
const LEAD_COMPACT_PX = 12

interface Gauge { sink: GaugeSink; memo: GaugeMemo; place: GaugePlacer }

/**
 * What each gauge describes and where its pill would rather sit, as seen on
 * screen (right, upper right, above, upper left, left, lower left, below,
 * lower right; 0 is the favourite). Every camera looks in from the shopfront,
 * so "right of zone A" is the centre aisle and "left of the checkout" is the
 * open floor before it: bare floor in both cases.
 */
const SUBJECT: Record<'A' | 'B' | 'C' | 'D' | 'store', GaugeSubject> = {
  A: { rect: ZONES.A.rect, height: 0, sides: [0, 14, 30, 22, 8, 16, 22, 12] },
  B: { rect: ZONES.B.rect, height: 0, sides: [0, 25, 40, 30, 12, 10, 8, 6] },
  // The cubicles stand on this zone, so its outline is the block they make and the pill floats above their roofs.
  C: { rect: ZONES.C.rect, height: CUBICLE.height, sides: [14, 8, 0, 6, 12, 30, 40, 30] },
  D: { rect: ZONES.D.rect, height: 0, sides: [40, 30, 10, 6, 0, 14, 40, 40] },
  // The entrance gate under its counter bar. Below it on screen is the table in front of the shopfront.
  store: {
    rect: { x0: ENTRANCE.x0, z0: STORE.z1 - 1.1, x1: ENTRANCE.x1, z1: STORE.z1 },
    height: COUNTER_BAR_Y,
    sides: [8, 20, 24, 20, 6, 4, 0, 6],
  },
}

const ORIGIN: [number, number, number] = [0, 0, 0]

export function ZoneGauges({ arm }: ZoneGaugesProps): ReactNode {
  const compact = useApp((s) => s.compare)
  const gauges = useMemo(() => {
    const lead = (): number => (useApp.getState().compare ? LEAD_COMPACT_PX : LEAD_PX)
    const gauge = (id: keyof typeof SUBJECT): Gauge => {
      const sink = createSink()
      return { sink, memo: createMemo(), place: createGaugePlacer(sink, SUBJECT[id], lead) }
    }
    return { A: gauge('A'), B: gauge('B'), D: gauge('D'), C: gauge('C'), store: gauge('store') }
  }, [])
  const anim = useMemo(() => ({ timeS: 0 }), [])
  useEffect(() => () => {
    for (const g of Object.values(gauges)) g.place.release()
  }, [gauges])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const nowS = performance.now() / 1000
    const snap = liveSnapshot(arm)
    // A gauge leaves the model while the card that shows the same numbers in full is open.
    const stage = useApp.getState().stage
    // After a cut in the store clock the numbers held from the moment before mean nothing: take the new ones at once.
    if (Math.abs(snap.timeS - anim.timeS) > CUT_STORE_S) for (const g of Object.values(gauges)) g.memo.held.primed = false
    anim.timeS = snap.timeS

    for (const id of COUNT_ZONES) {
      const { sink, memo } = gauges[id]
      if (!sink.root) continue
      const zone = snap.zones[id]
      const blind = writeLook(sink, memo, shownState(arm, id, zone.state, snap.timeS), zone.quality)
      const count = heldCount(memo, zone.count, nowS)
      writeCount(sink, memo, count, blind, dt)
      writeCapacity(sink, memo, zone.capacity)
      writeArc(sink, memo, count, zone.capacity, blind)
      writeTick(sink, memo, count, zone.forecast.h5, zone.capacity, blind)
      if (id === 'D') writeHide(sink, memo, stage === 'pay')
      memo.primed = true
    }

    const fit = gauges.C
    if (fit.sink.root) {
      const zone = snap.zones.C
      const blind = writeLook(fit.sink, fit.memo, shownState(arm, 'C', zone.state, snap.timeS), zone.quality)
      // The number is the people waiting for a room; the ring fills as the rooms do.
      writeCount(fit.sink, fit.memo, heldCount(fit.memo, snap.fitting.queue, nowS), blind, dt)
      writeArc(fit.sink, fit.memo, FITTING_ROOM_COUNT - snap.fitting.free, FITTING_ROOM_COUNT, blind)
      writeHide(fit.sink, fit.memo, stage === 'fit')
      fit.memo.primed = true
    }

    const whole = gauges.store
    if (whole.sink.root) {
      const store = snap.store
      const state = shownState(arm, 'store', store.state, snap.timeS)
      const blind = writeLook(whole.sink, whole.memo, state, store.quality)
      const inside = heldCount(whole.memo, store.inside, nowS)
      writeCount(whole.sink, whole.memo, inside, blind, dt)
      writeCapacity(whole.sink, whole.memo, store.capacity)
      writeArc(whole.sink, whole.memo, inside, store.capacity, blind)
      writeTick(whole.sink, whole.memo, inside, store.forecast5, store.capacity, blind)
      writeForecast(whole.sink, whole.memo, store.forecast5, blind)
      // The store gauge appears when the store itself starts to fill.
      writeShow(whole.sink, whole.memo, state !== 'clear')
      writeHide(whole.sink, whole.memo, stage === 'enter')
      whole.memo.primed = true
    }
  })

  return (
    <>
      {COUNT_ZONES.map((id) => (
        <Html key={id} position={ORIGIN} zIndexRange={[0, 0]} calculatePosition={gauges[id].place.place} style={NO_POINTER}>
          <ZoneCard sink={gauges[id].sink} compact={compact} />
        </Html>
      ))}
      <Html position={ORIGIN} zIndexRange={[0, 0]} calculatePosition={gauges.C.place.place} style={NO_POINTER}>
        <FittingCard sink={gauges.C.sink} compact={compact} />
      </Html>
      <Html position={ORIGIN} zIndexRange={[0, 0]} calculatePosition={gauges.store.place.place} style={NO_POINTER}>
        <StoreCard sink={gauges.store.sink} compact={compact} />
      </Html>
    </>
  )
}
