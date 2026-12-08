/**
 * Markup of the count-over-capacity gauges. Rendered once; every element that
 * changes is handed to a sink object so the frame loop can write to it
 * directly instead of going through React state.
 */
import { Hourglass, TrendingUp } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { color } from '../../theme/tokens'
import { STATE_ICON, STATE_ORDER } from './icons'

/** Ring geometry in viewBox units (the ring is 52 px in the full gauge). */
export const RING = { box: 52, c: 26, r: 17.5, width: 5, overR: 23.75, overWidth: 2.5 } as const
export const RING_LEN = 2 * Math.PI * RING.r
export const OVER_LEN = 2 * Math.PI * RING.overR

export interface GaugeSink {
  root: HTMLDivElement | null
  /** The line from the pill to the edge of the zone it describes. */
  lead: HTMLDivElement | null
  ring: SVGSVGElement | null
  track: SVGCircleElement | null
  arc: SVGCircleElement | null
  over: SVGCircleElement | null
  /** Dashed arcs from the observed value to the forecast, on the main ring and on the overflow lap. */
  aheadIn: SVGPathElement | null
  aheadOut: SVGPathElement | null
  tickIn: SVGGElement | null
  tickOut: SVGGElement | null
  icons: (SVGGElement | null)[]
  blind: SVGTextElement | null
  num: HTMLSpanElement | null
  cap: HTMLSpanElement | null
  word: HTMLSpanElement | null
  forecast: HTMLSpanElement | null
  forecastChip: HTMLSpanElement | null
  hatch: string
}

export function createSink(): GaugeSink {
  return {
    root: null, lead: null, ring: null, track: null, arc: null, over: null, aheadIn: null, aheadOut: null, tickIn: null, tickOut: null,
    icons: [], blind: null, num: null, cap: null, word: null, forecast: null, forecastChip: null, hatch: '',
  }
}

const spin = `rotate(-90 ${RING.c} ${RING.c})`
const tickStyle = { transformOrigin: `${RING.c}px ${RING.c}px`, transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms', opacity: 0 } as const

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

interface RingProps { sink: GaugeSink }

function Ring({ sink }: RingProps): ReactNode {
  const hatch = `ofl-hatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  sink.hatch = hatch
  return (
    <svg className="ofl-ring" viewBox={`0 0 ${RING.box} ${RING.box}`} aria-hidden="true" ref={(el) => { sink.ring = el }}>
      <defs>
        <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill={color.line} />
          <rect width="1.7" height="4" fill={color.uncertain} />
        </pattern>
      </defs>
      <circle ref={(el) => { sink.track = el }} cx={RING.c} cy={RING.c} r={RING.r} fill="none" stroke={color.line} strokeWidth={RING.width} />
      <circle
        ref={(el) => { sink.arc = el }}
        className="ofl-arc"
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
      <g className="ofl-icons">
        {STATE_ORDER.map((state, i) => {
          const Icon = STATE_ICON[state]
          return (
            <g key={state} ref={(el) => { sink.icons[i] = el }} className="ofl-fade" style={{ opacity: 0 }}>
              <Icon x={RING.c - 8} y={RING.c - 8} size={16} strokeWidth={2.4} />
            </g>
          )
        })}
        <text
          ref={(el) => { sink.blind = el }}
          className="ofl-fade"
          x={RING.c} y={RING.c + 6} textAnchor="middle" fontSize={17} fontWeight={700} fill={color.uncertain} style={{ opacity: 0 }}
        >
          ?
        </text>
      </g>
    </svg>
  )
}

export interface GaugeCardProps { sink: GaugeSink; compact: boolean }

interface ShellProps extends GaugeCardProps { shown: boolean; children: ReactNode }

/** The pill, its ring and the line that ties it to its zone. */
function Shell({ sink, compact, shown, children }: ShellProps): ReactNode {
  return (
    <div className="ofl-seat">
      <div className="ofl-gauge" data-compact={compact ? '1' : '0'} data-blind="0" data-show={shown ? '1' : '0'} ref={(el) => { sink.root = el }}>
        <div className="ofl-lead" ref={(el) => { sink.lead = el }} />
        <Ring sink={sink} />
        <div className="ofl-body">{children}</div>
      </div>
    </div>
  )
}

/** Zone gauge: ring, count over capacity, state word. */
export function ZoneCard({ sink, compact }: GaugeCardProps): ReactNode {
  return (
    <Shell sink={sink} compact={compact} shown>
      <div className="ofl-row">
        <span className="ofl-num" ref={(el) => { sink.num = el }} />
        <span className="ofl-cap" ref={(el) => { sink.cap = el }} />
      </div>
      <div className="ofl-word">
        <span ref={(el) => { sink.word = el }} />
      </div>
    </Shell>
  )
}

/** Fitting gauge: the ring fills as rooms fill, the number is the people waiting for one. */
export function FittingCard({ sink, compact }: GaugeCardProps): ReactNode {
  return (
    <Shell sink={sink} compact={compact} shown>
      <div className="ofl-row ofl-pair">
        <Hourglass size={compact ? 12 : 17} strokeWidth={2.1} />
        <span className="ofl-num" ref={(el) => { sink.num = el }} />
      </div>
      <div className="ofl-word">
        <span ref={(el) => { sink.word = el }} />
      </div>
    </Shell>
  )
}

/** Store gauge at the entrance: people inside over capacity, with the 5 minute forecast as a dashed chip. */
export function StoreCard({ sink, compact }: GaugeCardProps): ReactNode {
  return (
    <Shell sink={sink} compact={compact} shown={false}>
      <div className="ofl-row">
        <span className="ofl-num" ref={(el) => { sink.num = el }} />
        <span className="ofl-cap" ref={(el) => { sink.cap = el }} />
      </div>
      <div className="ofl-word">
        <span ref={(el) => { sink.word = el }} />
        <span className="ofl-forecast" ref={(el) => { sink.forecastChip = el }}>
          <TrendingUp size={12} strokeWidth={2.4} />
          <span ref={(el) => { sink.forecast = el }} />
          <i>5 min</i>
        </span>
      </div>
    </Shell>
  )
}
