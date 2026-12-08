import { describe, expect, it } from 'vitest'
import { auditMarkers, type AuditHit, type AuditScene, type MarkerBox } from './overlayAudit'

function scene(parts: Partial<Record<'people' | 'tags' | 'props', number[][]>> & { route?: number[][] }): AuditScene {
  const flat = (rows: number[][] | undefined): Float32Array => new Float32Array((rows ?? []).flat())
  return {
    people: flat(parts.people), peopleN: parts.people?.length ?? 0,
    tags: flat(parts.tags), tagN: parts.tags?.length ?? 0,
    route: flat(parts.route), routeN: parts.route?.length ?? 0,
    props: flat(parts.props), propN: parts.props?.length ?? 0,
  }
}

const pill = (name: string, left: number, top: number, tag = -1): MarkerBox => ({ name, left, top, right: left + 120, bottom: top + 40, tag })

function run(markers: MarkerBox[], s: AuditScene): AuditHit[] {
  const out: AuditHit[] = []
  auditMarkers(markers, s, out)
  return out
}

describe('auditMarkers', () => {
  it('passes a marker that stands clear of everything', () => {
    const s = scene({ people: [[300, 100, 320, 160]], tags: [[400, 10, 440, 30]], route: [[500, 500]], props: [[0, 300, 60, 380]] })
    expect(run([pill('A', 100, 100)], s)).toEqual([])
  })

  it('fails a marker that lies on a person', () => {
    const s = scene({ people: [[300, 100, 320, 160], [150, 110, 170, 170]] })
    expect(run([pill('A', 100, 100)], s)).toEqual([{ marker: 'A', on: 'person' }])
  })

  it('does not count a person whose box only grazes the marker', () => {
    const s = scene({ people: [[218, 100, 240, 160], [150, 138, 170, 200]] })
    expect(run([pill('A', 100, 100)], s)).toEqual([])
  })

  it('fails a marker on a staff tag, on a sign and on a route point', () => {
    const s = scene({ tags: [[200, 120, 250, 150]], props: [[90, 90, 130, 130]], route: [[160, 120]] })
    expect(run([pill('pay', 100, 100)], s).map((h) => h.on).sort()).toEqual(['route', 'sign', 'tag'])
  })

  it('fails the later of two markers that overlap', () => {
    expect(run([pill('A', 100, 100), pill('B', 180, 120)], scene({}))).toEqual([{ marker: 'B', on: 'marker' }])
  })

  it('lets a tag be itself and lets the route length sit on its route, but not on a person', () => {
    const s = scene({ tags: [[100, 100, 220, 140]], route: [[160, 120]], people: [[150, 110, 170, 170]] })
    expect(run([pill('route length', 100, 100, 0)], s)).toEqual([{ marker: 'route length', on: 'person' }])
  })
})
