import { describe, expect, it } from 'vitest'
import { ENTRANCE, EXIT, STORE, WALKWAY, ZONES } from '../../sim/layout'
import { TRAFFIC, trafficAt } from './traffic'

describe('trafficAt', () => {
  it('is nothing outside the walls', () => {
    expect(trafficAt(STORE.x0 - 1, 0)).toBe(TRAFFIC.none)
    expect(trafficAt(STORE.x1 + 2, -4)).toBe(TRAFFIC.none)
    expect(trafficAt(0, STORE.z0 - 1.5)).toBe(TRAFFIC.none)
    expect(trafficAt(0, STORE.z1 + 1)).toBe(TRAFFIC.none)
    expect(trafficAt(200, 200)).toBe(TRAFFIC.none)
  })

  it('counts the ground in front of both doors, where people arrive and leave', () => {
    expect(trafficAt(ENTRANCE.centre[0], STORE.z1 + 1)).toBe(TRAFFIC.door)
    expect(trafficAt(EXIT.centre[0], STORE.z1 + 1)).toBe(TRAFFIC.door)
  })

  it('ranks the through-route above a zone and a zone above a dead corner', () => {
    const walkway = trafficAt(0, (WALKWAY.z0 + WALKWAY.z1) / 2)
    const zone = trafficAt(-11.6, 2.2)
    // East of zone B, north of the checkout: no path and no zone.
    const corner = trafficAt(11.5, -6)
    expect(walkway).toBe(TRAFFIC.walkway)
    expect(zone).toBeGreaterThanOrEqual(TRAFFIC.zone)
    expect(zone).toBeLessThan(walkway)
    expect(corner).toBeLessThan(TRAFFIC.zone)
    expect(corner).toBeGreaterThan(TRAFFIC.none)
  })

  it('marks the aisles between the zones as paths', () => {
    // The centre aisle between zone A and the checkout.
    expect(trafficAt(-0.6, 1)).toBeCloseTo(TRAFFIC.path, 5)
    expect(trafficAt(ZONES.D.rect.x0 - 0.6, 1.6)).toBeCloseTo(TRAFFIC.path, 5)
  })
})
