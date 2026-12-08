# Blender builder progress (wave 2)

Brief: cook/briefs/wave2-blender.md. Keep this file current, not a log.
Working copy: E:/Ai/ainxt-research/omniflow only. Every command sets TEMP and TMP to .tmp (drive C: must not be written).
State at 16:45: all deliverables finished and verified. Nothing running.

## Design decisions (so a successor does not redo them)
- The lightmap unwrap is done in TypeScript, not Blender: src/scene/bake/atlas.ts cuts every GeoBatch part into up to
  six facing charts and shelf-packs them into one 4096 atlas; GeoBatch writes attribute `uv1`. Blender only fills
  pixels. So the realtime model keeps its code-built geometry (no baked GLB to load, live layers land exactly) and
  public/bake holds only sky.png + manifest.json. This deviates from the brief's "load geometry from baked GLB" on
  purpose: the reason given there (Blender re-indexes vertices) no longer applies.
- Encoding: aoMap (texture.channel = 1) on matte, satin and floorMaterial. Texel = baked sky+bounce light divided by
  what the flat hemisphere gives that normal, smoothed inside each chart (three passes of a 1-2-1 tent), raised to
  the power 1.5 (--contrast), clamped 0..1. Open surfaces = 1, so paint() calibration holds. Key light and shadow
  stay realtime. The contrast curve exists because the screen-space occlusion pass was removed at 16:00 and the bake
  is now the only contact shade.
- Bake is tiled (4x4 tiles of 1024) because a single 4096 float bake ran out of memory. 96 samples takes 5 minutes
  when nothing else uses the GPU.
- Shot export for T renders (src/scene/bake/exportScene.ts, dev only, ?export=1): solids to GLB (instances expanded);
  floor pattern rendered top-down to an albedo texture; figures posed and dressed on the CPU with the figure shader's
  own uniforms and constants (exportFigures.ts mirrors figPose/figTone in src/scene/figures/figureShader.ts: if that
  shader's structure changes, change the mirror); figure contact-shadow quads dropped (Cycles casts the real shadow);
  every other shader-drawn layer (heat, zone wash, marks, routes, text) rendered from the shot camera to a linear
  premultiplied EXR that render_targets.py lays over the Cycles frame before the tone curve.
- Shadow filter: three's PCF uses five taps rotated by per-pixel noise (the grain and hatching the critics saw).
  src/scene/shadowFilter.ts swaps it for nine hardware-filtered taps with tent weights. Map 2048, bias -0.0002,
  normal bias 0.02. `?shadowmap=4096` and `?off=softshadow` exist to measure and compare.
- Key light at 63 degrees (lighting.ts KEY_DIR): a figure's shadow is half its height and stays at its feet.
- Target materials use a quarter of the usual sheen (SHEEN in render_targets.py): the page has no sky reflection, so
  with full sheen the ink token came out 28 levels lighter in Cycles than on the page. The Cycles key is a 2.5 degree
  sun (KEY_ANGLE_DEG): at 5 degrees figure shadows went too faint to read as one shadow per figure.

## Finished and verified
- Unwrap, uv1, static export, bake.py, blender-bake.mjs (+ --check, --reuse), skyLight.ts with ?nobake=1 fallback.
- Final bake 16:17: public/bake/sky.png 3,538,970 bytes, manifest.json 393 bytes, `--check` prints "bake gate passed".
- Before/after stills with the final bake: cook/stills/dev/blender-before-S01,S02,S04.png (?nobake=1) and
  blender-after-S01,S02,S04.png. No leaks, seams or blotches seen.
- Frame pacing on S01 (headless, three runs each): bake + 2048 + new filter mean 17.36 ms; no bake 18.40 ms; no bake
  and stock filter 18.61 ms; bake + 4096 map 19.36 ms.
- Cubicle partitions 0.10 m with a 0.03 m ink cap (build/fitting.ts), festive threads 0.011 m in a `fine` batch that
  casts no shadow (build/fixtures.ts), lantern cords, deeper lantern red, gold caps (build/ornaments.ts).
- Lead's 16:00 handover: uplink arc removed (mast stays, camera.ts uses MAST_TOP); floor word Exit moved to the east
  half of the door, clear of the queue tail (FloorMarkings.tsx).
- Eight targets cook/refs/T01_overview.png to T08_enter.png, rendered 16:35 to 16:42 from the cameras the interface
  builder declared final (camera.ts file time 15:45:39), 128 samples, 42 to 58 s each.
- npx tsc --noEmit clean, node scripts/gate.mjs slop passed, export code absent from a production build.

## Traps found
- Two faces in one plane (partition end inside a door pier) each get their own baked value and flicker: keep
  static parts from sharing a plane.
- The floor albedo render for the shot export is lit by ambient light, which the baked aoMap scales: exportScene.ts
  zeroes floorMaterial.aoMapIntensity for that render. Symptom when missing: scene.glb 30 MB, not 16.5 MB.
- Shadow map: 4096 costs 1.3 to 2 ms a frame for no visible gain over 2048 with the new filter. Default is 2048.
- A contrast curve on an unsmoothed bake shows sampling grain; smooth first (bake.py smooth()).
- Editing a src file while an export page is open reloads it and can break that export. Export, then edit.
- Any geometry change in src/scene/build invalidates the bake: run node scripts/blender-bake.mjs again, then --check.

## Not done, on purpose
- Light balance for more tonal separation: the floor (231) and table/backdrop (241) are token values; changing the
  rig changes every paint() colour. Left to the tokens owner.
- The uplink was removed, not rebuilt as a labelled data link.
- Stanchion belt shadows and the queue sign head's shadow are cast by src/scene/live (not this builder's files).
- T07 shows the same scene as T01: fixture mode carries no link outage state.

## Commands (Git Bash, from the project root)
- export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp
- node scripts/blender-bake.mjs [--samples 96] [--reuse]   export + bake + write public/bake (about 6 min)
- node scripts/blender-bake.mjs --check                    prints "bake gate passed" when the bake fits the geometry
- node scripts/blender-targets.mjs [--only S02,S05] [--samples 128] [--reuse] [--export-only]   (about 10 min for eight)
