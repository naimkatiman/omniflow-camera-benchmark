import type { ReactNode } from 'react'
import { Dices, Footprints, Hourglass, Shirt, type LucideIcon } from 'lucide-react'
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
  // The sign is the direction: no arrow beside it saying the same thing twice.
  const text = pct === null || pct === 0 ? `${less ? '−' : '+'}${mmss(Math.abs(omni - base))}` : `${signed(pct)}%`
  return (
    <span className={`of-score__change is-${verdict}`}>
      <span className="of-num">{text}</span>
    </span>
  )
}

/** The mark the 30 runs are drawn with on every bar, repeated in the key so it explains itself. */
function SpreadKey(): ReactNode {
  return (
    <svg className="of-score__key" width="22" height="12" viewBox="0 0 22 12" aria-hidden focusable={false}>
      <path d="M2 2v8M20 2v8M2 6h18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M10 0.5v11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

interface ArmBarProps { arm: 'base' | 'omni'; value: number; scale: number; spread: Spread | null; wins: boolean }

/**
 * One arm of one metric, drawn by one rule in every row: one bar on one line. The bar is the run on screen and ends
 * at the figure printed on the same line. The other 30 runs are the bar's own error mark, in ink over it: a line
 * across their middle half with a tick at their median. So there is one length to read per arm, and the mark on it
 * says how far that length moves from run to run.
 */
function ArmBar({ arm, value, scale, spread, wins }: ArmBarProps): ReactNode {
  const pct = (v: number): string => `${Math.min(100, (v / scale) * 100)}%`
  return (
    <div className={`of-score__arm of-score__arm--${arm}${wins ? ' is-win' : ''}`} aria-label={`${arm === 'base' ? 'Without OmniFlow' : 'OmniFlow'} ${mmss(value)}${wins ? ', better' : ''}`}>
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

/**
 * The names of the two stores, over the model: the baseline on the left, OmniFlow on the right, each behind the
 * colour its bars have below. Interface labels in the interface's own type; the camera keeps both stores clear of them.
 */
export function ArmNames(): ReactNode {
  return (
    <div className="of-arms">
      <span className="of-arms__name of-card of-in" data-panel="arm"><i className="of-score__swatch of-score__swatch--base" />Without OmniFlow</span>
      <span className="of-arms__name of-card of-in" data-panel="arm"><i className="of-score__swatch of-score__swatch--omni" />OmniFlow</span>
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
    <section className="of-score of-card of-in" data-testid="scoreboard" data-panel="scoreboard" aria-label="Without OmniFlow against OmniFlow, simulated">
      <header className="of-score__head">
        <span className="of-pill of-pill--sim" data-tip={`Both stores replay run ${main.seed}`} data-tip-pos="above">Simulated</span>
        <span className="of-score__legend of-label">
          <i className="of-score__swatch of-score__swatch--base" />Without
          <i className="of-score__swatch of-score__swatch--omni" />OmniFlow
        </span>
        {/* Once the other runs are in, the key says what the two marks of every row are. */}
        {monteCarlo && (
          <span className="of-score__legend of-score__marks of-label" data-tip={`Bar: the run on screen. Line over it: middle half of ${runCount} other runs, tick at their median`} data-tip-pos="above">
            <i className="of-score__swatch of-score__swatch--run" />This run
            <SpreadKey />{runCount} runs
          </span>
        )}
        {/* What the figures are: this one run, counted up to the clock. The dashboard's headline is the median of 30 full
            runs, so a figure here mid-run is not that one. Each measure has its own scale: bars compare within it. */}
        <span className="of-label of-score__caveat" data-tip="The figures count this one run up to the clock. Each measure is drawn on its own scale: compare the two bars of a measure, not bars of different measures" data-tip-pos="above">{main.timeS < main.durationS ? 'This run, so far' : 'This run, complete'}</span>
        <span className="of-label">Predicted, not measured</span>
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
              <th scope="col">Without</th>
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
