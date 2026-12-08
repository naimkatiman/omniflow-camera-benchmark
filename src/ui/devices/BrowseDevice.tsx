import type { ReactNode } from 'react'
import { ArrowRight, MoveRight, Package, Power, PowerOff } from 'lucide-react'
import { look } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { CountRing } from '../widgets/CountRing'
import { Ico } from '../widgets/glyphs'
import { DeviceShell } from './DeviceShell'

/** The customer sign in zone A as shoppers see it, and the two zones it balances. */
export function BrowseDevice(): ReactNode {
  const snap = useSnap()
  const { A, B } = snap.zones
  const sign = snap.sign
  return (
    <DeviceShell
      stage="browse" name="Sign"
      aside={(
        <span className={`of-sign__power${sign.active ? ' is-on' : ''}`} role="img" aria-label={sign.active ? 'Sign is on' : 'Sign is off'} data-tip={sign.active ? 'Sign on' : 'Sign off'} data-tip-pos="left">
          <Ico icon={sign.active ? Power : PowerOff} size={16} />
        </span>
      )}
    >
      <div className={`of-sign${sign.active ? ' is-on' : ''}`} aria-label="Customer sign: More styles. Same sale. Zone B">
        <div className="of-sign__copy">
          <span>More styles.</span>
          <span>Same sale.</span>
        </div>
        <div className="of-sign__to">
          <span className="of-sign__arrow"><Ico icon={ArrowRight} size={22} /></span>
          <span className="of-sign__zone">Zone B</span>
        </div>
      </div>
      <div className="of-browse__zones">
        <CountRing count={A.count} capacity={A.capacity} look={look(A.state, A.quality)} size={92} tag="A" />
        <div className="of-browse__flow" data-tip="Shoppers pointed to zone B so far" data-tip-pos="above">
          <span className={`of-browse__moved of-num${sign.active ? ' is-on' : ''}`}>{sign.divertedSoFar}</span>
          <Ico icon={MoveRight} size={22} />
          <span className="of-label">moved</span>
        </div>
        <CountRing count={B.count} capacity={B.capacity} look={look(B.state, B.quality)} size={92} tag="B" />
      </div>
      <div className="of-browse__stock" data-tip="Same sale stock left in zone B" data-tip-pos="above">
        <Ico icon={Package} size={16} />
        <span className="of-label">Stock</span>
        <span className="of-num">{sign.stockB}</span>
      </div>
    </DeviceShell>
  )
}
