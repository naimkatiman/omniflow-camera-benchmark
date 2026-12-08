import type { ReactNode } from 'react'
import { useApp } from '../../state/store'
import { BrowseDevice } from './BrowseDevice'
import { EnterDevice } from './EnterDevice'
import { FitDevice } from './FitDevice'
import { PayDevice } from './PayDevice'
import { StaffPhone } from './StaffPhone'

/** The device card for the selected stage. Keyed by stage so each one eases in as its own object. */
export function StageDevice(): ReactNode {
  const stage = useApp((s) => s.stage)
  switch (stage) {
    case 'enter': return <EnterDevice key="enter" />
    case 'browse': return <BrowseDevice key="browse" />
    case 'fit': return <FitDevice key="fit" />
    case 'pay': return <PayDevice key="pay" />
    case 'staff': return <StaffPhone key="staff" />
    default: return null
  }
}
