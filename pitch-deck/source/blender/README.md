# blender: store choreography and title clip

Builds `public/models/store.glb` + `public/models/choreo.json` (the store with four choreography groups) and
`public/video/title.{webm,mp4}` + `title-poster.jpg`. Everything runs headless on Blender 5.3. Commands are Git Bash,
run from any folder. Work files go to `blender/work` and `.tmp`; nothing in `public/` except the
installed outputs.

Every command below assumes:

```sh
export TEMP='E:\Ai\ainxt-research\omniflow-deck\.tmp' TMP='E:\Ai\ainxt-research\omniflow-deck\.tmp'
B=E:/Ai/ainxt-research/omniflow-deck
A=$B/blender-probe/assets
BL="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
```

Inputs are the probe snapshot in `blender-probe/assets` (product `static.glb`, `figures.glb`, `figures.json`, shot
`S01`). `public/models/sky.png` is the lightmap for that same `static.glb`; keep the two from the same snapshot.

## Scripts (`blender/scripts`)

| file | what it does |
| --- | --- |
| `plan.py` | occupancy grid from the real geometry (0.1 m), clearance fields, A*, string pull, Chaikin rounding, `Walk` (eased glide, turns to face its heading) |
| `build_store.py` | imports shell + crowd, cuts the moving figures out, plans all four groups, checks clearances, keyframes, exports |
| `posed.py` | puts each group at its own time from `tracks.json`, render settings (EEVEE, Khronos PBR Neutral) |
| `proof.py` | start / middle / end render of every segment from a product camera pose, plus contact sheets |
| `title.py` | title clip frames: crane and push onto the overview pose, hold the last 12 frames |
| `glb-nodes.mjs` | node names by prefix and animation end time per group |
| `shoot.mjs`, `serve.mjs` | three.js screenshots of `blender/web/index.html` through the product's installed playwright |
| `survey.py` | first-run helper: lists the figures of a shot (not used by the build) |

## 1. Build (about 4 min)

```sh
"$BL" -b --factory-startup -P "$B/blender/scripts/build_store.py" -- --static "$A/product/static.glb" \
  --shot "$A/shots/S01" --figures "$A/product/figures.glb" --figures-json "$A/product/figures.json" \
  --out "$B/blender/work/out" --tmp "$B/.tmp" > /e/Ai/ainxt-research/omniflow-deck/blender/work/build.log 2>&1
grep -E "CHECK FAIL|done in" /e/Ai/ainxt-research/omniflow-deck/blender/work/build.log
```

Must end `failures 0`; any clearance or timing failure exits non-zero. Writes to `blender/work/out`: `store.glb`
(Draco + WebP), `store-plain.glb`, `store.blend`, `choreo.json`, `tracks.json` (per-frame transforms of every mover),
`routes.json` (planned paths, incl. the staff dispatch route), `build.json` (checks), `plan-{queue,staff,arrivals,peel}.png`.

## 2. Verify

```sh
cd $B
node blender-probe/scripts/compare-uv.mjs blender-probe/assets/product/static.glb matte blender/work/out/store-plain.glb shell_matte
node blender-probe/scripts/compare-uv.mjs blender-probe/assets/product/static.glb satin blender/work/out/store-plain.glb shell_satin
node blender/scripts/glb-nodes.mjs blender/work/out/store.glb
"$BL" -b --factory-startup "$B/blender/work/out/store.blend" -P "$B/blender/scripts/proof.py" -- \
  --tracks "$B/blender/work/out/tracks.json" --poses "$B/docs/product-camera-poses.json" \
  --out "$B/blender/work/proof" --tmp "$B/.tmp" > /e/Ai/ainxt-research/omniflow-deck/blender/work/proof.log 2>&1
```

Both uv checks must print `uv set preserved`. Look at every `blender/work/proof/sheet-*.png`.

## 3. Install (both files together)

```sh
cd $B
cp blender/work/out/store.glb public/models/store.glb.new && cp blender/work/out/choreo.json public/models/choreo.json.new \
  && mv -f public/models/store.glb.new public/models/store.glb && mv -f public/models/choreo.json.new public/models/choreo.json
```

Then look at the installed file in three.js (`groups=` sets each group's time; a group left out sits at 0):

```sh
F="mode=deck&file=../../public/models/store.glb&tag=0"
node blender/scripts/shoot.mjs $B E:/Ai/ainxt-research/omniflow $B/blender/work/web2 --size 1280x720 \
  "rest-S01=$F&view=S01&groups=queue:6,staff:0,arrivals:7,peel:0" \
  "foldend-S02=$F&view=S02&groups=queue:13" "staffend-S02=$F&view=S02&groups=queue:13,staff:6" \
  "peelend-S03=$F&view=S03&groups=peel:6" "arrmid-S08=$F&view=S08&groups=queue:6,arrivals:3.5"
```

## 4. Title clip (about 15 min at 64 samples)

```sh
"$BL" -b --factory-startup "$B/blender/work/out/store.blend" -P "$B/blender/scripts/title.py" -- \
  --tracks "$B/blender/work/out/tracks.json" --out "$B/.tmp/title-final" --size 1920x1080 --samples 64 \
  --tmp "$B/.tmp" > /e/Ai/ainxt-research/omniflow-deck/blender/work/title.log 2>&1
```

Measure first with `--start 0 --end 2` (writes `timing.json`); the whole clip must stay under 40 min.

## 5. Encode

```sh
cd $B/.tmp/title-final
ffmpeg -y -framerate 24 -i f%04d.png -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -pix_fmt yuv420p -an $B/public/video/title.webm
ffmpeg -y -framerate 24 -i f%04d.png -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p -movflags +faststart -an $B/public/video/title.mp4
ffmpeg -y -i f0131.png -q:v 2 $B/public/video/title-poster.jpg
```

## Integration notes

- `choreo.json` gives each group's `nodePrefix`, `rest` time and segments in seconds. The GLB carries one clip per
  animated node, named after the node, each 13 s long. Drive a group by setting the time of all its clips
  (`AnimationAction.time`, clamped below the clip duration, or `LoopOnce` + `clampWhenFinished`); the default loop
  wraps back to 0.
- Groups: `queue_` (12 figures, 26 `queue_post_*`, 24 `queue_rope_*`, 4 `queue_rope_line_*`: posts sink and rise,
  ropes hook on during `queue_fold`), `staff_` (one blue staff figure), `arr_` (10 in, 3 `arr_out_*` out), `peel_` (5).
- Hidden figures (leavers before they appear, the passer-by after the exit) sit at scale 0, not `visible=false`.
- `deck_cam` is static at the overview pose; the GLB does not animate field of view.
