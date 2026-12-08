# Blender builder progress (wave 3)

Brief: cook/briefs/wave3.md, findings in cook/critics-r02.md ("Scene, overlays and festive"). Keep this file current, not a log.
Working copy: E:/Ai/ainxt-research/omniflow only. Every command sets TEMP and TMP to .tmp (drive C: must not be written).

## Needs from others
- perf (src/scene/live): done by perf3. SaleSign.tsx panel 1.16 by 1.54 m, turned to -0.2, hanging in front of the post. Fitting.tsx door lamp is a flat bar 0.26 x 0.06 x 0.016 m on the header face at CUBICLE.lampY (free green, reset amber, occupied ink). Nothing open.
- ui (src/scene/camera.ts): nothing to change. For information: FESTIVE.postHeight went from 3.45 to 3.95 (camera.ts reads it for the overview subject box). The goal frames stand mid-store, so they do not set the top of the frame.
- lead or owner of src/scene/StoreScene.tsx: the name cards now stand under the middle of each shopfront (ui reported the entrance pill covering "Baseline" at 1440x900), so `plateSide` is no longer read. StoreModel keeps it as an optional prop; drop the two `plateSide=` attributes in StoreScene.tsx and then the prop.
- lead: docs/ART_DIRECTION.md still lists maroon as #8E1B2E and "a thin ink cap line": the token is now #6B1329 and the cap is an inlaid line (see below). Not my file.

## State (update this line first)
19:38: wave 3 list done. Bake final (18:54, "bake gate passed", checked again 19:36). T01 to T08 rendered 19:22 to 19:35 from exports taken 19:14 to 19:20 with the 18:46 cameras; T07 is the live outage, T04 curtains are fixed. Review stills: cook/stills/dev-blender (real engine, 19:08). Nothing running. Any later change in src/scene/build needs a new bake; any later camera change needs the targets again (see Commands for S07).

## What changed in wave 3 (so a successor does not redo it)
- Festive colour: token `maroon` is #6B1329 (src/theme/tokens.ts). Lantern silk is the plain token (build/ornaments.ts), banner and curtain hems follow the token. Nothing festive is close to `blocked` #E5352B any more.
- Garland: FESTIVE in scene/dims.ts. Posts 3.95 m, threads sag to 3.62 m, ornaments at 0.78 and 0.64 of their modelled size, lowest tassel about 2.75 m above the floor. Each end is a goal frame (two posts on weighted feet, cross bar, knee braces, gold eyes where the threads tie off) in build/fixtures.ts festiveRigging. Ornaments cast no shadow, in the page and in the targets: a shadow 1.7 m away from a small ornament reads as a stain on the floor (tried, removed).
- Wall caps: WALL.cap is the 6 mm height and WALL.capWidth the 6.5 cm width of an ink line inlaid down the middle of every cut wall (build/shell.ts). The wall top itself is white. Lines of neighbouring walls abut and never overlap (baked faces in one plane flicker).
- Cubicles (build/fitting.ts): the same inlaid line, 2.6 cm, on partitions, back panel and header. Nothing is mounted over a door: a white plate with a dark round lamp read as a camera lens, which the fitting zone must never suggest. The live lamp is a flat bar on the header face (perf).
- Name cards in the comparison (StoreModel.tsx): flat white card in an ink rim, identical under both stores, under the middle of each shopfront between the doors (clear of the entrance pill and the walkway tag). They use their own material because they have no lightmap coordinates.
- Door words (FloorMarkings.tsx): Entrance and Exit are lettered on the lip of the base slab outside each door, 0.3 m, material `slabWordPaint`. They are not floor paint, so the shot export sends them to the overlay, not into the floor texture.
- Wall props (build/props.ts, new): feature display and mirror on the back wall between the cubicles and zone B, roll cage and cartons between zone B's shelving and the lockers, carton stacks, gift-wrap bin and hand truck on the east wall north of the counters, basket stacks inside the entrance. All hug a wall: the engine does not know them as obstacles.
- Credenza (build/checkout.ts): white top over an ink shadow line, bags vary in size and paper, flat piles and ribbon spools between them.
- Light (lighting.ts): key 2.85 (was 2.5) and warmer (12 percent gold, was 7), sky 1.75 (was 2.0), fill 0.8 (was 0.9). Open-floor exposure is unchanged, so paint() holds; shade is about 13 percent deeper. CONTACT_SHADE 0.5: half of the baked sky occlusion is also taken off the direct light (addContactShade, used by matte, satin and the floor), which is what darkens the floor under racks and along wall bases.
- Shot export (bake/exportScene.ts): a solid that casts no shadow in the page is exported with the name prefix `ns__` and render_targets.py turns its shadow off, so page and target agree. Curtain cloth (isCloth) is exported with its pleats relaxed to at most 0.3 of their pitch (relaxPleats): a bunched open curtain rendered as a dark slab in Cycles.

## Design decisions kept from wave 2
- The lightmap unwrap is done in TypeScript, not Blender: src/scene/bake/atlas.ts cuts every GeoBatch part into up to
  six facing charts and shelf-packs them into one 4096 atlas; GeoBatch writes attribute `uv1`. Blender only fills
  pixels. public/bake holds only sky.png + manifest.json.
- Encoding: aoMap (texture.channel = 1) on matte, satin and floorMaterial. Texel = baked sky+bounce light divided by
  what the flat hemisphere gives that normal, smoothed inside each chart, raised to the power 1.5 (--contrast),
  clamped 0..1. Open surfaces = 1. Key light and shadow stay realtime.
- Bake is tiled (4x4 tiles of 1024). 96 samples takes 5 minutes when nothing else uses the GPU.
- Shot export for T renders (src/scene/bake/exportScene.ts, dev only, ?export=1): solids to GLB (instances expanded);
  floor pattern rendered top-down to an albedo texture; figures posed and dressed on the CPU (exportFigures.ts mirrors
  figPose/figTone in src/scene/figures/figureShader.ts: if that shader's structure changes, change the mirror);
  every other shader-drawn layer rendered from the shot camera to a linear premultiplied EXR that render_targets.py
  lays over the Cycles frame before the tone curve. The light rig reaches Blender through shot.json, so a change in
  lighting.ts changes the targets too.
- Shadow filter: src/scene/shadowFilter.ts, nine hardware-filtered taps with tent weights. Map 2048, bias -0.0002,
  normal bias 0.02. Key at 63 degrees.
- Target materials use a quarter of the usual sheen; the Cycles key is a 2.5 degree sun.

## Traps found
- Two faces in one plane each get their own baked value and flicker: keep static parts from sharing a plane.
- The floor albedo render for the shot export is lit by ambient light, which the baked aoMap scales: exportScene.ts
  zeroes floorMaterial.aoMapIntensity for that render.
- A contrast curve on an unsmoothed bake shows sampling grain; smooth first (bake.py smooth()).
- Editing a src file while an export page is open reloads it and can break that export. Export, then edit.
- Any geometry change in src/scene/build invalidates the bake: run node scripts/blender-bake.mjs again, then --check.
- A shot export taken while another builder saves a live file comes out without figures or with a third of the solids (the page hot-reloads). The export line prints the counts: 33 solids and 84 figures for one store (70 and 168 for S06). Export that shot again if they are lower.
- With a stale bake the model looks bleached or blotchy (the atlas no longer fits). That is the bake, not the light.
- When another builder's live file is half-written the live layers drop out (error boundary) and stills show the bare
  model. Wait and capture again.
- A mesh without `uv1` on the shared matte or satin material samples one arbitrary lightmap texel: give such a mesh
  its own material (the name cards do).

## Commands (Git Bash, from the project root)
- export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp
- node scripts/blender-bake.mjs [--samples 96] [--reuse]   export + bake + write public/bake (about 6 min)
- node scripts/blender-bake.mjs --check                    prints "bake gate passed" when the bake fits the geometry
- node scripts/blender-targets.mjs [--only S02,S05] [--samples 128] [--reuse] [--export-only]   (about 10 min for eight)
- node .tmp/scratch/bl3-shots.mjs <absolute outDir> S01,S04 [--noui] [--live]   fixture stills for a quick look
- node .tmp/scratch/bl3-live-shot.mjs S07   exports S07 from the live engine (the fixture has no outage); then node scripts/blender-targets.mjs --only S07 --reuse. A plain `node scripts/blender-targets.mjs` exports S07 from the fixture again and loses the outage.
- python .tmp/scratch/bl3-crop.py --pair a.png b.png out.png x0 y0 x1 y1 [scale]   same crop of two images, one above the other
