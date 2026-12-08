import type { ReactNode } from 'react'
import { BellRing, Check, Loader, Minus, Plus, Users, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { CounterState } from '../../sim/types'
import { stateColor } from '../../theme/tokens'
import { lightState, stageLook } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { DASH, clamp } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'
import { Num } from '../widgets/Num'
import { DeviceShell } from './DeviceShell'

const COUNTER_ICON: Record<CounterState, LucideIcon> = { open: Check, opening: Loader, closed: Minus }
const COUNTER_TIP: Record<CounterState, string> = { open: 'Open', opening: 'Opening', closed: 'Closed' }
const GAUGE_SEGMENTS = 10
const THRESHOLD_MIN = 1
const THRESHOLD_MAX = 8

/** The one live parameter: people standing in the walkway before an alert is raised. */
function SpillThreshold(): ReactNode {
  const value = useApp((s) => s.spillThreshold)
  const set = useApp((s) => s.setSpillThreshold)
  return (
    <div className="of-stepper" role="group" aria-label={`Alert when ${value} people stand in the walkway`}>
      <span className="of-label of-stepper__label" data-tip="People in the walkway before an alert" data-tip-pos="above"><Ico icon={BellRing} size={16} />Alert at</span>
      <button type="button" className="of-iconbtn of-stepper__btn" aria-label="Fewer people" disabled={value <= THRESHOLD_MIN} onClick={() => set(clamp(value - 1, THRESHOLD_MIN, THRESHOLD_MAX))}>
        <Ico icon={Minus} size={16} />
      </button>
      <span className="of-num of-stepper__value" aria-live="polite">{value}</span>
      <button type="button" className="of-iconbtn of-stepper__btn" aria-label="More people" disabled={value >= THRESHOLD_MAX} onClick={() => set(clamp(value + 1, THRESHOLD_MIN, THRESHOLD_MAX))}>
        <Ico icon={Plus} size={16} />
      </button>
    </div>
  )
}

/**
 * The checkout screen: counters, the line, and the walkway. The walkway is one figure, the clear width left for
 * people passing the queue, out of its full width: 0.0 m is a blocked walkway. While it is still open a second
 * row gives the chance of the queue reaching it; once the queue stands in it that forecast has nothing left to say.
 */
export function PayDevice(): ReactNode {
  const snap = useSnap()
  const c = snap.checkout
  const w = snap.walkway
  const look = stageLook(snap, 'pay')
  const walk = lightState(w.light)
  const lit = Math.round(clamp(c.pSpill5, 0, 1) * GAUGE_SEGMENTS)
  const lanes = Math.max(c.counters.length, c.lanesNeeded)

  return (
    <DeviceShell stage="pay" name="Checkout" look={look}>
      <ol className="of-pay__counters" aria-label="Counters">
        {c.counters.map((k) => (
          <li key={k.id} className={`of-counter is-${k.state}`} aria-label={`Counter ${k.id}: ${COUNTER_TIP[k.state]}`} data-tip={COUNTER_TIP[k.state]} data-tip-pos="above">
            <span className="of-num">{k.id}</span>
            <Ico icon={COUNTER_ICON[k.state]} size={16} />
          </li>
        ))}
      </ol>
      <div className="of-stats">
        <span className="of-stat of-stat--named" data-tip="People in the queue" data-tip-pos="above">
          <span className="of-label">Queue</span>
          <span className="of-stat__row">
            <Ico icon={Users} size={18} />{look.uncertain ? <span className="of-num">{DASH}</span> : <Num className="of-num" value={c.queue} />}
          </span>
        </span>
        <span className="of-stat of-stat--named" data-tip="Lanes open, of lanes needed" data-tip-pos="above">
          <span className="of-label">Lanes</span>
          <span className="of-stat__row">
            <span className="of-pips" aria-hidden>
              {Array.from({ length: lanes }, (_, i) => (
                <i key={i} className={i < c.lanesOpen ? 'is-open' : i < c.lanesNeeded ? 'is-needed' : ''} />
              ))}
            </span>
            <span className="of-num">{c.lanesOpen}</span><span className="of-label">/ {c.lanesNeeded}</span>
          </span>
        </span>
      </div>
      <div className="of-meter" data-tip="Width left for people passing the queue" data-tip-pos="above" aria-label={`Clear walkway width ${w.clearWidthM.toFixed(1)} of ${w.fullWidthM} metres`}>
        <span className="of-label">Walkway clear</span>
        <span className="of-dim">
          <i style={{ width: `${clamp(w.clearWidthM / w.fullWidthM, 0, 1) * 100}%`, background: look.uncertain ? undefined : stateColor[walk] }} />
        </span>
        <span className="of-meter__value">
          <StateGlyph kind={look.uncertain ? 'uncertain' : walk} size={14} />
          <span className="of-num">{look.uncertain ? DASH : w.clearWidthM.toFixed(1)}</span><span className="of-label">/ {w.fullWidthM} m</span>
        </span>
      </div>
      {w.light !== 'red' && (
        <div className="of-meter of-fade" data-tip="Chance the queue reaches the walkway within 5 min, predicted" data-tip-pos="above" aria-label={`Chance of the queue reaching the walkway within 5 minutes: ${Math.round(c.pSpill5 * 100)} percent`}>
          <span className="of-label">Spill in 5 min</span>
          <span className="of-gauge" aria-hidden>
            {Array.from({ length: GAUGE_SEGMENTS }, (_, i) => <i key={i} className={i < lit && !look.uncertain ? 'is-lit' : ''} />)}
          </span>
          <span className="of-meter__value">
            <span className="of-num of-pred">{look.uncertain ? DASH : `${Math.round(c.pSpill5 * 100)}%`}</span>
          </span>
        </div>
      )}
      <SpillThreshold />
    </DeviceShell>
  )
}
