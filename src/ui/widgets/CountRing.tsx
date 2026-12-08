import type { ReactNode } from 'react'
import { color } from '../../theme/tokens'
import { useTicked } from '../lib/hooks'
import { DASH, clamp } from '../lib/format'
import type { Look } from '../lib/derive'

interface CountRingProps {
  count: number
  capacity: number
  look: Look
  size: number
  /** Predicted count; drawn as one system-blue tick across the ring where the arc is predicted to end. */
  forecast?: number
  /** Letter or word under the capacity, for example the zone id. */
  tag?: string
}

/**
 * The count over capacity signature: a large count, a small capacity, and a
 * ring that fills in the state colour. Past capacity the ring is full and a
 * second, thinner lap shows by how much.
 */
export function CountRing({ count, capacity, look, size, forecast, tag }: CountRingProps): ReactNode {
  const shown = Math.round(useTicked(count))
  const stroke = Math.max(5, Math.round(size * 0.085))
  const lap = Math.max(2.5, stroke * 0.42)
  const r = size / 2 - lap - 3 - stroke / 2
  const c = 2 * Math.PI * r
  const rOver = r + stroke / 2 + 2 + lap / 2
  const cOver = 2 * Math.PI * rOver
  const fill = clamp(count / capacity, 0, 1)
  const over = clamp((count - capacity) / capacity, 0, 1)
  const numeral = Math.round(size * (shown > 99 ? 0.27 : 0.32))

  return (
    <div className="of-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden focusable={false}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`} fill="none">
          <circle cx={size / 2} cy={size / 2} r={r} stroke={look.uncertain ? 'url(#of-hatch)' : color.line} strokeWidth={stroke} />
          {!look.uncertain && (
            <circle
              className="of-ring__arc" cx={size / 2} cy={size / 2} r={r} stroke={look.color} strokeWidth={stroke}
              strokeLinecap="round" strokeDasharray={`${c * fill} ${c}`}
            />
          )}
          {!look.uncertain && over > 0 && (
            <circle
              className="of-ring__arc" cx={size / 2} cy={size / 2} r={rOver} stroke={look.color} strokeWidth={lap}
              strokeLinecap="round" strokeDasharray={`${cOver * over} ${cOver}`}
            />
          )}
        </g>
        {!look.uncertain && forecast !== undefined && <ForecastTick size={size} r={r} at={clamp(forecast / capacity, 0, 1)} reach={stroke / 2 + 3} />}
      </svg>
      <div className="of-ring__text">
        <span className="of-num" style={{ fontSize: numeral }}>{look.uncertain ? DASH : shown}</span>
        <span className="of-ring__cap">/ {capacity}</span>
        {tag && <span className="of-ring__tag">{tag}</span>}
      </div>
    </div>
  )
}

interface ForecastTickProps { size: number; r: number; /** Fraction of the ring, clockwise from the top. */ at: number; /** How far the tick reaches either side of the ring's centre line. */ reach: number }

/** Where the count is predicted to be: a tick across the ring, edged in the card colour so it reads over the arc. */
function ForecastTick({ size, r, at, reach }: ForecastTickProps): ReactNode {
  const a = at * 2 * Math.PI - Math.PI / 2
  const point = (radius: number): string => `${(size / 2 + radius * Math.cos(a)).toFixed(2)} ${(size / 2 + radius * Math.sin(a)).toFixed(2)}`
  const d = `M${point(r - reach)}L${point(r + reach)}`
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={color.card} strokeWidth="6" />
      <path d={d} stroke={color.system} strokeWidth="3" />
    </g>
  )
}
