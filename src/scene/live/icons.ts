/** One icon per idea, shared by the gauges and the incident pins so a shape always means the same thing. */
import {
  ArrowRightFromLine, Check, ChevronsUp, CreditCard, DoorOpen, OctagonX, Shirt, Store, Users, type LucideIcon,
} from 'lucide-react'
import type { StageId, ZoneState } from '../../sim/types'

/** State is never colour alone: each crowd state has its own shape. */
export const STATE_ICON: Record<ZoneState, LucideIcon> = {
  clear: Check,
  building: ChevronsUp,
  spilling: ArrowRightFromLine,
  blocked: OctagonX,
}

export const STATE_ORDER: ZoneState[] = ['clear', 'building', 'spilling', 'blocked']

export const STAGE_ICON: Record<StageId, LucideIcon> = {
  enter: Store,
  browse: Shirt,
  fit: DoorOpen,
  pay: CreditCard,
  staff: Users,
}

export const STAGE_ORDER: StageId[] = ['enter', 'browse', 'fit', 'pay', 'staff']
