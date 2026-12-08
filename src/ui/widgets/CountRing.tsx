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
  /** Predicted count; drawn as a dashed system-blue arc running on from the observed one. */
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
  const ahead = forecast === undefined ? 0 : clamp(forecast / capacity, 0, 1)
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
        {!look.uncertain && ahead > fill && <ForecastArc size={size} r={r} from={fill} to={ahead} width={Math.max(2, stroke * 0.4)} />}
      </svg>
      <div className="of-ring__text">
        <span className="of-num" style={{ fontSize: numeral }}>{look.uncertain ? DASH : shown}</span>
        <span className="of-ring__cap">/ {capacity}</span>
        {tag && <span className="of-ring__tag">{tag}</span>}
      </div>
    </div>
  )
}

interface ForecastArcProps { size: number; r: number; from: number; to: number; width: number }

/** Dashed arc from the observed fraction to the predicted one. An explicit path, so the dashes do not shift as the count moves. */
function ForecastArc({ size, r, from, to, width }: ForecastArcProps): ReactNode {
  const point = (k: number): [number, number] => {
    const a = k * 2 * Math.PI - Math.PI / 2
    return [size / 2 + r * Math.cos(a), size / 2 + r * Math.sin(a)]
  }
  // A full circle cannot be drawn as one arc; stop a hair short.
  const end = Math.min(to, from + 0.999)
  const [x0, y0] = point(from)
  const [x1, y1] = point(end)
  const large = end - from > 0.5 ? 1 : 0
  return (
    <path
      d={`M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`}
      fill="none" stroke={color.system} strokeWidth={width} strokeDasharray="2.5 3.5" strokeLinecap="round"
    />
  )
}
