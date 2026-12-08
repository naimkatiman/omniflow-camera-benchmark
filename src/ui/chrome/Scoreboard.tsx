import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Dices, Footprints, Hourglass, Shirt, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { Spread } from '../../sim/types'
import { useShadowSnap, useSnap } from '../lib/hooks'
import { changePct, mmss, signed } from '../lib/format'
import { Ico } from '../widgets/glyphs'

type MetricKey = 'walkwayBlockedS' | 'avgPayWaitS' | 'avgFitWaitS'
interface MetricDef { key: MetricKey; label: string; icon: LucideIcon }

/**
 * Three headline pairs at most. All three are durations where less is better.
 * Total time over capacity is not one of them: across runs 7 and 101 to 110 it comes out level (the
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

/** The mark the 30 runs are drawn with under every bar, repeated in the key so it explains itself. */
function SpreadKey(): ReactNode {
  return (
    <svg className="of-score__key" width="22" height="12" viewBox="0 0 22 12" aria-hidden focusable={false}>
      <path d="M2 1.5v9M20 1.5v9M2 6h18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="10" cy="6" r="3" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

interface ArmBarProps { arm: 'base' | 'omni'; value: number; scale: number; spread: Spread | null; wins: boolean }

/**
 * One arm of one metric, drawn by one rule in every row. The thick bar is the run on screen and ends at the figure
 * printed beside it. The thin line under it is the other 30 runs: it spans their middle half and its dot is their
 * median. The two never share a line, so a bar cannot run past a whisker that was never its own.
 */
function ArmBar({ arm, value, scale, spread, wins }: ArmBarProps): ReactNode {
  const pct = (v: number): string => `${Math.min(100, (v / scale) * 100)}%`
  return (
    <div className={`of-score__arm of-score__arm--${arm}${wins ? ' is-win' : ''}`} aria-label={`${arm === 'base' ? 'Baseline' : 'OmniFlow'} ${mmss(value)}${wins ? ', better' : ''}`}>
      <div className="of-score__track">
        <span className="of-score__bar" style={{ width: pct(value) }} />
        {spread && (
          <span className="of-score__spread" data-tip={`30 runs: median ${mmss(spread.median)}, middle half ${mmss(spread.q1)} to ${mmss(spread.q3)}`} data-tip-pos="above">
            <span className="of-score__iqr" style={{ left: pct(spread.q1), width: `calc(${pct(spread.q3)} - ${pct(spread.q1)})` }} />
            <span className="of-score__median" style={{ left: pct(spread.median) }} />
          </span>
        )}
      </div>
      <span className="of-score__value">{mmss(value)}</span>
    </div>
  )
}

/** Compare mode: the same run with and without OmniFlow. One glance must tell which side did better. */
export function Scoreboard(): ReactNode {
  const main = useSnap()
  const shadow = useShadowSnap()
  const monteCarlo = useApp((s) => s.monteCarlo)
  const progress = useApp((s) => s.monteCarloProgress)
  const runMonteCarlo = useApp((s) => s.runMonteCarlo)
  const running = progress > 0 && !monteCarlo
  const runCount = monteCarlo?.seeds.length ?? 30

  return (
    <section className="of-score of-card of-in" data-testid="scoreboard" data-panel="scoreboard" aria-label="Baseline against OmniFlow, simulated">
      <header className="of-score__head">
        <span className="of-pill of-pill--sim" data-tip={`Both stores replay run ${main.seed}`} data-tip-pos="above">Simulated</span>
        <span className="of-score__legend of-label">
          <i className="of-score__swatch of-score__swatch--base" />Baseline
          <i className="of-score__swatch of-score__swatch--omni" />OmniFlow
        </span>
        {/* Once the other runs are in, the key says what the two marks of every row are. */}
        {monteCarlo && (
          <span className="of-score__legend of-score__marks of-label" data-tip={`Thick bar: the run on screen. Thin line: middle half of ${runCount} other runs, dot at their median`} data-tip-pos="above">
            <i className="of-score__swatch of-score__swatch--run" />This run
            <SpreadKey />{runCount} runs
          </span>
        )}
        <span className="of-label of-score__caveat">Predicted, not measured</span>
        {!monteCarlo && (
          <button
            type="button" className="of-btn of-btn--secondary of-score__run" onClick={runMonteCarlo} disabled={running}
            aria-label={`Compare across ${runCount} runs`}
          >
            {running && <span className="of-score__progress" style={{ width: `${Math.round(progress * 100)}%` }} />}
            <Ico icon={Dices} size={16} />
            <span>{running ? `${Math.round(progress * runCount)} / ${runCount}` : `${runCount} runs`}</span>
          </button>
        )}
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
      <details className="of-score__more">
        <summary className="of-score__more-summary of-label">More measures</summary>
        <table className="of-score__table">
          <caption className="of-score__table-caption of-label">
            Both arms of run {main.seed}, predicted in simulation
          </caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Baseline</th>
              <th scope="col">OmniFlow</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Time over capacity</th>
              <td>{mmss(shadow.metrics.overCapS)}</td>
              <td>{mmss(main.metrics.overCapS)}</td>
            </tr>
            <tr>
              <th scope="row">Shoppers served</th>
              <td>{shadow.metrics.served}</td>
              <td>{main.metrics.served}</td>
            </tr>
            <tr>
              <th scope="row">Staff-hours</th>
              <td>{((shadow.staff.length * shadow.timeS) / 3600).toFixed(2)}</td>
              <td>{((main.staff.length * main.timeS) / 3600).toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </section>
  )
}
