# Wave 4 brief (round 4 of the cook loop), from the lead, 2026-12-08 20:30

Round 3 was scored by three fresh critics from real-engine stills and motion sheets. Medians, where shipped references are 8.5 and the bar is 9.9: layout 7.60, light 8.05, colour 8.00, type and surfaces 8.05, detail 7.90, text economy 7.90, motion 7.5 (round 2: 7.30, 7.45, 7.35, 7.55, 7.40, 7.60, 6.5). All three would still not ship. `cook/critics-r03.md` has the table, the five things that decide this round, a table of who fixes what, and every finding by shot. Read your row and every finding under each shot; skim the other rows.

What the critics look at: `cook/stills/r03/S01.png` to `S08.png` (real engine, seed 7), `cook/compare/r03/` (T Cycles target and R references beside each still), `cook/motion/r03/*.jpg`. Look at them at full size before you change anything, and at your own result the same way after.

The product is live at https://omniflow.m-naim.workers.dev/ and judges will open it. The lead publishes only verified commits. So this wave has one more rule than the last: nothing half-working. A change that cannot be finished is taken back out before you report.

## Who owns what

| Builder | Files |
|---|---|
| engine | `src/sim/**` |
| ui | `src/ui/**`, `src/scene/camera.ts`, `src/scene/CameraRig.tsx` |
| perf | `src/scene/live/**` except `Shoppers.tsx`, `Staff.tsx`, `stepClock.ts`, `queueRipple.ts` |
| blender | `src/scene/build/**`, `src/scene/Festive.tsx`, `Studio.tsx`, `lighting.ts`, `materials.ts`, `FloorMaterial.ts`, `StoreModel.tsx`, `StoreScene.tsx`, `src/scene/bake/**`, `blender/bake.py`, `blender/render_targets.py`, festive tokens in `src/theme/tokens.ts` |
| figures | `src/scene/figures/**`, `blender/figures/**`, `src/scene/live/Shoppers.tsx`, `Staff.tsx`, `stepClock.ts`, `queueRipple.ts`, `public/models/figures.*` |
| lead | `src/state/**`, `src/harness/**`, `scripts/**`, `cook/**`, `docs/**`, `index.html`, `public/analysis/**`, `wrangler.jsonc` |

If a fix needs a file you do not own, message its owner by name (engine4, ui4, perf4, blender4, figures4) with exactly what you need, write it at the top of your progress file under "Needs from others", and carry on. Do not edit it yourself.

## One decision already made: a single stage state

The engine builder adds one state per stage to the snapshot (enter, browse, fit, pay, staff), computed in `src/sim` and exported through `src/sim/types.ts`. It is never Clear while that stage has an open alert. The rail, the zone cards, the 3D pills and the floor borders all read that field and nothing else, so they cannot disagree. Display smoothing (the pill's hold time) may delay a change but must not show a different state for longer than the hold. engine4 will message ui4 and perf4 the field name as soon as it exists; until then, do the rest of your list.

## Rules that have not changed
- Work in `E:/Ai/ainxt-research/omniflow`. Nothing on drive C. Set `TEMP` and `TMP` to `E:/Ai/ainxt-research/omniflow/.tmp` for anything that runs node, Chrome, vitest or Blender. Scratch files go in `.tmp/scratch/`.
- The dev server is running on http://localhost:5273 and is shared: do not start, stop or restart it. `E:/Ai/ainxt-research/omniflow-live` is the lead's clean checkout for publishing: do not touch it.
- Do not commit; the lead commits.
- Keep `npx tsc --noEmit` clean after every increment and `node scripts/gate.mjs slop` passing. Word budgets in `cook/SHOTS.md` are hard limits (`node scripts/gate.mjs words` after a capture). Engine: `npx vitest run` green, new behaviour test-first.
- Capture for your own review into your own folder: `node scripts/capture-stills.mjs --round dev-<you>` and `node scripts/capture-motion.mjs --round dev-<you> [--only walk-pay,dispatch]`. Frame-time and wall-clock numbers taken while other builders run are not trustworthy; say so if you quote one.
- Update `cook/briefs/progress-<you>.md` after each increment so a successor could continue. A network drop killed every builder mid-task in wave 3.
- No new dependency without asking the lead.
- Art direction stands: no facial features (a plane that catches light is not a feature), no decorative particles, words are labels and numbers.

## Order of work
What all three critics named first, then what two named, then single findings. A finding you judge wrong or not worth doing: say so with the reason. When done, review your own stills and motion sheets as a strict critic would against `cook/RUBRIC.md`, fix what you find, and only then report.

Blender builder: re-bake when geometry is final (`node scripts/blender-bake.mjs`, then `--check`), and re-render the T targets last, after ui4's progress file says the cameras are final. T02, T05 and T07 from the live engine moment, not the fixture, so the target and the still show the same people.

## Report (your final message to the lead)
What changed for someone looking at the screen, finding by finding (done, partly, not done and why); the commands you ran with their output lines; paths of the stills that show the result; anything you need from another owner.
