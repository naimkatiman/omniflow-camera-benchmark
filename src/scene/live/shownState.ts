/**
 * The state each place is drawn in, for its pill and for its floor border.
 * The source is the engine's one state per place (ZoneView.state and
 * StoreView.state: the crowd state, never clear under an open alert), which
 * the rail and the cards show too. Paused, at 1x and at 10x it is drawn as it
 * comes. Played faster, the engine's own five seconds of calm pass in a
 * fraction of a second and a state on a threshold would blink, so there a fall is held
 * for a moment of real time (held.ts). The hold delays a fall; it never shows
 * a state the engine did not give. The pill and the floor ask here, so they
 * always agree with each other.
 */
import type { ZoneId, ZoneState } from '../../sim/types'
import { useApp, type Arm } from '../../state/store'
import { CUT_STORE_S, FAST_FALL_HOLD_S, createHeld, flushHeld, holdLevel, type Held } from './held'
import { STATE_ORDER } from './icons'

export type StateSubject = ZoneId | 'store'

/**
 * Up to this speed the pill and the floor take the engine's state as it comes, so they change in the same moment
 * as the alert card and the rail, which never wait. Only the two fastest speeds hold a fall.
 */
const HOLD_ABOVE_SPEED = 10

const LEVEL: Record<ZoneState, number> = { clear: 0, building: 1, spilling: 2, blocked: 3 }

interface Slot { held: Held; timeS: number }

function createSlots(): Record<StateSubject, Slot> {
  const slot = (): Slot => ({ held: createHeld(), timeS: 0 })
  return { A: slot(), B: slot(), C: slot(), D: slot(), store: slot() }
}

const SLOTS: Record<Arm, Record<StateSubject, Slot>> = { main: createSlots(), shadow: createSlots() }

/**
 * The state to draw for one zone (or the whole store) this frame. timeS is
 * the store clock of the snapshot the state came from: after a cut in it the
 * engine's state is taken as it is.
 */
export function shownState(arm: Arm, subject: StateSubject, state: ZoneState, timeS: number): ZoneState {
  const slot = SLOTS[arm][subject]
  const cut = Math.abs(timeS - slot.timeS) > CUT_STORE_S
  slot.timeS = timeS
  const app = useApp.getState()
  const holdS = app.playing && app.speed > HOLD_ABOVE_SPEED ? FAST_FALL_HOLD_S : 0
  const level = cut ? flushHeld(slot.held, LEVEL[state]) : holdLevel(slot.held, LEVEL[state], performance.now() / 1000, holdS)
  return STATE_ORDER[level]
}
