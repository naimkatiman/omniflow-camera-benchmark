# Progress: frame rate and live layers (wave 2 perf builder)

Owner paths: src/scene/live/**, src/scene/Effects.tsx, Canvas props in src/App.tsx, shadow map settings in src/scene/Studio.tsx.

## Measuring

- Gate sample: `node scripts/capture-stills.mjs --round dev-perf --fixture --only S01` (vsync capped, so it only shows missed frames).
- True cost per frame (vsync off, renderer.info, optional CPU profile): scratch script, not in the repo.
  `node C:/Users/thinkpad/AppData/Local/Temp/claude/s/316202784112/scratchpad/measure.mjs --uncapped --repeat 3 --seconds 3 --variants "base;off=ao;off=fx;off=fx,shadow"`
  Variants are query fragments. `off=` takes: fx, ao, tilt, shadow, and each live layer name (zonefloors, heatlayer, salesign, walkway, checkout, fitting, entrance, shoppers, staff, linkmarks, zonegauges, beacons). `diag=1` publishes the renderer.
- Other builders run captures on the same GPU, so single runs swing by 2x. Use best of 3.

## Findings so far (1920x1080, Arc 140T, uncapped mean ms per frame, best of repeats)

| Configuration | ms |
|---|---|
| as found (N8AO half res + MSAA 4 composer + canvas MSAA) | 17 to 19 |
| ambient occlusion off | 7.0 |
| composer MSAA off (AO on) | 8.5 |
| AO off and MSAA off | 3.9 |
| no post chain at all (canvas MSAA only) | 3.6 to 4.5 |
| no post chain, no shadow map | 2.7 |

Cause: the R3F postprocessing wrapper adds a trailing copy pass whenever N8AO is present, N8AO renders the transparent
objects twice more per frame, and three of the chain's full-screen writes land in 4x multisampled half-float buffers
that each need a resolve. The scene itself (129 draw calls, 538 k triangles with the shadow pass) is cheap.

## Status

- [in progress] Replace the post chain with a hand-written one in src/scene/live/post.ts: scene to one MSAA half-float
  target, half-res occlusion + blur, one final pass (occlusion, miniature blur, neutral tone curve) to the canvas.
- [next] Canvas props: antialias off (the scene target does it), dpr capped with an adaptive governor.
- [next] Materials shared between instanced and plain meshes (program switch every frame), shadow map cost.
- [next] Live layer fixes from cook/critics-r01.md: zone pills safe area, uplink line, queue overlap, ground marks.
- [waiting] Figure API from src/scene/figures (cook/briefs/progress-figures.md does not exist yet).
