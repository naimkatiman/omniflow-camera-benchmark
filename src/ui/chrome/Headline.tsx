import type { ReactNode } from 'react'
import { Footprints, Hourglass, ShoppingBag, type LucideIcon } from 'lucide-react'
import { useSnap } from '../lib/hooks'
import { mmss } from '../lib/format'
import { Ico, SimMark } from '../widgets/glyphs'
import { Num } from '../widgets/Num'

interface Cell { key: string; icon: LucideIcon; label: string; tip: string; value: number; format?: (v: number) => string }

/** Bottom right: three numbers at most, each tagged as simulated. */
export function Headline(): ReactNode {
  const m = useSnap().metrics
  const cells: Cell[] = [
    { key: 'blocked', icon: Footprints, label: 'Blocked', tip: 'Walkway blocked so far, min:sec', value: m.walkwayBlockedS, format: mmss },
    { key: 'wait', icon: Hourglass, label: 'Wait', tip: 'Average checkout wait, min:sec', value: m.avgPayWaitS, format: mmss },
    { key: 'served', icon: ShoppingBag, label: 'Served', tip: 'Shoppers served so far', value: m.served },
  ]
  return (
    <section className="of-headline of-card of-in" data-panel="headline" aria-label="Headline numbers, simulated">
      <div className="of-headline__cells">
        {cells.map((c) => (
          <div key={c.key} className="of-headline__cell" data-tip={c.tip} data-tip-pos="above">
            <span className="of-label of-headline__label"><Ico icon={c.icon} size={14} />{c.label}<SimMark /></span>
            <Num className="of-num of-headline__num" value={c.value} format={c.format} />
          </div>
        ))}
      </div>
      <span className="of-headline__legend"><SimMark />simulated</span>
    </section>
  )
}
