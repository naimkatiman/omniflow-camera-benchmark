# Interface and composition builder progress (wave 2)

Brief: cook/briefs/wave2-ui.md. Owns src/ui/**, src/scene/camera.ts, src/scene/CameraRig.tsx. Keep this file current, not a log.

## Cameras
- NOT FINAL yet (started 14:25). Blender targets must wait for the "final at HH:MM" line here.

## Finished and verified
- nothing yet (read all of src/ui, both camera files, the critics and the r01 stills; baseline `npx tsc --noEmit` is clean)

## In progress
- src/ui/lib/layout.ts: measured panel rectangles and the free rectangle (for the camera and for the zone pills)
- camera.ts and CameraRig.tsx: every preset is a subject box plus a viewing direction; distance and offset are solved from the free rectangle

## Next
1. Bottom row on one grid (timeline from the left margin to the right column, headline in the column)
2. Staff phone (task, eligibility, accept, ready, idle state), comparison card (winner at a glance, no fake 0%), link panel (delay bars, units)
3. Labels on unlabelled numbers (checkout card, incident card, sign card, fitting key)
4. Live engine check of every interaction, word counts, type check, slop gate

## Commands
- Type check: `cd E:/Ai/ainxt-research/omniflow && npx tsc --noEmit`
- Stills: `node scripts/capture-stills.mjs --round dev-ui --fixture`
