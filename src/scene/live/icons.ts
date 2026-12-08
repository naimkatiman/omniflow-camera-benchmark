import type { ZoneState } from '../../sim/types'

/** The crowd states, mildest first: the order the gauges keep their state glyphs in. */
export const STATE_ORDER: ZoneState[] = ['clear', 'building', 'spilling', 'blocked']
