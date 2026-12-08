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
  `node node_modules/vite/bin/vite.js build --config .tmp/scratch/vite.private.mjs` (working-tree engine, output in
  .tmp/scratch/dist), then add `--local` to measure.mjs, or use
  `node .tmp/scratch/shots.mjs <outDir> S01,S02` for stills (`--shared` for the shared server).
- Other builders use the same GPU, so runs swing by 2x. Compare rows from the same run and use the median.
- Motion, all with the engine running on seed 7 (add `--local` for the private build; keep each command under 170 s):
  - `node .tmp/scratch/motion.mjs --speed 10 --at 700` prints pace roughness, largest turn per frame, jumps, close pairs.
    With `--seq <dir> [--stage pay] [--frames 24] [--size 1920x1080]` it saves frames 100 ms apart from the browser's
    screencast; `node .tmp/scratch/strip.mjs <dir> [--crop x,y,w,h]` lays them out as one sheet.
  - `node .tmp/scratch/shuffle.mjs 690 40 1` traces one queue step forward and one walker coming to rest.
  - `node .tmp/scratch/events.mjs 600 9 30` counts people inside a rack or counter box, engine against drawn.
  - `node .tmp/scratch/queue.mjs 640,700` engine positions against posts and each other; `serp.mjs <out.png>` gets the
    queue reorganised and measures the serpentine.
  - `node .tmp/scratch/pills.mjs <outDir> --live` checks every pill against the window edge, panels and other pills.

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
- [done] Motion review with the engine (seed 7, around t=700 s). Frame sequences and sheets:
  cook/stills/dev-perf/motion-review/ (1x and 10x of overview, pay, browse, fit; 30x and 60x overview; serpentine.png).
  The older cook/stills/dev-perf/motion/ holds four badly timed screenshot runs and can be deleted.
  - Positions are drawn in simulated time one engine step behind the reports (src/scene/live/stepClock.ts), then eased.
    1x: frame-to-frame pace roughness 0.88 unevenness before, roughness 0.14 after the first pass, 0.03 now; largest
    turn in one frame 13.3 deg; no jumps. 10x: roughness 0.09, no jumps.
  - The easing follows playback speed so a figure never trails more than 0.43 m. With the fixed easing, 158 person-frames
    at 30x and 181 at 60x were drawn inside a rack (engine: 0); now 0 at 1x, 10x, 30x and 60x.
  - The walk pose follows drawn pace, not the engine's flag: queue members stepping forward used to slide with a still
    pose. A 0.75 m queue step now takes 1.3 s, eases in and out, and advances the walk cycle by 0.75 m.
  - Fast playback: cadence held near a brisk walk (gaitShare), pose strength fades to 0.35 by 36x (gaitStrength).
- [done] Stanchions: line rail 0.72 m from the line (was 0.62). src/scene/live/stanchions.test.ts holds both layouts to
  0.6 m from every queue slot and 0.45 m from the head's walk to each counter. Live: nearest standing queue member to a
  post 0.72 m in the line layout.
- [done] Pills: 0 cut, 0 under a panel, 0 stacked in S01 to S08 at 1920x1080 and 1440x900 (least margin 20 px);
  captures in cook/stills/dev-perf/pills/. Live with 11 stage changes at 30x: never cut; a pill sits under a panel that
  is still sliding in for 1 of 1424 frames at 1920x1080 and 15 of 1436 at 1440x900.
- [engine side, reported] Joiners walk to a point 0.85 m west of the tail slot (src/sim/queues.ts approachPoint,
  QUEUE.approachOffsetM) and so cross the rail in both layouts: t=687.5 (9.74, 2.45), t=736.75 (9.74, 3.95), t=746.0
  (9.74, 3.20); serpentine t=997 standing at (8.15, -0.65), 0.16 m from post (8.30, -0.70). Walkers pass through each
  other: t=633.0 (-8.65, 3.30) and (-8.74, 3.36), t=738.0 (-7.08, 0.01) and (-7.08, 0.10), t=796.25 (-10.88, 0.10) and
  (-10.87, 0.02). No teleports: fastest move between reports 1.42 m/s.
- [not mine, passed on by the lead] Shadow striping beside the checkout queue (light rig).
- [not mine, reported] Uplink dashes are built in src/scene/build/fixtures.ts; the floor word "Exit" is in the static
  model; @react-three/postprocessing and postprocessing are no longer imported anywhere.
