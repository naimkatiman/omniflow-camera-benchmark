/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHARTED_SEED, SPILL_JUMP_S } from './spillJump'

// The landing jump must open the twin where the dashboard's chart says the walkway alert is about to come.
const surge = JSON.parse(readFileSync(new URL('../../../public/dashboard/surge.json', import.meta.url), 'utf8'))

describe('landing quick jump', () => {
  it('is the recorded run.openAtS of the charted seed', () => {
    expect(CHARTED_SEED).toBe(surge.seed)
    expect(SPILL_JUMP_S).toBe(surge.run.openAtS)
  })

  it('lands 30 s before the charted walkway alert', () => {
    const walkway = surge.run.actions.filter((a: { rule: string }) => a.rule === surge.run.walkwayRule)
    expect(walkway.length).toBeGreaterThan(0)
    expect(walkway[0].raisedS - SPILL_JUMP_S).toBe(30)
  })
})
