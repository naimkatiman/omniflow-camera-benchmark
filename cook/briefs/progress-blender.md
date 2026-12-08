# Blender builder progress (wave 2)

Brief: cook/briefs/wave2-blender.md. Keep this file current, not a log.

## Finished and verified
- nothing yet (started 14:25, reading src/scene and critics)

## In progress
- Step 0: dev-only GLB export (static + per shot)

## Next
1. Step 0 export: src/scene/bake/exporter (dev only), scripts/blender-lib.mjs
2. Step 2 bake: blender/bake.py, scripts/blender-bake.mjs (+ --check), StoreModel loads public/bake GLB, ?nobake=1 fallback
3. Realtime light fixes from critics: shadow striping/peter-panning/grain, floor/wall/backdrop tonal separation, cubicle thickness, lantern strings
4. Step 1 targets: blender/render_targets.py, scripts/blender-targets.mjs, T01..T08 into cook/refs (render last, cameras are read at export time)

## Commands
- (none yet)
