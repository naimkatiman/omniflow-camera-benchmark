import type { ReactNode } from 'react'
import { Footprints, Hourglass, ShoppingBag, type LucideIcon } from 'lucide-react'
import { useSnap } from '../lib/hooks'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'
import { Num } from '../widgets/Num'

interface Cell { key: string; icon: LucideIcon; label: string; tip: string; value: number; format?: (v: number) => string }

/**
 * Bottom right: three numbers at most, each named with its place so "blocked" here cannot be read as a zone's state.
 * They are totals of this run, counted from what the link delivers: while the link is lost they are the last ones
 * known, greyed and stamped as such.
 */
export function Headline(): ReactNode {
  const snap = useSnap()
  const m = snap.metrics
  const lastKnown = snap.link.down || snap.store.quality === 'lost'
  const cells: Cell[] = [
    { key: 'blocked', icon: Footprints, label: 'Walkway blocked', tip: 'Walkway blocked so far in this run, min:sec', value: m.walkwayBlockedS, format: mmss },
    { key: 'wait', icon: Hourglass, label: 'Checkout wait', tip: 'Average checkout wait in this run, min:sec', value: m.avgPayWaitS, format: mmss },
    { key: 'served', icon: ShoppingBag, label: 'Served', tip: 'Shoppers served so far in this run', value: m.served },
  ]
  return (
    <section className={`of-headline of-card of-in${lastKnown ? ' is-stale' : ''}`} data-panel="headline" aria-label={`Headline numbers, simulated${lastKnown ? ', last known' : ''}`}>
      {lastKnown && <span className="of-pill of-pill--uncertain of-headline__stamp">Last known</span>}
      <div className="of-headline__cells">
        {cells.map((c) => (
          <div key={c.key} className="of-headline__cell" data-tip={c.tip} data-tip-pos="above">
            <span className="of-label of-headline__label"><Ico icon={c.icon} size={14} />{c.label}</span>
            <Num className="of-num of-headline__num" value={c.value} format={c.format} />
          </div>
        ))}
      </div>
    </section>
  )
}
