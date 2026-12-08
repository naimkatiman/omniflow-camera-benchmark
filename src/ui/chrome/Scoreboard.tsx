import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Check, Dices, Footprints, Hourglass, Shirt, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { Spread } from '../../sim/types'
import { useShadowSnap, useSnap } from '../lib/hooks'
import { changePct, mmss, signed } from '../lib/format'
import { Ico } from '../widgets/glyphs'

type MetricKey = 'walkwayBlockedS' | 'avgPayWaitS' | 'avgFitWaitS'
interface MetricDef { key: MetricKey; label: string; icon: LucideIcon }

/**
 * Three headline pairs at most. All three are durations where less is better.
 * Total time over capacity is not one of them: across seeds 7 and 101 to 110 it comes out level (the
 * serpentine holds the checkout line inside zone D instead of the walkway), so it is no headline.
 */
const METRICS: readonly MetricDef[] = [
  { key: 'walkwayBlockedS', label: 'Walkway blocked', icon: Footprints },
  { key: 'avgPayWaitS', label: 'Checkout wait', icon: Hourglass },
  { key: 'avgFitWaitS', label: 'Fitting wait', icon: Shirt },
]

/** How the OmniFlow arm did against the baseline. Whole seconds: a difference the readout cannot show is no difference. */
type Verdict = 'equal' | 'better' | 'worse'

function verdictOf(base: number, omni: number): Verdict {
  const b = Math.round(base)
  const o = Math.round(omni)
  return b === o ? 'equal' : o < b ? 'better' : 'worse'
}

interface ChangeProps { base: number; omni: number; verdict: Verdict }

/**
 * The hero of each metric. Equal arms get an equals sign, never "0%": early in a run, or when nothing was
 * dispatched, the two stores really are the same and a percentage would read as a result. Where a percentage
 * means nothing (the baseline is zero, or the change rounds to nought) the difference is given in time.
 */
function Change({ base, omni, verdict }: ChangeProps): ReactNode {
  if (verdict === 'equal') {
    return (
      <span className="of-score__change is-equal" role="img" aria-label="No difference" data-tip="Both runs are level" data-tip-pos="above-end">
        {/* The character, not an icon: two drawn bars read as a drag handle. */}
        <span className="of-num">=</span>
      </span>
    )
  }
  const pct = changePct(base, omni)
  const less = verdict === 'better'
  const text = pct === null || pct === 0 ? `${less ? '−' : '+'}${mmss(Math.abs(omni - base))}` : `${signed(pct)}%`
  return (
    <span className={`of-score__change is-${verdict}`}>
      <Ico icon={less ? ArrowDown : ArrowUp} size={20} />
      <span className="of-num">{text}</span>
    </span>
  )
}

interface ArmBarProps { arm: 'base' | 'omni'; value: number; scale: number; spread: Spread | null; wins: boolean }

/** One arm of one metric: the single run on screen as a bar, and under it the 30-seed quartiles with a median tick. */
function ArmBar({ arm, value, scale, spread, wins }: ArmBarProps): ReactNode {
  const pct = (v: number): string => `${Math.min(100, (v / scale) * 100)}%`
  return (
    <div className={`of-score__arm of-score__arm--${arm}${wins ? ' is-win' : ''}`}>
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
      <span className="of-score__win" aria-label={wins ? 'Better' : undefined}>{wins && <Ico icon={Check} size={12} />}</span>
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
        <span className="of-pill of-pill--sim" data-tip={`Both stores replay seed ${main.seed}`} data-tip-pos="above">Simulated</span>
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
          const verdict = verdictOf(base, omni)
          return (
            <div key={m.key} className={`of-score__metric is-${verdict}`}>
              <div className="of-score__title">
                <span className="of-label"><Ico icon={m.icon} size={14} />{m.label}</span>
                <Change base={base} omni={omni} verdict={verdict} />
              </div>
              <ArmBar arm="base" value={base} scale={scale} spread={monteCarlo?.baseline[m.key] ?? null} wins={verdict === 'worse'} />
              <ArmBar arm="omni" value={omni} scale={scale} spread={monteCarlo?.omniflow[m.key] ?? null} wins={verdict === 'better'} />
            </div>
          )
        })}
      </div>
    </section>
  )
}
