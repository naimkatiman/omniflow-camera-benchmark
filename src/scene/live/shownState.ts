/**
 * The state each zone is drawn in. The engine's state can hover on a
 * threshold and change several times a second at fast playback; drawn as it
 * comes, the pill, its pulse and the floor border would blink. So what is
 * drawn rises with the engine at once and falls only once the calmer state
 * has lasted (held.ts). The pill and the floor ask here, so they always agree.
 */
import type { ZoneId, ZoneState } from '../../sim/types'
import type { Arm } from '../../state/store'
import { CUT_STORE_S, createHeld, flushHeld, holdLevel, type Held } from './held'
import { STATE_ORDER } from './icons'

export type StateSubject = ZoneId | 'store'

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
  const level = cut ? flushHeld(slot.held, LEVEL[state]) : holdLevel(slot.held, LEVEL[state], performance.now() / 1000)
  return STATE_ORDER[level]
}
