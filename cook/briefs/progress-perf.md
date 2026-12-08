# Progress: frame rate and live layers (wave 2 perf builder)

Owner paths: src/scene/live/**, src/scene/Effects.tsx, Canvas props in src/App.tsx, shadow map settings in src/scene/Studio.tsx.

## Measuring

Scratch scripts live in `.tmp/scratch/` (not in the repo). Always first: `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp`

- Gate sample (shared dev server, vsync capped): `node scripts/capture-stills.mjs --round dev-perf --fixture` then `node scripts/gate.mjs perf`
- True cost per frame: `node .tmp/scratch/measure.mjs --uncapped --sync --seconds 3 --shot S01 --variants "off=governor;off=governor,fx"`
  - `--sync` reads one pixel back every frame so the page waits for the GPU. Without it the uncapped numbers only show
    how fast frames are queued (this builder's first table was taken that way and understated every row).
  - `--live` runs the engine to the peak instead of the fixture. `--dsf 2` is a dense screen. `--repeat N` prints the best run.
- Variants are query fragments. `off=` takes: fx, tilt, shadow, governor (holds the resolution), and each live layer
  name (zonefloors, heatlayer, salesign, walkway, checkout, fitting, entrance, shoppers, staff, linkmarks, zonegauges,
  beacons). `msaa=` sets the sample count. `diag=1` publishes the renderer.
- When another builder's half-written file takes the shared server down, a private build that starts no server still works:
  `node node_modules/vite/bin/vite.js build --config .tmp/scratch/vite.private.mjs` (src/sim swapped for the committed
  engine c1830f7, output in .tmp/scratch/dist), then add `--local` to measure.mjs, or use
  `node .tmp/scratch/shots.mjs <outDir> S01,S02` for stills (`--shared` for the shared server).
- Other builders use the same GPU, so runs swing by 2x. Compare rows from the same run and use the median.

## Findings (1920x1080, Arc 140T)

Gate sample, vsync capped: before 81 frames, mean 74.5 ms, p95 100.0 ms. Now 361 frames, mean 16.7 ms, p95 17.1 ms (gate passes).

GPU-synchronised ms per frame, median, resolution held:

| Configuration | S01 | S06 compare |
|---|---|---|
| old library chain (N8AO half res, composer MSAA 4, canvas MSAA) | 23.6 to 25.4 | not taken synchronised |
| hand-written chain with occlusion, capsule pawns | 12.7 to 14.1 | |
| hand-written chain with occlusion, figure meshes | 14.0 to 17.9 | 16.8 |
| final: hand-written chain, no occlusion, figure meshes | 11.2 | 14.9 |
| no post chain, no antialiasing | 7.4 to 10.6 | 11.7 to 15.0 |

Parts, from one run on S01: multisampling 4x costs about 2.4 ms, figures about 1.1 ms, the shadow map 2 to 3 ms.

## Status

- [done] Post chain replaced: src/scene/live/post.ts and postShaders.ts. Scene into one MSAA half-float target, then one
  pass (miniature blur, neutral tone curve, display transfer) to the canvas. The old chain is deleted.
- [done] Screen-space occlusion dropped after a sweep on S01, S02 and S04 with the bake on: with baked sky occlusion on the
  model and contact shadows under figures the picture is the same or cleaner without it, and it left navy halos at wall
  bases. The depth texture went with it.
- [done] Canvas: antialias off (the scene target does it), dpr [1, 1.5], adaptive governor in src/scene/live/resolution.ts.
- [done] Figure API adopted in Shoppers.tsx and Staff.tsx; pawn.ts deleted. Standing discs removed, a red ring stays
  around people standing in the walkway. Shoppers who have paid carry a bag.
- [done] Zone pills: src/scene/live/gaugePlace.ts keeps them inside the window margin and off every interface panel and
  each other, the pointer leans back to the anchor, a pill hides at once while its own card is open (store: Enter,
  fitting: Fit, checkout: Pay) and when its anchor is more than 140 px outside the window.
- [done] Shader programs of hidden layers are built ahead of use (PostChain.precompile, called from Effects.tsx). Live
  engine at the peak, private build, vsync capped, 5 s: before mean 19.8 ms with one 717 ms frame, after mean 16.8 ms,
  p95 17.3 ms, longest frame 34 ms. On the shared dev server the same sample is polluted by other builders' hot reloads.
- [not started] Shadow striping beside the checkout queue (shadow bias in Studio.tsx), queue spacing against stanchions,
  motion review with the real engine (interpolation, turning, queue shuffles).
- [not mine, reported] Uplink dashes are built in src/scene/build/fixtures.ts; the floor word "Exit" is in the static
  model; @react-three/postprocessing and postprocessing are no longer imported anywhere.
