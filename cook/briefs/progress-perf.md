# Progress: frame rate and live layers (perf builder; wave 3 section first, wave 2 below)

Owner paths in wave 3: src/scene/live/** except Shoppers.tsx, Staff.tsx, stepClock.ts (those are the figures builder's, agent `figures3`).
crowd.ts is also left to figures3 this wave (agreed 18:15). Wave 2 owner paths were wider: Effects.tsx, Canvas props, shadow map settings.

## Wave 3 (round 3), started 2026-12-08 18:05

### Needs from others
- lead: the words gate fails on shots whose overrun is interface text, not live-layer text. Last full capture: S08 49/40
  (the open incident card; mine there are "/min" on the gate tag and "Blocked" on the zone A pill). Earlier in the wave
  S03 was 44/40 from the four words of the new footer numbers card.
- lead: src/scene/ZoneTouch.tsx has no owner in wave3.md. Its hairline turns system blue for the selected stage. The state
  border now covers it (and 3 cm past it) on building, spilling and blocked zones; a selected clear zone and the walkway
  still show a blue hairline (the walkway one runs 0.3 m from zone D's south border, visible in S02). Nothing needed unless
  the lead wants selection off the floor entirely.
- lead or ui: held.ts (hold, holdLevel) and shownState.ts are free for the interface. The pills now lag the cards by up to
  2 s of real time on purpose; if cards and rail badges should not disagree with them, they can ask the same helpers.
- blender3: scene/dims.ts line 86 comment still says "Matches PROP.cameraPuckY in the live layers"; that entry is gone
  (nothing in the live layers draws on the ceiling pucks any more). The white pucks themselves are the static model's.
- figures3: done on its side (ghost look, MARK_LAST_SEEN ring under held shoppers). Nothing open.

### Done (tsc clean on my files; `npx vitest run src/scene/live` 19 passed; slop gate passes)
- One marker per zone. Beacons.tsx (pins) and LinkMarks.tsx (white discs on the pucks in an outage) are deleted. The pill is
  the marker. gaugePlace.ts is rewritten: each frame the zone outline is projected to the screen (floor rectangle; for
  fitting the block of cubicles, for the store the entrance gate), eight seats round it are scored (own zone, window edge,
  panels and earlier pills are hard limits; lying on another zone, being pushed out and a per-zone side preference are
  costs; the current seat gets a bonus so it does not hop), the pill glides 0.3 s to a new seat, and a line with a dot in
  the state colour runs from the pill to the zone edge. A pill whose zone is less than 35 percent on screen, or that has
  no free seat, hides. Side preferences are in ZoneGauges.tsx SUBJECT.
  - Two bugs found in the self-review and fixed: (1) React's development mode ran each placer's release straight after
    mounting, so every pill was invisible to the others and to the "lying on another zone" cost (pills overlapped in S04
    and S06); a released placer now claims its slot again at the next placement. (2) the pill's size was read every 30
    frames; it is now read from a ResizeObserver, so a number gaining a digit cannot leave a stale width.
- Fitting pill is the same motif as the others: ring fills with occupied rooms in the state colour, state icon inside,
  one number (people waiting, hourglass). Ring colour, icon and word always agree (one writeLook). Blind pills say
  "Uncertain" with a dash and no age.
- Hysteresis: held.ts (+ held.test.ts). Pill counts: dead band 1, a larger change shows after 1 s, a change of one after
  2 s, a state change flushes. Walkway width tag: dead band 0.2 m, and the footprint depth uses the held width too.
  The state itself is steadied too (shownState.ts): it rises at once and falls only after the calmer state has lasted 2 s
  of real time; the pill and the floor border both ask there. A jump of more than 8 s in the store clock between two
  frames (timeline dragged, a still set up) drops everything held.
  Measured with `node .tmp/scratch/hold.mjs 45 540 --local` (10x, store clock 540 to 990 s): shortest time a pill value
  stood before the number turned back 1.27 s; walkway tag changed twice in 45 s.
- Pulse: on a state change the ring swells once (520 ms) and the pill edge takes the new colour for 1.2 s (dom.ts keyframes).
- Dispatch: new Dispatch.tsx + staffPose.ts. Line with white casing and arrowheads travelling to the destination
  (dashes and still arrowheads while the task waits on the phone), outline round the counter's cashier place when the
  task is a counter, target ring otherwise, 0.52 m ring under the walker, larger role tag with a stem. Staff.tsx (one edit,
  allowed by the lead) draws figures only, publishes drawn positions to staffPose, holds staff as ghosts in an outage.
  Engine route in S05 (`node .tmp/scratch/route.mjs S05`): passes 0.46 m south of the last rail post and ends on counter
  3's cashier place (13.50, 3.60).
- Zone outline: state border starts 3 cm outside the zone edge and covers the model hairline (a 1 px blue sliver showed
  beside it in S04 before the outset); clear zones get no state border.
- Outage hatch: period 0.62 m, alpha 0.05 to 0.22, soft stripe edges, melts to a flat tone when a stripe is a few pixels.
- Heat: no contour lines, feathered band edges, lower alpha.
- Chevrons to zone B: arms 0.36 m, stroke 0.17 m, white casing, period 1.2 m.
- Walkway tag: width glyph before the number; hidden with its dimension line when no width is left.
- Fitting: attendant-post ring removed (critics AC "unexplained blue crosshair ring"); door lamp is a flat bar on the header
  (0.26 by 0.06 m, blender3 asked: a dome on a plate read as a lens), occupied = ink. Customer sign 1.16 by 1.54 m, turned
  to face the browse camera (blender3 asked).
- Frame time: hidden staff tags no longer follow their person every frame, empty floor-mark batches are not uploaded.
  The machine is shared and runs swing 2x. Private build, everything on, calmest run: mean 17.16 ms, p95 17.3 ms
  (`node .tmp/scratch/measure.mjs --local --seconds 4 --live --peak 998 --repeat 3 --variants base`).
  Gate samples on the shared server, same build, 40 minutes apart: p95 66.3 ms (67 Chrome processes running, other
  builders capturing), 32.9 ms, then 16.9 ms (mean 17.1 ms over 352 frames) in the last full capture. Hot reloads from
  other builders' edits land inside the 5 s sample and each one recompiles every shader, so a failing sample on the
  shared server is not evidence by itself: repeat it or use the private build.

### Last full capture (2026-12-08 19:50), `node scripts/capture-stills.mjs --round dev-perf`
- perf gate passed: p95 frame 16.9 ms, mean 17.1 ms over 352 frames. Word budget gate passed (largest 44; S08 40/40,
  S03 38/40). Slop gate passed. tsc clean. `npx vitest run src/scene/live`: 19 passed.
- Motion: cook/motion/dev-perf/dispatch.jpg (16/16 frames, errors 0). walk-pay captured with page errors
  "slotsInThroughRoute is not defined" (src/sim/queues, the engine owner's edit in flight at that minute; not a live layer).

### Still to do
- Nothing open on the wave 3 list. Not done on purpose: the "15 /min" tag on the gate (critic C: also in the Store card)
  stays; it was not in the lead's priority list and the gate is where the rate is measured.

## Wave 2 notes (still valid unless the wave 3 section says otherwise)

## Measuring

Scratch scripts live in `.tmp/scratch/` (not in the repo). Always first: `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp`

- Gate sample (shared dev server, vsync capped): `node scripts/capture-stills.mjs --round dev-perf --fixture` then `node scripts/gate.mjs perf`
- True cost per frame: `node .tmp/scratch/measure.mjs --uncapped --sync --seconds 3 --shot S01 --variants "off=governor;off=governor,fx"`
  - `--sync` reads one pixel back every frame so the page waits for the GPU. Without it the uncapped numbers only show
    how fast frames are queued (this builder's first table was taken that way and understated every row).
  - `--live` runs the engine to the peak instead of the fixture. `--dsf 2` is a dense screen. `--repeat N` prints the best run.
- Variants are query fragments. `off=` takes: fx, tilt, shadow, governor (holds the resolution), and each live layer
  name (zonefloors, heatlayer, salesign, walkway, checkout, fitting, entrance, shoppers, staff, dispatch, zonegauges). `msaa=` sets the sample count. `diag=1` publishes the renderer.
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
