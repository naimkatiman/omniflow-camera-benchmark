/**
 * The check behind "a marker never covers what it reports": every marker on
 * the model (zone pills, the walkway width, the route length) against every
 * person, staff tag, route point, sign and other marker, as boxes on screen.
 * Pure numbers, so it runs in a unit test, and the frame loop runs it on the
 * judged shots and reports what it finds (ZoneGauges.tsx).
 */

export interface MarkerBox {
  name: string
  left: number
  top: number
  right: number
  bottom: number
  /** Index of this marker's own box in the tag list, when it is one of the tags; -1 otherwise. */
  tag: number
}

/** What a marker may not cover, as flat lists: boxes are left, top, right, bottom; route points are x, y. */
export interface AuditScene {
  people: Float32Array
  peopleN: number
  tags: Float32Array
  tagN: number
  route: Float32Array
  routeN: number
  props: Float32Array
  propN: number
}

export type CoveredKind = 'person' | 'tag' | 'route' | 'sign' | 'marker'

export interface AuditHit { marker: string; on: CoveredKind }

/**
 * Two boxes that share less than this in either direction do not count as one covering the other: a person's box is
 * an estimate of a figure, and a pill's corners are rounded away.
 */
export const AUDIT_SLACK_PX = 3

function overlaps(m: MarkerBox, boxes: Float32Array, at: number): boolean {
  return Math.min(m.right, boxes[at + 2]) - Math.max(m.left, boxes[at]) > AUDIT_SLACK_PX
    && Math.min(m.bottom, boxes[at + 3]) - Math.max(m.top, boxes[at + 1]) > AUDIT_SLACK_PX
}

/** Appends one hit to `out` for every kind of thing each marker covers. Returns the number of hits added. */
export function auditMarkers(markers: readonly MarkerBox[], scene: AuditScene, out: AuditHit[]): number {
  const before = out.length
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i]
    for (let p = 0; p < scene.peopleN; p++) {
      if (overlaps(m, scene.people, p * 4)) { out.push({ marker: m.name, on: 'person' }); break }
    }
    for (let t = 0; t < scene.tagN; t++) {
      if (t !== m.tag && overlaps(m, scene.tags, t * 4)) { out.push({ marker: m.name, on: 'tag' }); break }
    }
    for (let r = 0; r < scene.routeN; r++) {
      const x = scene.route[r * 2]
      const y = scene.route[r * 2 + 1]
      if (x > m.left + AUDIT_SLACK_PX && x < m.right - AUDIT_SLACK_PX && y > m.top + AUDIT_SLACK_PX && y < m.bottom - AUDIT_SLACK_PX) {
        // The route length is written on the route: that is where it belongs.
        if (m.tag < 0) out.push({ marker: m.name, on: 'route' })
        break
      }
    }
    for (let s = 0; s < scene.propN; s++) {
      if (overlaps(m, scene.props, s * 4)) { out.push({ marker: m.name, on: 'sign' }); break }
    }
    for (let j = 0; j < i; j++) {
      const o = markers[j]
      if (Math.min(m.right, o.right) - Math.max(m.left, o.left) > AUDIT_SLACK_PX && Math.min(m.bottom, o.bottom) - Math.max(m.top, o.top) > AUDIT_SLACK_PX) {
        out.push({ marker: m.name, on: 'marker' })
        break
      }
    }
  }
  return out.length - before
}
