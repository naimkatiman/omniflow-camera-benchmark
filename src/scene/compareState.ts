/**
 * Where the two store models are right now. Written once per frame by the
 * scene root, read by the light rig (to fit the shadow map) and the plinth
 * plates. Kept outside React so the glide never re-renders anything.
 */
export const compareState = {
  /** 0 single store, 1 both stores side by side. */
  t: 0,
  mainX: 0,
  baselineX: 0,
  baselineMounted: false,
}
