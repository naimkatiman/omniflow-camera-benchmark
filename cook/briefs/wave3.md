# Wave 3 brief (round 3 of the cook loop), from the lead, 2026-12-08 18:10

Round 2 was scored by three fresh critics from real-engine stills and motion sheets. Medians on a scale where shipped references are 8.5 and the bar is 9.9: layout 7.30, light 7.45, colour 7.35, type and surfaces 7.55, detail 7.40, text economy 7.60, motion 6.5. All three said they would not ship. Every finding is in `cook/critics-r02.md`, grouped by who fixes it. Read your group in full, and skim the others so you know what your neighbours are changing.

What the critics look at: `cook/stills/r02/S01.png` to `S08.png` (real engine, seed 7), `cook/compare/r02/` (T Cycles target and R references beside each still), `cook/motion/r02/*.jpg` (12-frame sheets). Look at them at full size before you change anything, and look at your own result the same way after.

## Who owns what in this wave

| Builder | Files | Group in critics-r02.md |
|---|---|---|
| ui | `src/ui/**`, `src/scene/camera.ts`, `src/scene/CameraRig.tsx` | "Camera and framing" and "Interface" |
| perf | `src/scene/live/**` except `Shoppers.tsx`, `Staff.tsx`, `stepClock.ts` | In "Scene, overlays and festive": pills and pins, zone outlines, S07 discs, ghosts and hatch, dispatch route and staff highlight, heat, crosshair ring, floor chevrons, pulse on state change, and count hysteresis on anything drawn in the 3D view |
| blender | `src/scene/build/**`, `src/scene/Festive.tsx`, `Studio.tsx`, `lighting.ts`, `materials.ts`, `FloorMaterial.ts`, `StoreModel.tsx`, `src/scene/bake/**`, `blender/bake.py`, `blender/render_targets.py`, festive colour tokens in `src/theme/tokens.ts` | The rest of "Scene, overlays and festive": festive colours, garland height, cubicles, walls and caps, customer sign size and facing, floor lettering, compare plates, back-wall props, contact shadows and light against the T renders |
| figures | `src/scene/figures/**`, `blender/figures/**`, `src/scene/live/Shoppers.tsx`, `Staff.tsx`, `stepClock.ts`, `public/models/figures.*` | "Figures and motion" |
| lead | `src/sim/**`, `src/state/**`, `src/harness/**`, `scripts/**`, `cook/**` | "Engine and interaction" |

If a fix needs a file you do not own, write what you need at the top of your progress file under "Needs from others" and carry on with the rest. Do not edit it yourself.

## Rules that have not changed
- Work in `E:/Ai/ainxt-research/omniflow`. Nothing on drive C. Set `TEMP` and `TMP` to `E:/Ai/ainxt-research/omniflow/.tmp` for anything that runs node, Chrome, vitest or Blender. Scratch files go in `.tmp/scratch/`.
- The dev server is running on http://localhost:5273 and is shared: do not start, stop or restart it.
- Do not commit; the lead commits. Do not touch `public/analysis/`, `scripts/retail_analysis/`, `docs/plans/` or the "Explore checkout interventions" link in `src/ui/chrome/Landing.tsx`.
- Keep `npx tsc --noEmit` clean after every increment and `node scripts/gate.mjs slop` passing. The word budgets in `cook/SHOTS.md` are hard limits (`node scripts/gate.mjs words` after a capture).
- Capture for your own review into your own folder so you do not overwrite the judged round: `node scripts/capture-stills.mjs --round dev-<you>` (real engine, about two minutes) and `node scripts/capture-motion.mjs --round dev-<you> [--only walk-pay,dispatch]`.
- Update `cook/briefs/progress-<you>.md` after each increment so a successor could continue. Sessions on this machine have died mid-work before.
- No new dependency without asking the lead.

## What the lead is changing underneath you
- Engine: in manual mode a stand-in phone will accept a dispatched task after 6 to 10 simulated seconds unless the user answers first on the staff phone, so Dispatch always leads to a visible walk. The staff stage with its phone stays the place to answer by hand.
- Engine: joining a queue through the rope, walkers through the tail of a queue, people overlapping in the entrance gate.
- `scripts/capture-motion.mjs`: the fly-to-pay sequence clears the shot preset first (the round 2 sequence pinned the camera by mistake), and the dispatch sequence runs longer, through acceptance, the walk and the outcome.
- S06 will be captured at a moment that shows the difference between the two stores.

## Order of work
Fix what all three critics named first, then what two named, then single findings. A finding you judge wrong or not worth doing: say so in your report with the reason, do not skip it silently. When you are done, review your own stills as a strict critic would against the rubric in `cook/RUBRIC.md`, fix what you find, and only then report.

Blender builder: any geometry change in `src/scene/build` invalidates the bake. Re-bake (`node scripts/blender-bake.mjs`, then `--check`) when your geometry is final, and re-render the T targets last, after the ui builder's progress file says the cameras are final (`node scripts/blender-targets.mjs`). Say in your report at what time you rendered them.

## Report (your final message to the lead)
What changed for someone looking at the screen, finding by finding (done, partly, not done and why); the commands you ran with their output lines (tsc, slop, any tests); paths of the stills that show the result; anything you need from another owner.
