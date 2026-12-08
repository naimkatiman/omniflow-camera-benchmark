# Blender builder progress (wave 4)

Brief: cook/briefs/wave4.md, findings in cook/critics-r03.md (row "blender" and every shot). Keep this file current, not a log.
Working copy: E:/Ai/ainxt-research/omniflow only. Every command sets TEMP and TMP to .tmp (drive C: must not be written).

## Needs from others
- perf4: stanchions (posts, belts, posts rising one after another) and the entrance air curtain are done in its files to my numbers and accepted from cook/stills/dev-perf4/S02, S06, S08 (21:27). Nothing open.
- perf4 (SaleSign.tsx): the Sale stand keeps full colour in an outage (its faces are canvas textures; it needs a redraw with `festiveLook.saturation`). perf4 has it logged as open. Small.
- ui4 and engine4: asked at 21:28 for a message when cameras and src/sim are final. The T renders wait for both.
- lead (docs/ART_DIRECTION.md line 40): it still lists ceiling pucks among the sensors. The pucks are removed from the model (see below).
- lead: I edited four files outside my list because the finding sat in them and nobody owns them this wave: src/scene/shadowFilter.ts (shadow filter, part of the light), src/scene/dims.ts (WALL.capWidth, two dead constants), src/scene/FloorMarkings.tsx (door words hide when too small to read), src/scene/PrivacyNotice.tsx (print turns into bars when too small to read). New file src/scene/detail.ts.
- figures4: nothing open. Its files are frozen (21:20, one tone correction 21:28); the exporter needs no change when the pose changes.

## State (update this line first)
22:08: everything on my list is written and checked except the final T renders. Bake final for this geometry (20:53; "bake gate passed" again at 21:52). tsc clean, slop gate passed, `npx vitest run src/scene` 37 of 37. Cameras final at 21:50 (ui4), figures frozen 21:28 (figures4). Still waiting for engine4's "src/sim frozen": it is changing how people stand and walk, which moves every shot's people. Until then the live page breaks off and on (the 21:53 capture in cook/stills/dev-blender has blank S02 to S05 for that reason; capture again before trusting it). Good review frames from before that: .tmp/scratch/bl4/b/S01.png, S03.png, S07.png and the page.png in blender/work/shots/S02, S06, S07. When the engine is frozen: `node scripts/capture-stills.mjs --round dev-blender`, then for each shot `node .tmp/scratch/bl4-live-shot.mjs <id>` (check the printed counts and that page.png shows the model) and `node scripts/blender-targets.mjs --reuse`. Trial targets exist for T02 (21:12, 64 samples), T06 (21:43, 48) and T07 (21:28, 48); the other five in cook/refs are still wave 3. The wave 3 set is kept in .tmp/scratch/bl4/refs-r03/.

## What changed in wave 4 (so a successor does not redo it)
- The "floating discs" and the shadows with no caster in S01, S02, S05, S07 were the white ceiling sensor pucks (one hung over the spill patch at 10.4, 7), not the stanchion tops. `cameraPucks` is deleted from build/fixtures.ts, with CEILING_Y and CAMERA_PUCK_Y from dims.ts. Nothing in the live layers used them any more.
- Entrance counter (build/fixtures.ts entranceCounter): a portal. Two 7 cm ink posts on weighted feet, a white housing bar 0.11 high and 0.18 deep over an ink shadow line, gold end caps. Underside still at COUNTER_BAR_Y (the live curtain hangs from it).
- Garland frames (festiveRigging): pale brass instead of ink, and everything above the ink feet is in the `fine` batch, which casts no shadow. The threads were hairline shadows across the whole floor.
- Wall cap: WALL.capWidth 0.065 to 0.03. One hairline on store walls, cubicle panels (fitting.ts reads the same value) and the feature wall.
- Cubicles (build/fitting.ts): a three-legged stool in every room and a garment on a peg in three of four. West wall (build/props.ts fittingReturns): a return rail with sparse stock and a pouf, so zone C is not an empty rectangle.
- Garments (build/garments.ts): pieces taper from shoulder to hem, vary in thickness, length, spacing and neck height, and about one in eight hangs turned. `hangOnPeg` for single pieces.
- Light: the rig in lighting.ts is unchanged (it feeds the targets). The page gets three things the path tracer has for free, each tuned on S02 against a target rendered from the same instant (page.png beside T02, .tmp/scratch/bl4/pair_s02_*.png; `python .tmp/scratch/bl4/shade.py page.png target.png` prints shadow depths). (1) Shadow filter, src/scene/shadowFilter.ts: sixteen taps on a fixed 4 by 4 grid, no noise pattern, penumbra about 9 cm (SHADOW_RADIUS 1.2 in Studio.tsx). (2) BOUNCE in lighting.ts: a key-light shadow keeps 19 percent of the key, tinted 40 percent gold, instead of none. (3) UPRIGHT_SHADE 0.3 in lighting.ts: an upright face keeps only 30 percent of the baked occlusion, a face that looks up keeps all of it. Before, the wall behind the counters, the counter sides and the cubicle panels were mid grey (195) where the target has them white (240); now about 220. CONTACT_SHADE went from 0.5 to 0.4. Open floor matches the target within two levels (236 against 235).
- Compare plates (StoreModel.tsx): a wedge block whose face leans 0.7 rad to meet the compare camera square on; one weight (FONT.semibold), 0.8 m letters. The old flat card under a 50 degree camera was what made the type look stretched and slanted. StoreModel takes `arm`.
- Small print (src/scene/detail.ts `useDetailSwap`): a group is shown only while one metre at that point covers a set number of pixels. Privacy notice: print above 50 px per metre, grey bars below. Door words: shown above 34.
- Outage (materials.ts `festiveLook`, `withFestiveSaturation`; tokens.ts FESTIVE_SATURATION_UNSEEN 0.6): lanterns, ketupat, banners and gold print lose colour while `store.quality` is not good. Festive.tsx drives it from the main arm. The token is a share of the paint before light and tone curve; 0.7 measured 15 percent less saturated on screen (banner 0.76 to 0.65), so it is 0.6 for a fifth. The shot export writes the number into each festive material's note (`saturation`) and render_targets.py applies it, so T07 follows.
- Figure export (src/scene/bake/exportFigures.ts): no longer a hand-kept copy of the pose. The figure material's own shader code is compiled into a small program on a second WebGL context and the posed vertices and tones are read back through transform feedback. Checked on S02: page and target show the same people in the same poses (.tmp/scratch/bl4/pair_s02_a.png). It needs three names from figureShader.ts: `figPose`, `figTone`, `vFigTone`.
- Garland frames are thicker (posts 4 to 5 cm radius, bar 3 cm): at 3 cm they were one pixel wide in the overview. They are in the `fine` batch, which is not part of the bake hash, so no new bake.

## Kept from earlier waves
- Lightmap unwrap is TypeScript (src/scene/bake/atlas.ts); Blender only fills pixels. public/bake holds sky.png + manifest.json. aoMap on matte, satin and floorMaterial; a mesh without `uv1` needs its own material (`satinUnbaked` for the fine batch, the plates have theirs).
- Shot export for T renders (src/scene/bake/exportScene.ts, dev only, ?export=1): solids to GLB, floor pattern to an albedo texture, figures posed on the CPU (exportFigures.ts mirrors the figure shader), every shader-drawn layer to a linear EXR laid over the Cycles frame. A solid that casts no shadow in the page is exported as `ns__name` and render_targets.py turns its shadow off. The light rig reaches Blender through shot.json.
- Festive colour: maroon #6B1329. Ornaments cast no shadow in page or target.

## Traps found
- Two faces in one plane each get their own baked value and flicker.
- Editing a src file while an export page is open reloads it and can break that export. Export, then edit.
- Any geometry change in src/scene/build invalidates the bake: with a stale bake the model looks bleached or blotchy.
- A shot export taken while another builder saves a live file comes out without figures or with fewer solids. The export line prints the counts (21:10: 33 solids and 90 figures for S02 live; the figure count follows the moment).
- When another builder's live file is half-written the live layers drop out (error boundary) and stills show the bare model. Wait and capture again.
- A background command that redirects output to a relative path is rejected by the shell hook. Pipe to `tail` instead.

## Commands (Git Bash, from the project root)
- export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp
- node scripts/blender-bake.mjs [--samples 96] [--reuse]   export + bake + write public/bake (about 6 min)
- node scripts/blender-bake.mjs --check                    prints "bake gate passed" when the bake fits the geometry
- node scripts/blender-targets.mjs [--only S02,S05] [--samples 128] [--reuse] [--export-only]   (about 10 min for eight)
- node .tmp/scratch/bl3-shots.mjs <absolute outDir> S01,S04 [--noui] [--live] [--query "nobake=1"]   fixture stills for a quick look
- node .tmp/scratch/bl4-live-shot.mjs S07   exports one shot from the live engine and saves the page frame as blender/work/shots/S07/page.png; then node scripts/blender-targets.mjs --only S07 --reuse. A plain `node scripts/blender-targets.mjs` exports from the fixture again.
- python .tmp/scratch/bl3-crop.py --pair a.png b.png out.png x0 y0 x1 y1 [scale]   same crop of two images, one above the other
