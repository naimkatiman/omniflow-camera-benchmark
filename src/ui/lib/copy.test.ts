import { describe, expect, it } from 'vitest'
import type { Incident } from '../../sim/types'
import { followWord, verdict } from './copy'

/** Only the fields the verdict reads. */
function incident(status: Incident['status'], improved: boolean | null): Incident {
  return { status, outcome: improved === null ? null : { improved } } as unknown as Incident
}

describe('verdict', () => {
  it('is the engine’s finding once the action has been checked', () => {
    expect(verdict(incident('verified', true))).toBe(true)
    expect(verdict(incident('verified', false))).toBe(false)
    expect(followWord(incident('verified', true))).toBe('Worked')
    expect(followWord(incident('verified', false))).toBe('No change')
  })

  // The engine clears a checked alert in the same tick when its trouble is already gone, which is the best case.
  it('survives the alert clearing, so an action that removed the trouble still reads Worked', () => {
    expect(verdict(incident('cleared', true))).toBe(true)
    expect(followWord(incident('cleared', true))).toBe('Worked')
    expect(followWord(incident('cleared', false))).toBe('No change')
  })

  it('is absent before the check, and for an alert that cleared with nothing checked', () => {
    expect(verdict(incident('actioned', null))).toBeNull()
    expect(followWord(incident('actioned', null))).toBe('Active')
    expect(verdict(incident('cleared', null))).toBeNull()
    expect(followWord(incident('cleared', null))).toBeNull()
    expect(verdict(incident('dismissed', null))).toBeNull()
  })
})
