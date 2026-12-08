/**
 * Markup of the count-over-limit gauges. One pill for every place: a ring
 * that fills with the count and carries the place's mark in its middle (the
 * zone letter, or the rail's icon for a place that is a whole stage), the
 * count over its limit, and the state as the interface's own glyph and word.
 * Rendered once; every element that changes is handed to a sink object so the
 * frame loop can write to it directly instead of going through React state.
 */
import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { color } from '../../theme/tokens'
import { StateGlyph } from '../../ui/widgets/glyphs'
import { STATE_ORDER } from './icons'

/** Ring geometry in viewBox units (the ring is 52 px in the full gauge). */
export const RING = { box: 52, c: 26, r: 18, width: 5, overR: 24, overWidth: 2.5 } as const
export const RING_LEN = 2 * Math.PI * RING.r
export const OVER_LEN = 2 * Math.PI * RING.overR

/** What names the place in the middle of the ring. */
export type GaugeMark = { letter: string } | { icon: LucideIcon }

export interface GaugeSink {
  root: HTMLDivElement | null
  /** The line from the pill to the edge of the zone it describes. */
  lead: HTMLDivElement | null
  track: SVGCircleElement | null
  arc: SVGCircleElement | null
  over: SVGCircleElement | null
  /** Dashed arcs from the observed value to the forecast, on the main ring and on the overflow lap. */
  aheadIn: SVGPathElement | null
  aheadOut: SVGPathElement | null
  tickIn: SVGGElement | null
  tickOut: SVGGElement | null
  /** One state glyph per crowd state, in STATE_ORDER, and the one for a place the store cannot see. */
  glyphs: (HTMLSpanElement | null)[]
  blind: HTMLSpanElement | null
  num: HTMLSpanElement | null
  cap: HTMLSpanElement | null
  word: HTMLSpanElement | null
  hatch: string
}

export function createSink(): GaugeSink {
  return {
    root: null, lead: null, track: null, arc: null, over: null, aheadIn: null, aheadOut: null, tickIn: null, tickOut: null,
    glyphs: [], blind: null, num: null, cap: null, word: null, hatch: '',
  }
}

const spin = `rotate(-90 ${RING.c} ${RING.c})`
const tickStyle = { transformOrigin: `${RING.c}px ${RING.c}px`, transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms', opacity: 0 } as const
const MARK_ICON_PX = 18

interface TickProps { from: number; to: number; assign: (el: SVGGElement | null) => void }

/** The 5 minute forecast: a dashed system-blue tick across the ring. Dashed because it is predicted, not observed. */
function ForecastTick({ from, to, assign }: TickProps): ReactNode {
  return (
    <g ref={assign} style={tickStyle}>
      <line x1={RING.c} y1={RING.c - to} x2={RING.c} y2={RING.c - from} stroke={color.card} strokeWidth={4.6} strokeLinecap="round" />
      <line x1={RING.c} y1={RING.c - to} x2={RING.c} y2={RING.c - from} stroke={color.system} strokeWidth={2.2} strokeDasharray="2.5 1.5" />
    </g>
  )
}

interface RingProps { sink: GaugeSink; mark: GaugeMark }

function Ring({ sink, mark }: RingProps): ReactNode {
  const hatch = `ofl-hatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  sink.hatch = hatch
  return (
    <svg className="ofl-ring" viewBox={`0 0 ${RING.box} ${RING.box}`} aria-hidden="true">
      <defs>
        <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill={color.line} />
          <rect width="1.7" height="4" fill={color.uncertain} />
        </pattern>
      </defs>
      <circle ref={(el) => { sink.track = el }} className="ofl-track" cx={RING.c} cy={RING.c} r={RING.r} fill="none" stroke={color.line} strokeWidth={RING.width} />
      <circle
        ref={(el) => { sink.arc = el }}
        className="ofl-arc ofl-track"
        cx={RING.c} cy={RING.c} r={RING.r} fill="none" strokeWidth={RING.width} strokeLinecap="round"
        strokeDasharray={`0 ${RING_LEN}`} transform={spin}
      />
      <circle
        ref={(el) => { sink.over = el }}
        className="ofl-arc"
        cx={RING.c} cy={RING.c} r={RING.overR} fill="none" strokeWidth={RING.overWidth} strokeLinecap="round"
        strokeDasharray={`0 ${OVER_LEN}`} transform={spin}
      />
      <path ref={(el) => { sink.aheadIn = el }} className="ofl-fade" fill="none" stroke={color.system} strokeWidth={2.4} strokeDasharray="2.6 2.4" />
      <path ref={(el) => { sink.aheadOut = el }} className="ofl-fade" fill="none" stroke={color.system} strokeWidth={RING.overWidth} strokeDasharray="2.6 2.4" />
      <ForecastTick from={RING.r - 4.2} to={RING.r + 4.2} assign={(el) => { sink.tickIn = el }} />
      <ForecastTick from={RING.overR - 3} to={RING.overR + 3} assign={(el) => { sink.tickOut = el }} />
      <g className="ofl-mark">
        {'letter' in mark ? (
          <text x={RING.c} y={RING.c} textAnchor="middle" dominantBaseline="central">{mark.letter}</text>
        ) : (
          <mark.icon x={RING.c - MARK_ICON_PX / 2} y={RING.c - MARK_ICON_PX / 2} size={MARK_ICON_PX} strokeWidth={2.1} />
        )}
      </g>
    </svg>
  )
}

export interface GaugeCardProps {
  sink: GaugeSink
  mark: GaugeMark
  /** Written after the limit, for a marker that measures something other than people ("m"). */
  unit?: string
}

const GLYPH_PX = 13

/**
 * The pill, its ring and the line that ties it to its place. It is laid out in the small form; the frame loop
 * decides its form from its first values on (gaugeWrite.ts).
 */
export function GaugeCard({ sink, mark, unit }: GaugeCardProps): ReactNode {
  return (
    <div className="ofl-seat">
      <div className="ofl-gauge" data-compact="1" data-blind="0" ref={(el) => { sink.root = el }}>
        <div className="ofl-lead" ref={(el) => { sink.lead = el }} />
        <Ring sink={sink} mark={mark} />
        <div className="ofl-body">
          <div className="ofl-row">
            <span className="ofl-num" ref={(el) => { sink.num = el }} />
            <span className="ofl-cap" ref={(el) => { sink.cap = el }} />
            {unit !== undefined && <span className="ofl-unit">{unit}</span>}
          </div>
          <div className="ofl-state">
            <span className="ofl-glyphs">
              {STATE_ORDER.map((state, i) => (
                <span key={state} ref={(el) => { sink.glyphs[i] = el }} style={{ display: 'none' }}>
                  <StateGlyph kind={state} size={GLYPH_PX} />
                </span>
              ))}
              <span ref={(el) => { sink.blind = el }} style={{ display: 'none' }}>
                <StateGlyph kind="uncertain" size={GLYPH_PX} />
              </span>
            </span>
            <span className="ofl-word" ref={(el) => { sink.word = el }} />
          </div>
        </div>
      </div>
    </div>
  )
}
