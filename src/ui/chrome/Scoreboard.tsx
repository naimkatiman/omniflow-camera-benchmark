import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Check, Dices, Footprints, Hourglass, Users, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { Spread } from '../../sim/types'
import { useShadowSnap, useSnap } from '../lib/hooks'
import { DASH, changePct, mmss, signed } from '../lib/format'
import { Ico } from '../widgets/glyphs'

type MetricKey = 'walkwayBlockedS' | 'avgPayWaitS' | 'overCapS'
interface MetricDef { key: MetricKey; label: string; icon: LucideIcon }

/** Three headline pairs at most. All three are durations where less is better. */
const METRICS: readonly MetricDef[] = [
  { key: 'walkwayBlockedS', label: 'Walkway blocked', icon: Footprints },
  { key: 'avgPayWaitS', label: 'Checkout wait', icon: Hourglass },
  { key: 'overCapS', label: 'Over capacity', icon: Users },
]

interface ArmBarProps { arm: 'base' | 'omni'; value: number; scale: number; spread: Spread | null }

/** One arm of one metric: the single run on screen as a bar, and under it the 30-seed quartiles with a median tick. */
function ArmBar({ arm, value, scale, spread }: ArmBarProps): ReactNode {
  const pct = (v: number): string => `${Math.min(100, (v / scale) * 100)}%`
  return (
    <div className={`of-score__arm of-score__arm--${arm}`}>
      <div className="of-score__track">
        <span className="of-score__bar" style={{ width: pct(value) }} />
        {spread && (
          <span className="of-score__spread" data-tip={`30 seeds: median ${mmss(spread.median)}, quartiles ${mmss(spread.q1)} to ${mmss(spread.q3)}`} data-tip-pos="above">
            <span className="of-score__iqr" style={{ left: pct(spread.q1), width: `calc(${pct(spread.q3)} - ${pct(spread.q1)})` }} />
            <span className="of-score__median" style={{ left: pct(spread.median) }} />
          </span>
        )}
      </div>
      <span className="of-score__value">{mmss(value)}</span>
    </div>
  )
}

/** Compare mode: the same seed with and without OmniFlow. One glance must tell which side did better. */
export function Scoreboard(): ReactNode {
  const main = useSnap()
  const shadow = useShadowSnap()
  const monteCarlo = useApp((s) => s.monteCarlo)
  const progress = useApp((s) => s.monteCarloProgress)
  const runMonteCarlo = useApp((s) => s.runMonteCarlo)
  const running = progress > 0 && !monteCarlo
  const seedCount = monteCarlo?.seeds.length ?? 30

  return (
    <section className="of-score of-card of-in" data-testid="scoreboard" data-panel="scoreboard" aria-label="Baseline against OmniFlow, simulated">
      <header className="of-score__head">
        <span className="of-pill of-pill--sim">Simulated</span>
        <span className="of-label">Same seed <span className="of-score__seed">{main.seed}</span></span>
        <span className="of-score__legend of-label">
          <i className="of-score__swatch of-score__swatch--base" />Baseline
          <i className="of-score__swatch of-score__swatch--omni" />OmniFlow
        </span>
        <span className="of-label of-score__caveat">Predicted, not measured</span>
        <button
          type="button" className={`of-btn of-btn--secondary of-score__run${monteCarlo ? ' is-done' : ''}`}
          onClick={runMonteCarlo} disabled={running || monteCarlo !== null}
          aria-label={monteCarlo ? `${seedCount} seeds compared` : `Compare across ${seedCount} seeds`}
        >
          {running && <span className="of-score__progress" style={{ width: `${Math.round(progress * 100)}%` }} />}
          <Ico icon={monteCarlo ? Check : Dices} size={16} />
          <span>{running ? `${Math.round(progress * seedCount)} / ${seedCount}` : `${seedCount} seeds`}</span>
        </button>
      </header>
      <div className="of-score__grid">
        {METRICS.map((m) => {
          const base = shadow.metrics[m.key]
          const omni = main.metrics[m.key]
          const scale = Math.max(1, base, omni, monteCarlo?.baseline[m.key].q3 ?? 0, monteCarlo?.omniflow[m.key].q3 ?? 0)
          const change = changePct(base, omni)
          const better = change !== null && change < 0
          return (
            <div key={m.key} className="of-score__metric">
              <div className="of-score__title">
                <span className="of-label"><Ico icon={m.icon} size={14} />{m.label}</span>
                <span className={`of-score__change${better ? ' is-better' : ''}`}>
                  {change !== null && change !== 0 && <Ico icon={change < 0 ? ArrowDown : ArrowUp} size={18} />}
                  <span className="of-num">{change === null ? DASH : `${signed(change)}%`}</span>
                </span>
              </div>
              <ArmBar arm="base" value={base} scale={scale} spread={monteCarlo?.baseline[m.key] ?? null} />
              <ArmBar arm="omni" value={omni} scale={scale} spread={monteCarlo?.omniflow[m.key] ?? null} />
            </div>
          )
        })}
      </div>
    </section>
  )
}
