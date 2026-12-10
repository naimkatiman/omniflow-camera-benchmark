// Blender-authored choreography (public/models/choreo.json). Every animated node whose name starts with a group's
// prefix belongs to that group; the group's tracks are gathered into one clip on one AnimationMixer, and the stage sets
// the group's time itself every frame. Nothing free-runs. A group or segment the model does not carry holds its rest.
import { AnimationClip, AnimationMixer, PropertyBinding, type AnimationAction, type KeyframeTrack, type Object3D } from 'three'
import type { ChoreoCue, ChoreoGroup, ChoreoSegment } from '../contracts'

export interface ChoreoGroupSpec {
  nodePrefix: string
  rest: number
  segments: Partial<Record<ChoreoSegment, [number, number]>>
}

export interface ChoreoSpec {
  fps?: number
  groups: Partial<Record<ChoreoGroup, ChoreoGroupSpec>>
}

export function parseChoreo(raw: unknown): ChoreoSpec {
  const groups: ChoreoSpec['groups'] = {}
  const source = (raw as { groups?: Record<string, unknown> } | null)?.groups ?? {}
  for (const [name, g] of Object.entries(source)) {
    const spec = g as Partial<ChoreoGroupSpec> | null
    if (!spec || typeof spec.nodePrefix !== 'string' || !spec.nodePrefix) continue
    const segments: ChoreoGroupSpec['segments'] = {}
    for (const [seg, span] of Object.entries(spec.segments ?? {})) {
      if (Array.isArray(span) && span.length === 2 && span.every((v) => typeof v === 'number' && Number.isFinite(v))) {
        segments[seg as ChoreoSegment] = [span[0] as number, span[1] as number]
      }
    }
    groups[name as ChoreoGroup] = { nodePrefix: spec.nodePrefix, rest: typeof spec.rest === 'number' ? spec.rest : 0, segments }
  }
  return { fps: (raw as { fps?: number } | null)?.fps, groups }
}

interface Group {
  name: ChoreoGroup
  spec: ChoreoGroupSpec
  mixer: AnimationMixer
  action: AnimationAction
  duration: number
  nodes: Object3D[]
  time: number
  /** The cue the group is following, as a key, so re-applying the same step does not restart a segment. */
  key: string
  /** A segment being played: from, to, and how long to wait first (for the camera to arrive). */
  play: { from: number; to: number; wait: number } | null
}

const nodeOf = (track: KeyframeTrack): string => PropertyBinding.parseTrackName(track.name).nodeName

export class Choreography {
  private readonly groups: Group[] = []

  constructor(root: Object3D, clips: readonly AnimationClip[], spec: ChoreoSpec) {
    const tracks = clips.flatMap((clip) => clip.tracks)
    for (const [name, g] of Object.entries(spec.groups) as [ChoreoGroup, ChoreoGroupSpec][]) {
      const mine = tracks.filter((t) => nodeOf(t).startsWith(g.nodePrefix))
      if (mine.length === 0) continue
      const clip = new AnimationClip(name, -1, mine.map((t) => t.clone()))
      const mixer = new AnimationMixer(root)
      const action = mixer.clipAction(clip)
      action.play()
      const names = new Set(mine.map(nodeOf))
      const nodes: Object3D[] = []
      root.traverse((o) => { if (names.has(o.name)) nodes.push(o) })
      const group: Group = { name, spec: g, mixer, action, duration: clip.duration, nodes, time: g.rest, key: 'rest', play: null }
      this.groups.push(group)
      this.seek(group, g.rest)
    }
  }

  /** Groups the model carries, for the harness. */
  get names(): ChoreoGroup[] {
    return this.groups.map((g) => g.name)
  }

  /** wait: seconds before a played segment starts (the camera glide still running). */
  apply(cues: Partial<Record<ChoreoGroup, ChoreoCue>> | undefined, immediate: boolean, wait: number): void {
    for (const g of this.groups) {
      const cue = cues?.[g.name]
      const span = cue ? g.spec.segments[cue.segment] : undefined
      const key = cue && span ? `${cue.segment}:${cue.at}` : 'rest'
      if (!cue || !span) {
        g.key = key
        g.play = null
        this.seek(g, g.spec.rest)
        continue
      }
      if (cue.at === 'start') {
        g.play = null
        this.seek(g, span[0])
      } else if (cue.at === 'end' || immediate) {
        g.play = null
        this.seek(g, span[1])
      } else if (key !== g.key) {
        // Played once from its start to its end in real time, then held. The same cue again keeps what is happening.
        g.play = { from: span[0], to: span[1], wait }
        this.seek(g, span[0])
      }
      g.key = key
    }
  }

  /** Advances played segments. Returns true while any is still running. */
  update(dt: number): boolean {
    let running = false
    for (const g of this.groups) {
      const p = g.play
      if (!p) continue
      running = true
      if (p.wait > 0) {
        p.wait -= dt
        continue
      }
      const t = Math.min(p.to, g.time + dt)
      this.seek(g, t)
      if (t >= p.to) g.play = null
    }
    return running
  }

  /** Seconds until a group's played segment reaches its end (its wait included); 0 when it is not playing. */
  remaining(group: ChoreoGroup): number {
    const g = this.groups.find((x) => x.name === group)
    const p = g?.play
    return g && p ? Math.max(0, p.wait) + Math.max(0, p.to - g.time) : 0
  }

  get playing(): boolean {
    return this.groups.some((g) => g.play !== null)
  }

  /**
   * The node of a group that travels furthest across a segment (the dispatched staff member, not a colleague who
   * stays at a counter). Null when the model carries no such group or segment.
   */
  mover(group: ChoreoGroup, segment: ChoreoSegment): Object3D | null {
    const g = this.groups.find((x) => x.name === group)
    const span = g?.spec.segments[segment]
    if (!g || !span || g.nodes.length === 0) return null
    const keep = g.time
    const at = (t: number): [number, number][] => {
      this.seek(g, t)
      return g.nodes.map((n) => {
        n.updateWorldMatrix(true, false)
        const e = n.matrixWorld.elements
        return [e[12] ?? 0, e[14] ?? 0]
      })
    }
    const a = at(span[0])
    const b = at(span[1])
    this.seek(g, keep)
    let best = 0
    let node: Object3D | null = null
    g.nodes.forEach((n, i) => {
      const d = Math.hypot((a[i] as [number, number])[0] - (b[i] as [number, number])[0], (a[i] as [number, number])[1] - (b[i] as [number, number])[1])
      if (d > best) {
        best = d
        node = n
      }
    })
    return node
  }

  /** Samples where one node of a group stands across a segment. Restores the group's time afterwards. */
  samplePath(group: ChoreoGroup, segment: ChoreoSegment, node: Object3D, count: number): [number, number][] | null {
    const g = this.groups.find((x) => x.name === group)
    const span = g?.spec.segments[segment]
    if (!g || !span) return null
    const keep = g.time
    const out: [number, number][] = []
    for (let i = 0; i <= count; i++) {
      this.seek(g, span[0] + ((span[1] - span[0]) * i) / count)
      node.updateWorldMatrix(true, false)
      const e = node.matrixWorld.elements
      out.push([e[12] ?? 0, e[14] ?? 0])
    }
    this.seek(g, keep)
    return out
  }

  private seek(g: Group, t: number): void {
    g.time = t
    // With a zero step the action reads exactly this time: no wrapping, no finishing, no drift.
    g.action.time = Math.max(0, Math.min(g.duration, t))
    g.mixer.update(0)
  }

  dispose(): void {
    for (const g of this.groups) {
      g.mixer.stopAllAction()
      g.mixer.uncacheRoot(g.mixer.getRoot())
    }
  }
}
