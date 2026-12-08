import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Bot, Hand, Pause, Play, RotateCcw } from 'lucide-react'
import { SPEEDS, useApp } from '../../state/store'
import type { Incident, Snapshot } from '../../sim/types'
import { runs, type GlyphKind } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { clamp, mmss } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'

const W = 1000
const H = 64
const SAMPLE_S = 10
const KEY_STEP_S = 30
const TICK_EVERY_S = 600

interface ChartPaths { arrival: string; arrivalLine: string; observed: string; backfilled: string; bands: [number, number][] }

/** Everything the chart draws from the series. Rebuilt only when the engine hands over new arrays. */
function buildPaths(snap: Snapshot): ChartPaths {
  const { series, arrivalProfile, durationS } = snap
  const x = (t: number): number => (t / durationS) * W
  const peakArrival = Math.max(1, ...arrivalProfile)
  const stepS = durationS / Math.max(1, arrivalProfile.length)
  const top = arrivalProfile.map((v, i) => `${x((i + 0.5) * stepS).toFixed(1)} ${(H - (v / peakArrival) * (H - 14)).toFixed(1)}`)
  const first = (H - (arrivalProfile[0] / peakArrival) * (H - 14)).toFixed(1)
  const last = (H - (arrivalProfile[arrivalProfile.length - 1] / peakArrival) * (H - 14)).toFixed(1)
  const arrival = arrivalProfile.length ? `M0 ${H}L0 ${first}L${top.join('L')}L${W} ${last}L${W} ${H}Z` : ''
  const arrivalLine = arrivalProfile.length ? `M0 ${first}L${top.join('L')}L${W} ${last}` : ''

  const scale = Math.max(snap.store.capacity, ...series.inside) * 1.08
  const y = (v: number): number => H - 2 - (v / scale) * (H - 8)
  let observed = ''
  let backfilled = ''
  series.t.forEach((t, i) => {
    const point = `${x(t).toFixed(1)} ${y(series.inside[i]).toFixed(1)}`
    observed += `${i === 0 ? 'M' : 'L'}${point}`
    // A sample that arrived late is drawn again on top in another colour, joined to the sample before it.
    if (i > 0 && series.backfilled[i]) backfilled += `M${x(series.t[i - 1]).toFixed(1)} ${y(series.inside[i - 1]).toFixed(1)}L${point}`
  })
  const bands = runs(series.blocked).map(([a, b]): [number, number] => [x(series.t[a]), x(series.t[b - 1] + SAMPLE_S)])
  return { arrival, arrivalLine, observed, backfilled, bands }
}

function raisedKind(incident: Incident): GlyphKind {
  if (incident.withheld) return 'uncertain'
  return incident.area === 'W' ? 'blocked' : 'spilling'
}

interface Mark { key: string; t: number; kind: GlyphKind; action: boolean; /** 0 is the top row; a mark too close to the one before it drops a row. */ lane: number }

/** Room one marker needs, and the rows there are for markers that fall closer together than that. */
const MARK_PX = 14
const MARK_LANES = 3

/** An alert's marker and the marker of its action, in time order, each in the highest row where it touches no other. */
function layMarks(incidents: readonly Incident[], durationS: number, widthPx: number): Mark[] {
  const marks = incidents
    .flatMap((i) => [
      { key: `r-${i.id}`, t: i.raisedAtS, kind: raisedKind(i), action: false },
      ...(i.actionedAtS === null ? [] : [{ key: `a-${i.id}`, t: i.actionedAtS, kind: 'active' as const, action: true }]),
    ])
    .sort((a, b) => a.t - b.t)
  const lastX: number[] = []
  return marks.map((m) => {
    const x = (m.t / durationS) * widthPx
    let lane = 0
    while (lane < MARK_LANES - 1 && lastX[lane] !== undefined && x - lastX[lane] < MARK_PX) lane += 1
    lastX[lane] = x
    return { ...m, lane }
  })
}

function TimeChart(): ReactNode {
  const snap = useSnap()
  const seek = useApp((s) => s.seek)
  const ref = useRef<HTMLDivElement>(null)
  const [dragS, setDragS] = useState<number | null>(null)
  const { durationS } = snap
  // At most 180 samples, rebuilt when a new snapshot arrives (about 8 times a second) and not while dragging.
  const paths = useMemo(() => buildPaths(snap), [snap])

  const timeAt = (clientX: number): number => {
    const box = ref.current?.getBoundingClientRect()
    return box ? clamp((clientX - box.left) / box.width, 0, 1) * durationS : 0
  }
  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragS(timeAt(e.clientX))
  }
  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (dragS !== null) setDragS(timeAt(e.clientX))
  }
  const onUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (dragS === null) return
    setDragS(null)
    seek(Math.round(timeAt(e.clientX)))
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = e.key === 'ArrowRight' ? KEY_STEP_S : e.key === 'ArrowLeft' ? -KEY_STEP_S : 0
    if (!step) return
    e.preventDefault()
    seek(clamp(snap.timeS + step, 0, durationS))
  }

  const headS = dragS ?? snap.timeS
  const pct = (t: number): string => `${clamp(t / durationS, 0, 1) * 100}%`
  const ticks = Array.from({ length: Math.floor(durationS / TICK_EVERY_S) + 1 }, (_, i) => i * TICK_EVERY_S)
  const nowX = (snap.timeS / durationS) * W
  // The chart's own width is known after the first paint; a snapshot arrives several times a second, so the rows settle at once.
  const marks = layMarks(snap.incidents, durationS, ref.current?.clientWidth ?? W)

  return (
    <div
      ref={ref} className={`of-tl__chart${dragS !== null ? ' is-dragging' : ''}`} role="slider" tabIndex={0}
      aria-label="Scenario time" aria-valuemin={0} aria-valuemax={durationS} aria-valuenow={Math.round(headS)} aria-valuetext={mmss(headS)}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDragS(null)} onKeyDown={onKey}
    >
      <svg className="of-tl__svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden focusable={false}>
        <defs>
          <clipPath id="of-tl-past"><rect x={0} y={0} width={nowX} height={H} /></clipPath>
          <clipPath id="of-tl-ahead"><rect x={nowX} y={0} width={W - nowX} height={H} /></clipPath>
        </defs>
        {/* Planned arrivals: solid where they have happened, a dashed outline where they are still a plan. With the link down the plan is all there is to go on, so it fades. */}
        <path className="of-tl__arrival" d={paths.arrival} clipPath="url(#of-tl-past)" />
        <g className={`of-tl__ahead${snap.link.down ? ' is-stale' : ''}`} clipPath="url(#of-tl-ahead)">
          <path className="of-tl__plan-fill" d={paths.arrival} />
          <path className="of-tl__plan" d={paths.arrivalLine} />
        </g>
        {paths.bands.map(([a, b]) => <rect key={a} className="of-tl__band" x={a} y={0} width={Math.max(2, b - a)} height={H} />)}
        <path className="of-tl__observed" d={paths.observed} />
        {paths.backfilled && <path className="of-tl__backfilled" d={paths.backfilled} />}
      </svg>
      {marks.map((m) => (
        <span key={m.key} className={`of-tl__mark${m.action ? ' of-tl__mark--action' : ''}`} data-lane={m.lane} style={{ left: pct(m.t) }}>
          <StateGlyph kind={m.kind} size={12} />
        </span>
      ))}
      <span className="of-tl__head" style={{ left: pct(headS) }}>
        <span className="of-tl__knob" />
        {dragS !== null && <span className="of-tl__bubble">{mmss(dragS)}</span>}
      </span>
      <span className="of-tl__axis" aria-hidden>
        {/* The unit of the axis is printed once, on its last tick. */}
        {ticks.map((t, i) => <span key={t} style={{ left: pct(t) }}>{i === ticks.length - 1 ? `${t / 60} min` : t / 60}</span>)}
      </span>
    </div>
  )
}

/** Bottom centre: the half hour at a glance, the playhead, and the transport. */
export function Timeline(): ReactNode {
  const playing = useApp((s) => s.playing)
  const speed = useApp((s) => s.speed)
  const autopilot = useApp((s) => s.autopilot)
  const compare = useApp((s) => s.compare)
  const setPlaying = useApp((s) => s.setPlaying)
  const setSpeed = useApp((s) => s.setSpeed)
  const setAutopilot = useApp((s) => s.setAutopilot)
  const reset = useApp((s) => s.reset)

  return (
    <section className="of-timeline of-card" data-testid="timeline" data-panel="timeline" aria-label="Scenario timeline">
      <div className="of-tl__transport">
        <button type="button" className="of-tl__play" data-testid="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}>
          <Ico icon={playing ? Pause : Play} size={20} />
        </button>
        <div className="of-seg" role="radiogroup" aria-label="Simulation speed">
          {SPEEDS.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={speed === v} aria-label={`${v} times speed`} onClick={() => setSpeed(v)}>
              {v}&times;
            </button>
          ))}
        </div>
        <button type="button" className="of-iconbtn" data-testid="reset" aria-label="Reset the scenario" data-tip="Reset" data-tip-pos="above" onClick={reset}>
          <Ico icon={RotateCcw} />
        </button>
      </div>
      <TimeChart />
      <div className="of-tl__end">
        <button
          type="button" className="of-switch" role="switch" aria-checked={autopilot} aria-label="Autopilot: OmniFlow decides and dispatches by itself"
          onClick={() => setAutopilot(!autopilot)}
        >
          <span className="of-switch__track"><span className="of-switch__thumb" /></span>
          <Ico icon={autopilot ? Bot : Hand} size={18} />
          <span className="of-switch__label">{autopilot ? 'Autopilot' : 'Manual'}</span>
        </button>
        {/* The key to the markers over the chart. In the comparison only: the word budgets of the other views have no room for it. */}
        {compare && (
          <span className="of-tl__key of-label" aria-hidden>
            <StateGlyph kind="blocked" size={12} />Alert
            <StateGlyph kind="active" size={12} />Action
          </span>
        )}
      </div>
    </section>
  )
}
