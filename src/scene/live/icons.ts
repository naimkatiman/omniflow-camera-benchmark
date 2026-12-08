/** One icon per idea, so a shape always means the same thing on every gauge. */
import { ArrowRightFromLine, Check, ChevronsUp, OctagonX, type LucideIcon } from 'lucide-react'
import type { ZoneState } from '../../sim/types'

/** State is never colour alone: each crowd state has its own shape. */
export const STATE_ICON: Record<ZoneState, LucideIcon> = {
  clear: Check,
  building: ChevronsUp,
  spilling: ArrowRightFromLine,
  blocked: OctagonX,
}

export const STATE_ORDER: ZoneState[] = ['clear', 'building', 'spilling', 'blocked']
