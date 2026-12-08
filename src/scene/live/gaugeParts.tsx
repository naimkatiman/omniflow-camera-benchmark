/**
 * Markup of the count-over-capacity gauges. Rendered once; every element that
 * changes is handed to a sink object so the frame loop can write to it
 * directly instead of going through React state.
 */
import { DoorOpen, Hourglass, TrendingUp } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { color } from '../../theme/tokens'
import { STATE_ICON, STATE_ORDER } from './icons'

/** Ring geometry in viewBox units (the ring is 52 px in the full gauge). */
export const RING = { box: 52, c: 26, r: 17.5, width: 5, overR: 23.75, overWidth: 2.5 } as const
export const RING_LEN = 2 * Math.PI * RING.r
export const OVER_LEN = 2 * Math.PI * RING.overR
export const ROOM_SEGMENTS = 8
const SEGMENT_GAP = 2.4

export interface GaugeSink {
  root: HTMLDivElement | null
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
  segs: (SVGCircleElement | null)[]
  num: HTMLSpanElement | null
  cap: HTMLSpanElement | null
  sub: HTMLSpanElement | null
  word: HTMLSpanElement | null
  age: HTMLSpanElement | null
  forecast: HTMLSpanElement | null
  forecastChip: HTMLSpanElement | null
  hatch: string
}

export function createSink(): GaugeSink {
  return {
    root: null, track: null, arc: null, over: null, aheadIn: null, aheadOut: null, tickIn: null, tickOut: null, icons: [], blind: null, segs: [],
    num: null, cap: null, sub: null, word: null, age: null, forecast: null, forecastChip: null, hatch: '',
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

interface RingProps { sink: GaugeSink; segments?: boolean }

function Ring({ sink, segments = false }: RingProps): ReactNode {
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
      <circle ref={(el) => { sink.track = el }} cx={RING.c} cy={RING.c} r={RING.r} fill="none" stroke={color.line} strokeWidth={RING.width} />
      {segments ? (
        Array.from({ length: ROOM_SEGMENTS }, (_, i) => (
          <circle
            key={i}
            ref={(el) => { sink.segs[i] = el }}
            className="ofl-arc"
            cx={RING.c} cy={RING.c} r={RING.r} fill="none" strokeWidth={RING.width} stroke={color.line}
            strokeDasharray={`${RING_LEN / ROOM_SEGMENTS - SEGMENT_GAP} ${RING_LEN}`}
            strokeDashoffset={-(i * (RING_LEN / ROOM_SEGMENTS) + SEGMENT_GAP / 2)}
            transform={spin}
          />
        ))
      ) : (
        <>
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
        </>
      )}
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

/** Zone gauge: ring, count over capacity, state word. */
export function ZoneCard({ sink, compact }: GaugeCardProps): ReactNode {
  return (
    <div className="ofl-anchor">
      <div className="ofl-gauge" data-compact={compact ? '1' : '0'} data-blind="0" data-show="1" ref={(el) => { sink.root = el }}>
        <Ring sink={sink} />
        <div className="ofl-body">
          <div className="ofl-row">
            <span className="ofl-num" ref={(el) => { sink.num = el }} />
            <span className="ofl-cap" ref={(el) => { sink.cap = el }} />
          </div>
          <div className="ofl-word">
            <span ref={(el) => { sink.word = el }} />
            <span className="ofl-age" ref={(el) => { sink.age = el }} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Fitting gauge: one ring segment per room, free rooms and people waiting as icon plus number. */
export function FittingCard({ sink, compact }: GaugeCardProps): ReactNode {
  return (
    <div className="ofl-anchor">
      <div className="ofl-gauge" data-compact={compact ? '1' : '0'} data-blind="0" data-show="1" ref={(el) => { sink.root = el }}>
        <Ring sink={sink} segments />
        <div className="ofl-body">
          <div className="ofl-row" style={{ alignItems: 'center' }}>
            <span className="ofl-pair">
              <DoorOpen size={compact ? 13 : 17} strokeWidth={2} />
              <span className="ofl-num" ref={(el) => { sink.num = el }} />
            </span>
            <span className="ofl-pair">
              <Hourglass size={compact ? 11 : 14} strokeWidth={2.1} />
              <span className="ofl-sub" ref={(el) => { sink.sub = el }} />
            </span>
          </div>
          <div className="ofl-word">
            <span ref={(el) => { sink.word = el }} />
            <span className="ofl-age" ref={(el) => { sink.age = el }} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Store gauge at the entrance: people inside over capacity, with the 5 minute forecast as a dashed chip. */
export function StoreCard({ sink, compact }: GaugeCardProps): ReactNode {
  return (
    <div className="ofl-anchor">
      <div className="ofl-gauge" data-compact={compact ? '1' : '0'} data-blind="0" data-show="0" ref={(el) => { sink.root = el }}>
        <Ring sink={sink} />
        <div className="ofl-body">
          <div className="ofl-row">
            <span className="ofl-num" ref={(el) => { sink.num = el }} />
            <span className="ofl-cap" ref={(el) => { sink.cap = el }} />
          </div>
          <div className="ofl-word">
            <span ref={(el) => { sink.word = el }} />
            <span className="ofl-age" ref={(el) => { sink.age = el }} />
            <span className="ofl-forecast" ref={(el) => { sink.forecastChip = el }}>
              <TrendingUp size={12} strokeWidth={2.4} />
              <span ref={(el) => { sink.forecast = el }} />
              <i>5 min</i>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
