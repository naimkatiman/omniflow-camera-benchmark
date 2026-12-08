/**
 * OmniFlow world kit: the twin's own scene as one plain three.js module, for pages that are not the twin.
 * Built by `npm run build:kit` into public/shell/omniflow-world.js. The contract the pages code against is
 * cook/briefs/world-kit-contract.md.
 */
export { createWorld, webglAvailable } from './world'
export type { World, WorldCheck, WorldOptions } from './world'
export { STATES, WorldUnavailable } from './base'
export type { Pt, Rect, Vec3, WorldState } from './base'
export { PLAN_ELEVATION_DEG, tiles } from './rig'
export type { Box, CameraRig, FlyOptions, FreeView, SubjectView, ViewSpec } from './rig'
export type { CrowdOptions, FigureInstance, WorldCrowd } from './crowd'
export type { Zone, ZoneOptions } from './zones'
export type { Pin, PinOptions } from './pin'
export { paintFor, tone } from './parts'
export type { Parts, Placed } from './parts'
export type { CounterState, QueueLayout, Store } from './store'
export type { LetteringOptions } from './text'

/** The store's plan, in the model's metres: x runs west to east, z from the back wall (negative) to the shopfront. */
export {
  COUNTERS, ENTRANCE, EXIT, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M, RACKS, STORE, WALKWAY, ZONES, ZONE_ORDER,
} from '../sim/layout'
/** The interface colours: the five state colours and the neutrals, as hex strings. */
export { color, stateColor } from '../theme/tokens'
/** How many of the twin's shopper outfits there are; `variant` in a figure runs from 0 to 7. */
export { SHOPPER_OUTFITS } from '../scene/figures'

export const VERSION = '2.0.0'
