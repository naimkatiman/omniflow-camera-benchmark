# Wave 5b brief (round 5 continued), from the lead, 2026-12-09 06:10

Wave 5 was cut off by a usage limit after about an hour. Three builders left progress files (`progress-ui5.md`, `progress-scene5.md`, `progress-motion5.md`); the overlay builder left edits and no progress file. On the working copy as it stands: `npx tsc --noEmit` clean, 415 of 415 tests, build, slop and bake gates pass, word budgets pass (largest 50). The stills gate fails on one thing: `S05: page errors: app: overlay: marker route length on sign in S05`.

Stills of the working copy as of 06:00: `cook/stills/r05/S01.png` to `S08.png`, `sheet.jpg`, `report.json`, comparisons in `cook/compare/r05/`. No motion sheets of the new state exist yet.

Read first, in full: `cook/briefs/wave5.md` (the round's brief: what decides the round, who owns what, your predecessor's task list, the rules), `cook/critics-r04.md` (every finding with pixel regions), the three progress files above (their "Needs from others" sections name work for you), then `git diff -- <your files>` to see what your predecessor already changed. Look at the r05 stills at full size before you change anything.

Two builders this time. Everything in `wave5.md` under "Rules that have not changed" still holds, plus:
- Long one-line shell commands are refused on this machine: put anything beyond a short command in a script file under `.tmp/scratch/<you>/` with the Write tool and run that.
- The lead is editing `src/scene/dims.ts`, `src/harness/**`, `src/dev/fixture.ts`, `index.html`, `scripts/**` at the same time and will run a re-bake (Blender, about 11 minutes). Five page builders are running Chrome on the same machine. A capture can come back blank or mid-reload: retry once.
- Nothing half-working. The product is live and judges open it; the next publish happens as soon as the gates are green. Keep every increment shippable: tsc clean, tests green, `node scripts/gate.mjs slop` passing, and the overlay audit clean in all eight shots.

## overlay5b: markers, tags, floor labels, routes, live props

Files: `src/scene/live/**` except the files motion5b owns (`Shoppers.tsx`, `Staff.tsx`, `stepClock.ts`, `queueRipple.ts`, `crowd.ts`, `held.ts`, `stanchions.ts`, `travel.ts`, `staffPose.ts`) and `HeatLayer.tsx`.

1. First: the failing audit. In S05 the route length pill ("26 m") sits on the counter sign. Fix the placement (not the audit) so `node scripts/capture-stills.mjs --round dev-overlay5b --only S05` reports no page error, then run all eight.
2. Write `cook/briefs/progress-overlay5b.md` straight away: go through the overlay5 list in `wave5.md` item by item against the r05 stills and the diff, and mark each done, partly or not done. That list is your work; finish it in the order of the brief.
3. From scene5 (`progress-scene5.md`): the counter lamps in `Checkout.tsx` are flat white discs. Make them lit globes as described there (shaded by the key light, a shadow on the counter), or a deliberate glow with a halo. Live props that paint maroon or gold (`SaleSign.tsx` and others) follow `withFestiveSaturation` so they lose colour in the uncertain state like the baked props.
4. From motion5 (`progress-motion5.md`): a fitting room in state `reset` is drawn like an empty one. Draw it as not ready (curtain half drawn, an amber door mark), and make an occupied room read as occupied from the camera side. The snapshot now carries `zones[id].waiting`, `zones[id].basis`, `fitting.inRooms`, `checkout.atCounters`: use them so that a zone marker whose colour comes from its queue says so (for example the waiting count beside the zone count) inside the word budgets (`node scripts/gate.mjs words` after a capture; S05 is at 50 of 50, S08 at 39 of 40, S03 at 38 of 40).
5. What I see in the r05 stills, to confirm or correct: S02 still shows the dashed target circles with nothing hovered; S05 the Pay marker sits far out at the lower right with a long leader, and the route pill and the staff tag are small against the scene; S01 the walkway marker's leader crosses the hatch; S07 markers repeat a clock icon and age five times.

## motion5b: people in motion

Files: `src/sim/**`, `src/scene/figures/**`, `blender/figures/**`, `src/scene/live/Shoppers.tsx`, `Staff.tsx`, `stepClock.ts`, `queueRipple.ts`, `crowd.ts`, `held.ts`, `stanchions.ts`, `travel.ts`, `staffPose.ts`, `public/models/figures.*`.

Motion is the lowest score of the product (7.4 of 10, round 3: 7.5) and the third deciding reason of the round: at normal speed the checkout line is a still image. Your predecessor fixed three engine items (S04 footprint, re-lay clump, snapshot names) and found that service at two counters releases one person about every 10.5 s, so life inside any 5 s window has to come from the drawing. It had started on arrivals (an `aFade` attribute in `figureShader.ts` and `crowd.ts`); check that this is finished and working.

1. First: `node scripts/capture-motion.mjs --round dev-motion5b` for all five sequences and look at the sheets at full size beside `cook/motion/r04/*.jpg`. Write `cook/briefs/progress-motion5b.md` with the motion5 list from `wave5.md` marked done, partly or not done.
2. The checkout line and the fitting queue live at 1x: standing people shift weight, turn heads, look toward the counter that frees up; when one leaves, the line steps forward as a ripple from the front, each person starting a beat after the one ahead; nobody slides. Visible in the walk-pay sheet: no two consecutive frames of the line identical.
3. Arrivals appear at full size outside the door by fading in; walkers do not share a gait phase; browsers in Zone A change stance.
4. 10x steps evenly: no stalled first frames, no bursts (store-10x sheet).
5. Queue variety in S06: spacing, facing and idle pose vary; a queue is not one figure copied.
6. Engine coherence items of the brief that are still open (test first).
7. Tell the lead in your report, in a section "For the lead": which recommendation the engine gives at the S05 moment (17:18, seed 7) and whether the S05 recipe in `src/harness/shots.ts` should dispatch that instead of "Open counter 3"; and anything `scripts/capture-motion.mjs` should start or step differently.

## Report (your final message)
What changed for someone looking at the screen, item by item (done, partly, not done and why); the commands you ran with their output lines; paths of the stills and sheets that show it; what you need from another owner. Keep the progress file current after every increment: if you are cut off, it is all that survives.
