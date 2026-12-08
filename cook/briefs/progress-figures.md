# Figures builder: progress

Status: API not ready yet. Geometry exported, realtime side being written.

## Finished and verified
- Generator: `blender/figures/make_figures.py` (+ `figure_geo.py`, `figure_body.py`, `figure_specs.py`, `figure_pose.py`, `figure_render.py`).
- `public/models/figures.glb` (233 KB, 10 meshes: 8 shoppers, 2 staff, 654 to 732 triangles) and `public/models/figures.json`.
- Vertex attribute `_FIG` (float vec4: limb, upper weight, lower weight, region) survives export.

## In progress
- `src/scene/figures/**`: loader, instanced material, contact shadow, typed API, preview page.

## Next
- Cycles sheet and group renders, then review passes on shape.
- Trim every variant to 700 triangles or fewer.

## Commands
- Export: `& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/figures/make_figures.py -- --export`
- Renders: same with `--sheet` or `--group` (`--samples 96`).
