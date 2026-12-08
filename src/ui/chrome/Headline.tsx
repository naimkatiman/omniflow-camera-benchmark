import type { ReactNode } from 'react'
import { Footprints, Hourglass, ShoppingBag, type LucideIcon } from 'lucide-react'
import { useSnap } from '../lib/hooks'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'
import { Num } from '../widgets/Num'

interface Cell { key: string; icon: LucideIcon; label: string; tip: string; value: number; format?: (v: number) => string }

/** The unit of the two durations, printed once under both. */
const DURATION_UNIT = 'min:sec'

function HeadlineCell({ cell }: { cell: Cell }): ReactNode {
  return (
    <div className="of-headline__cell" data-tip={cell.tip} data-tip-pos="above">
      <span className="of-label of-headline__label"><Ico icon={cell.icon} size={14} />{cell.label}</span>
      <Num className="of-num of-headline__num" value={cell.value} format={cell.format} />
    </div>
  )
}

/**
 * Bottom right: three numbers at most, each named with its place so "blocked" here cannot be read as a zone's state.
 * The two durations stand over one rule that carries their unit; the third is a count of people. They are totals of
 * this run, counted from what the link delivers: while the link is lost they are the last ones known, greyed and
 * stamped as such.
 */
export function Headline(): ReactNode {
  const snap = useSnap()
  const m = snap.metrics
  const lastKnown = snap.link.down || snap.store.quality === 'lost'
  const durations: Cell[] = [
    { key: 'blocked', icon: Footprints, label: 'Walkway blocked', tip: `Walkway blocked so far in this run, ${DURATION_UNIT}`, value: m.walkwayBlockedS, format: mmss },
    { key: 'wait', icon: Hourglass, label: 'Checkout wait', tip: `Average checkout wait in this run, ${DURATION_UNIT}`, value: m.avgPayWaitS, format: mmss },
  ]
  const served: Cell = { key: 'served', icon: ShoppingBag, label: 'Served', tip: 'Shoppers served so far in this run', value: m.served }
  return (
    <section className={`of-headline of-card of-in${lastKnown ? ' is-stale' : ''}`} data-panel="headline" aria-label={`Headline numbers, simulated${lastKnown ? ', last known' : ''}`}>
      {lastKnown && <span className="of-pill of-pill--uncertain of-headline__stamp">Last known</span>}
      <div className="of-headline__cells">
        <div className="of-headline__timed">
          {durations.map((c) => <HeadlineCell key={c.key} cell={c} />)}
          <span className="of-headline__unit" aria-hidden>{DURATION_UNIT}</span>
        </div>
        <HeadlineCell cell={served} />
      </div>
    </section>
  )
}
