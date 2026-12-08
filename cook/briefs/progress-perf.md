# Progress: live layers (perf builder; wave 4 section first, wave 3 and wave 2 below)

Owner paths in wave 4 (agent `perf4`): src/scene/live/** except Shoppers.tsx, Staff.tsx, stepClock.ts, queueRipple.ts
(figures4's). crowd.ts and crowd.test.ts are with figures4 again this wave (agreed, I did not open them).
Captures of this wave: cook/stills/dev-perf4/ and cook/motion/dev-perf4/.

## Wave 4 (round 4), started 2026-12-08 20:10

### Needs from others
- engine4: closed. The dispatched staff route to a counter used to run through the queue line and beside the
  stanchion rail (S05); I only draw `staff[i].route`. Their change in src/sim/staff.ts is in: in
  cook/stills/dev-perf4/S05.png (21:53) the route leaves S4, passes north of zone D round the head of the queue and
  comes down behind the counters to counter 3, clear of posts, rope and queue.
- ui4 (21:50, cameras final): top and bottom rows stand on veils published as `data-panel="veil"` (top 0 to 78,
  bottom 958 to 1080, comparison 752 to 1080). gaugePlace.ts already treats every `panelRects()` box as a hard
  limit, so nothing to change; checked in all eight stills of 21:53 to 22:01, no pill in a veil. I do not read
  `window.__camera.free`. Word room left: S03 39/40, S08 39/40, S07 43/45, so no new pill words.
- harness owner or lead: S06 comes back "30 seed comparison did not finish in time" (27 of 30 on the card) in two
  captures in a row at 21:57 and 22:01 with other builders running; the picture itself is complete. Not mine.
- figures4: has the red ring under spilled people (radius 0.46, full alpha) and crowd.ts. My part for them is in:
  floorMarks.ts mode 3 (MARK_LAST_SEEN) is a band 0.84 to 0.98 and melts into one thin ring at 55 percent when a dash
  cell is under about 4 px. They switch LAST_SEEN_RING_M to 0.42.
- figures4, S07 rope report (21:24): closed with no change. They saw the rope zigzag through the held queue in
  cook/stills/dev-figures/S07.png and suspected a re-lay during the outage. Read from the live page
  (`node .tmp/scratch/perf4-probe-s07.mjs S07`, frame at 753 s, D "lost"): layout "line", five posts in one rail at
  x 9.68, held figures at x 10.4. Their recapture (21:29) and mine (21:32) show a straight rope left of a straight
  line; the 21:24 frame had the figures off their places, not the posts. Told figures4.
  Edge left open on purpose: a queue reorganised while D is lost moves the posts at once and leaves held figures
  where last seen. No judged shot reaches it; if wanted, engine4 decides first whether the snapshot should report
  the layout as last seen.
- blender4: closed. Stanchions and the entrance curtain are built to their numbers and accepted as they are (maroon
  belt, no lift). Their offer `withFestiveSaturation(material)` for SaleSign.tsx in an outage is not taken up
  (follow-up, small, they agree).
- ui4: nothing blocking. shownState.ts and held.ts are free to use. Pills hold a fall of state only when played faster
  than 1x, and then for 1.2 s of real time; paused and at 1x they draw the engine's state as it comes.
- lead: S08 word count has two of mine: the letter A on the dimmed zone A pill and nothing else (the gate tag lost
  its unit; it now carries the In icon of the Entrance card and the number).

### What the files are now (pills)
- gaugeParts.tsx: one pill for every place (`GaugeCard`): ring with the place's mark in the middle (letter A, B; the
  rail's icon for fitting, checkout, entrance from ui/lib/copy.ts `stageIcon`), count over limit, the interface's own
  `StateGlyph` and the state word. Compact (compare): ring 32 px with a thicker stroke, count over limit, glyph, no word.
- gaugeWrite.ts: writers for look, count, limit, arc, forecast tick, hide, rank (`data-alert`, `data-dim`), travel.
- gaugeGeom.ts (+ gaugeGeom.test.ts): hull, inside, box against outline, nearest point on outline, weight of
  rectangles touched, segment against box.
- gaugeObstacles.ts: per store model and frame, on screen: hard boxes for the signs and screens (sale stand, checkout
  screen, fitting display, privacy board, SALE banner), soft boxes for every shopper and staff member, the active
  dispatch route, the chevron path while the sign is on, the spill stretch; and the outline of the store floor.
- gaugePlace.ts: seat choice. Hard limits: own zone, panels, pills that rank before it, props (pill and its line), the
  zone of the selected stage (`guarded`), the other store's floor in compare. Costs: side preference, slide along the
  edge, push, clamp, lying on another zone, people and marks under it. Keeps its seat 1.5 s (dwell) and for a clear
  gain only (18); `reset()` after a cut drops both for 0.7 s. The dot on the zone edge slides along the edge off people.
- travel.ts: camera at rest, moved by the user (OrbitControls `start`), or travelling (a stage picked). Travelling:
  pills fade out in 110 ms where they stood and come back in 260 ms at rest, in a freshly chosen seat. Not used while a
  capture shot is set (the camera cuts there).
- ZoneGauges.tsx: `PLACES` holds mark, stage, side preferences. Alert pill = the place of the incident the alert card
  shows (`pickIncident(app.snap, stage)`), drawn with the state colour on its edge, placed first. Focused stage: places
  of other stages get `data-dim` (flat, grey content, no word). Staff stage focuses the place of the phone's incident.
- shownState.ts: the one state for pill, floor border and heat tint (engine's `zones[id].state` / `store.state`).

### What the files are now (floor marks and props)
- chevrons.ts: the one chevron path (sign path A to B, in at the entrance, out at the exit). 0.9 m/s, so it reads as
  flow at 1x. No alpha ramps: a chevron grows from a quarter size at the start of a path and shrinks at its end, and a
  path arrives by drawing itself from its start (0.9 s for the sign, 0.6 s at the gate).
- LiveLayers.tsx: the ambient clock (chevrons, route arrowheads) stops only while a capture shot's frame is frozen
  (`shot !== null && !playing`). Before, it stopped whenever a shot was set, which is why walk-browse showed still
  chevrons.
- Entrance.tsx: the 3D-looking arrow is gone; chevrons flow in at the entrance and out at the exit while the Enter
  stage is selected; the rate tags carry the Entrance card's In and Out icons and the number, no unit word. Curtain
  per blender4: a slab 0.06 m deep, strongest under the bar (0.16), gone 1 m above the floor, a bright 2 cm line at
  the bar, no vertical beams, sill line kept.
- Walkway.tsx: the hatch is on while somebody stands in the route, and stays for up to 5 s of store time after the
  last such moment as long as `zones.D.state` is spilling or blocked (the engine holds that state 5 s too), with the
  extent and width it last had. The bracket and its tag show whenever the hatch does, down to 0.0 m. The tag moves to
  the other side of the queue when a person stands where it would go (checked every 0.8 s).
- HeatLayer.tsx: inside a zone the three density bands are steps of one colour, that zone's shown state colour (clear
  zones: the amber at 60 percent). Between zones the density ramp amber, orange, red stays.
- Checkout.tsx: stanchions per blender4: pole radius 0.03, base 0.17/0.19 by 0.035, ball finial 0.045, belt 0.05 by
  0.04 in LIT.maroon. On a layout change the old posts go down together (0.16 s) and the new ones rise one after
  another from the head of the line (55 ms apart, 0.24 s each); a belt is drawn once both its posts are above 0.9.
  First frame and a jump in the store clock show the layout standing.
- Dispatch.tsx: the role tag sits above the head unless a sign or a screen is behind it; then beside the person at
  shoulder height, right or left, at 16, 44 or 72 px, with the stem turned to point at them.
- floorMarks.ts mode 3: see figures4 above.

### How to continue
1. `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp` first, always.
2. Do not edit files under src/ while a capture runs: the shared dev server hot-reloads the capture's page.
3. Gates: `npx tsc --noEmit`, `npx vitest run src/scene/live`, `node scripts/gate.mjs slop`,
   `node scripts/capture-stills.mjs --round dev-perf4` then `node scripts/gate.mjs words`.
4. Open list is under "Self-review" below.

### Gates at the last capture (21:20)
- `npx tsc --noEmit`: exit 0. `npx vitest run src/scene/live`: 4 files, 37 tests passed (mine: held, gaugeGeom,
  stanchions; crowd.test.ts is figures4's). `node scripts/gate.mjs slop`: passed. `node scripts/gate.mjs words`:
  passed, largest 47 (S01 27/30, S02 47/60, S03 39/40, S04 27/40, S05 46/50, S06 26/50, S07 43/45, S08 39/40).
- Frame time in that capture: mean 18.1 ms, p95 33.3 ms, taken while four other builders were running. Not a result.
- Full recapture with ui4's final cameras, 21:53 (S01 to S05) and 22:01 (S06 to S08; the first pass lost the scene
  in S07 and S08 while others were editing): tsc exit 0, words passed (S01 27/30, S02 47/60, S03 39/40, S04 27/40,
  S05 46/50, S06 23/50, S07 43/45, S08 39/40), slop passed. S06 state not reached, see Needs from others.
- Rerun 21:35 after recapturing S07 only (no source change of mine since 21:20; the S07 shot now freezes at 753 s
  instead of 758 s, not my change): tsc exit 0, vitest 4 files and 37 tests passed, slop passed, words passed,
  largest 49 (the shared
  cook/stills/latest report, other builders' captures included), S07 43/45.

### Self-review of cook/stills/dev-perf4 and cook/motion/dev-perf4 (strict)
Done: pills name their place and share one grammar (all eight stills); no pill on a sign, a screen, the selected zone
or the other store (S03, S04, S06); alert pill ranks first and other stages dim (S03, S04, S05, S08); entrance pill
present in every frame of store-10x; pills gone during the fly-to-pay glide and back at rest; hatch present in all 12
frames of walk-pay; chevrons shift from frame to frame in walk-browse; gate chevrons on the floor (S08); staff tag
beside the person, off the Sale stand (S05); compare pills readable with mark, count, glyph (S06).
Open, in order of weight:
1. S05: the route still runs through the queue and beside the posts, and under the lantern string. Engine route
   (see Needs). Nothing in Dispatch.tsx changes where the line goes.
2. S05: the dimmed zone B pill stands in the aisle between A and B and overlaps zone A's right border by about 50 px.
   The aisle is narrower than the pill and B's other seats are taken by the alert card, the checkout screen and the
   SALE banner. Options: let a dimmed pill hide when its only seats lie on another zone, or a narrower dimmed pill.
3. S01, S07 at some store times: zone A's alert pill sits below zone A in the walkway, its line passing close to a
   staff member. Valid by the rules, not pretty. The seat right of A is lost to the Sale stand and people.
4. S02, S01: with no width left the bracket is a single tick with "0.0 m". T02 shows an I-bracket across a gap; ours
   only looks like that when a gap exists.
5. S07: five pills each say "Uncertain" (5 of 43 words). Kept on purpose (the word explains the hatch), flag if the
   critics count it as repetition.
6. SaleSign.tsx does not follow blender4's festive saturation in an outage (its faces are canvas textures; needs a
   redraw with `festiveLook.saturation`).
7. A predicted-queue ring (Checkout.tsx, MARK_PREDICTED) can lie inside the hatch under a spilled person (S02).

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
