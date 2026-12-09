import { describe, expect, it } from 'vitest'
import { changePct, mmss } from './format'

describe('changePct', () => {
  it('agrees with a calculator fed the figures the readout prints', () => {
    // Run 7's checkout wait: 63.127 s against 38.207 s, printed as 1:03 and 0:38. (63 - 38) / 63 is 39.7%.
    expect(mmss(63.127)).toBe('1:03')
    expect(mmss(38.207)).toBe('0:38')
    expect(changePct(63.127, 38.207)).toBe(-40)
  })

  it('keeps the other headline changes of run 7', () => {
    expect(changePct(422.75, 97.5)).toBe(-77)
    expect(changePct(175.594, 95.091)).toBe(-46)
    expect(changePct(121, 140)).toBe(16)
  })

  it('gives no percentage when the printed base is zero', () => {
    expect(changePct(0, 12)).toBeNull()
    expect(changePct(0.4, 12)).toBeNull()
  })
})
