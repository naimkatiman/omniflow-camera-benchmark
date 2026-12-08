# Wave 5 brief (round 5 of the cook loop), from the lead, 2026-12-09 00:30

Round 4 was scored by three fresh critics. Medians, where shipped references are 8.5 and the bar is 9.9: layout 7.90, light 8.20, colour 8.20, type and surfaces 8.20, detail 8.30, text economy 8.25, motion 7.4 (round 3: 7.60, 8.05, 8.00, 8.05, 7.90, 7.90, 7.5). All three would still not ship. `cook/critics-r04.md` has the table, the three deciding reasons, the motion notes and every finding by shot with pixel regions. Read all of it, not only the lines with your name on them.

What the critics look at: `cook/stills/r04/S01.png` to `S08.png` (real engine, seed 7), `cook/compare/r04/`, `cook/motion/r04/*.jpg`. Look at them at full size before you change anything, and at your own result the same way after.

The product is live at https://omniflow.m-naim.workers.dev/ and judges will open it. Submission closes 10 December noon. Nothing half-working: a change that cannot be finished is taken back out before you report.

## What decides this round (all three critics)

1. **The layer on top of the model covers what it reports.** The staff tag is under the Pay marker in S05; markers sit on walkers in S01, S03 and S08; the Checkout card covers the Sale sign in S02; the decision card covers the Zone A crowd in S08; the Pay marker hops four times in 5.6 s; the floor label says 0.0 m while the card says 2.6 m. A marker never covers a person, a staff tag, a route or another marker, it moves by easing and never jumps, and every number on the floor comes from the same source as the card.
2. **Time is ambiguous.** "Decision 6:07" counts up under a stopwatch and reads as a deadline; "0:21 min"; totals with no unit; the elapsed clock shown as a wall clock on the phone; over-limit zones drawn grey when another zone has focus.
3. **At normal speed the checkout line is a still image** while the hatch under it changes shape in steps.

## Who owns what

| Builder | Files |
|---|---|
| overlay5 | `src/scene/live/**` except the files motion5 and scene5 own |
| ui5 | `src/ui/**`, `src/scene/camera.ts`, `src/scene/CameraRig.tsx`, `src/theme/tokens.ts` (non-festive tokens) |
| scene5 | `src/scene/build/**`, `src/scene/Festive.tsx`, `Studio.tsx`, `lighting.ts`, `materials.ts`, `FloorMaterial.ts`, `FloorMarkings.tsx`, `StoreModel.tsx`, `StoreScene.tsx`, `Effects.tsx`, `src/scene/live/HeatLayer.tsx`, `post.ts`, `postShaders.ts`, `src/scene/bake/**`, `blender/**` except `blender/figures/**`, festive tokens in `src/theme/tokens.ts` |
| motion5 | `src/sim/**`, `src/scene/figures/**`, `blender/figures/**`, `src/scene/live/Shoppers.tsx`, `Staff.tsx`, `stepClock.ts`, `queueRipple.ts`, `crowd.ts`, `held.ts`, `stanchions.ts`, `travel.ts`, `staffPose.ts`, `public/models/figures.*` |
| lead | `src/state/**`, `src/harness/**`, `scripts/**`, `cook/**` except your progress file, `docs/**`, `index.html`, `public/**`, `wrangler.jsonc` |

A separate builder (kit) is at work in `src/kit/**` at the same time, packaging the store and the figure crowd for the other OmniFlow pages. It may add one optional base-address parameter to `src/scene/figures/manifest.ts` and nothing else outside its folder. Leave `src/kit/**` alone; keep exported names in `src/scene/build/index.ts`, `src/scene/figures/index.ts`, `lighting.ts` and `materials.ts` stable, or say in your progress file what you renamed.

If a fix needs a file you do not own, do not edit it. Write exactly what you need at the top of your progress file under "Needs from others" and put it in your report; carry on with the rest.

## overlay5: markers, tags, floor labels, routes

- Placement: a marker sits outside its zone outline on the emptier side, never on a person, a staff tag, a route, a sign or another marker, in every one of the eight shots and through the five motion sequences. Test it, do not eyeball it: add a check (unit test or a dev assertion read by the capture) that projects every figure, tag and route point and fails when a marker rectangle contains one.
- No hops: a marker changes side at most once per several seconds and eases there. The Pay marker moved four times in walk-browse.
- The zone that owns the top alert keeps its marker in every view, one step heavier than the rest; the others step down. An over-limit zone never goes grey because another zone has focus (S04, S05, S08 show 43/24, 41/24, 40/24 dimmed).
- Compact markers keep one form everywhere: the state word stays, or the compact form drops it everywhere.
- The walkway width is a marker of the same family ("0.0 /3 m" with its state), not 11 px red text, and reads the same value as the card at every frame (dispatch at 17:27 showed 0.0 m beside 2.6 m).
- S02 spill: people stay countable. Keep the hatch visible under them, drop the per-person rings or reduce them to feet, and show the dashed target circles only while "Reorganise queue" is hovered, focused or chosen; remove them once people have arrived.
- S05: the staff tag wins over every marker; the route is drawn above markers, ends in one arrowhead at the target and carries its length ("26 m") so the phone and the map share one number. The counter 3 target is clearly visible.
- S07: one "Link lost" statement, not five markers repeating "Uncertain"; each marker keeps its last number greyed with its age. The Staff rail badge must not stay a green tick if staff positions are also stale.
- The hatch grows with the person who causes it and eases; it must not change shape with nobody moving.
- Stanchions appear by easing, not in one frame, and no stale red patch stays on the walkway after the spill clears.

## ui5: time, cards, framing

- One time language. An age is labelled as an age ("Open 6:07") or the card shows a true countdown; pick one and use it on the alert chip, the decision card and the phone. Durations are min:sec with the unit stated once per card, never "0:21 min". The header clock says it is elapsed time. The phone must not present simulated time as a wall clock. Totals in the bottom strip carry their unit.
- Decision card: bars drawn to scale, the stray tick gone or labelled, the saving of the recommended option is the large number, small captions at 12 px or more, "Watch 1:00" understandable without a sentence, the confidence word consistent between fly-to-pay and S02 and backed by its basis (runs or range).
- Stepper: every step readable (four labels, or "Step 3 of 4: Active").
- Charts in the cards: taller or reduced to end values with a delta; ends labelled; a legend entry for every mark; a limit line on the entrance forecast.
- Fitting card: busy booths filled in the state colour, free ones hollow; "0 of 8 free".
- S07 panel: during a lost link say what is known, since when and what to do; the network comparison moves behind the 5G chip in the normal state. Select the current link. Data sizes carry their time base. The decision age stops or is marked paused.
- S08: the alert "Nearing capacity" is judged on its own measure (people in store), not on "Walkway blocked".
- Framing (you own the cameras): S04 centres the fitting zone with a clean margin; S08 pushes in on the gate; S01 fills the canvas (two dead triangles now); S07 centres the model in the free area; nothing human is sliced by a screen edge or a card in any shot; when a card opens, the camera target shifts so the card does not cover its subject (S02 Sale sign, S03 right wall, S08 crowd).
- Cards ease in during the camera move, not after it; the fly does not yaw wider than it needs.
- S06: flat interface labels for "Baseline" and "OmniFlow" (scene5 removes the 3D plaques); each value aligned to its bar; one encoding per metric (mean as bar, this run as tick, or the reverse); thicker whiskers; a clear gutter between the two stores; "−77%" without the doubled arrow; a legend for the timeline marks; the axis has a unit.
- The brand card names the page, "Store twin", as the other five pages name theirs, and `document.title` matches. Stay inside the word budgets in `cook/SHOTS.md`.
- Phone footer "Floor 3 | Counters 3" and the "26 m" bar say what they count.

## scene5: light, surfaces, props

- Counter lamp spheres are lit geometry or a deliberate glow with a halo, never flat white discs (S01, S02, S05, S07).
- Thin black edge lines on wall tops and cubicle tops break into dashes (S01, S03, S06): antialias, thicken or drop them and let shading carry the edge. The near wall shows its thickness.
- Warm shade under tables and racks, deeper contact shade under crowds, and a heat glow as strong as the T renders (Zone A at 40/24 looks mildly pink).
- Festive props never fight the alert: lantern red moves away from the blocked red or drops 20 percent in saturation; a lantern post that stands inside the focused zone or in front of the subject fades in close shots (S02, S08); lantern cords are a faint continuous thread; in the uncertain state props lose about 40 percent saturation.
- Floor letters (C, D, A) are a second naming system and read as stains: remove them, or fade them wherever racks or people cover more than half.
- S06: remove the 3D "Baseline" and "OmniFlow" plaques (ui5 draws flat labels); fix the darker seam on the baseline model's right wall.
- A closed counter looks closed in the model.
- Cubicles: depth inside each box, curtains with folds, some variety of state. Wall-display garments have thickness.
- The slab separates from the page (floor and page are nearly one value).
- Re-bake when geometry is final (`node scripts/blender-bake.mjs`, then `--check`). Re-render the T targets last, from the live engine moments, after ui5's progress file says the cameras are final.

## motion5: people and the engine

- The checkout line lives at 1x: within any 5 s somebody is served and leaves, the line steps forward as a ripple, standing people shift weight and turn heads. Same for the fitting queue.
- Arrivals appear at full size outside the door (fade), never scale up from miniature. Walkers do not arrive in clumps sharing one gait phase. Browsers in Zone A change stance.
- 10x steps evenly: no stalled first frames, no 19x bursts.
- Queue slots keep a minimum separation (S04 shows two men in one footprint); no figure stands on a rope line or walks through a lantern post base after a re-lay; nobody piles into a clump at the hatch during the reshuffle.
- S06: the baseline shows eleven people queueing at cubicles drawn empty. Occupied cubicles show their occupant on both sides. A queue is not one figure copied eleven times: spacing, facing and idle pose vary.
- Engine coherence, test-first: fitting at 11/8 is amber on one side and 12/8 red on the other (if the difference is spill, the state must say so through the single stage state); the zone count and the waiting count shown at the same moment (13/12 against Queue 10) need distinct names in the snapshot so ui5 can label them; the decision age keeps running during a lost link.
- S05 dispatches "Open counter 3" while the card elsewhere recommends "Reorganise queue": tell the lead in your report which recommendation the engine gives at that moment and whether the shot recipe should follow it (the lead owns `src/harness/shots.ts`).

## Rules that have not changed
- Work in `E:/Ai/ainxt-research/omniflow`. Nothing on drive C. Set `TEMP` and `TMP` to `E:/Ai/ainxt-research/omniflow/.tmp` for anything that runs node, Chrome, vitest or Blender. Scratch files go in `.tmp/scratch/`.
- The dev server is running on http://localhost:5273 and is shared: do not start, stop or restart it. `E:/Ai/ainxt-research/omniflow-live` and `E:/Ai/ainxt-research/omniflow-sites-live` are the lead's clean checkouts for publishing: do not touch them.
- Do not commit, push or publish; the lead does.
- Keep `npx tsc --noEmit` clean after every increment and `node scripts/gate.mjs slop` passing. Word budgets in `cook/SHOTS.md` are hard limits (`node scripts/gate.mjs words` after a capture). Engine: `npx vitest run` green, new behaviour test-first.
- Capture for your own review into your own folder: `node scripts/capture-stills.mjs --round dev-<you>` and `node scripts/capture-motion.mjs --round dev-<you> [--only walk-pay,dispatch]`. Other builders are running: frame-time and wall-clock numbers are not trustworthy, and a capture can come back blank while someone else's edit hot-reloads. Retry once, and say so if you quote a number.
- Write `cook/briefs/progress-<you>.md` after each increment so a successor could continue.
- No new dependency without asking the lead.
- Art direction stands: no facial features, no decorative particles, words are labels and numbers.

## Order of work
The three deciding reasons first, then what two critics named, then single findings. A finding you judge wrong or not worth doing: say so with the reason. When done, review your own stills and motion sheets as a strict critic would against `cook/RUBRIC.md`, fix what you find, and only then report.

## Report (your final message to the lead)
What changed for someone looking at the screen, finding by finding (done, partly, not done and why); the commands you ran with their output lines; paths of the stills that show the result; anything you need from another owner.
