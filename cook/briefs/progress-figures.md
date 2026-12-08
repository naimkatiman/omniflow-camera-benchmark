# Figures builder: progress

Wave 3 (round 3), last updated 2026-12-08 evening. One owner: the wave 3 figures builder. Nothing is committed; the lead commits.

## Needs from others

**Blender builder (`src/scene/bake/exportFigures.ts`, read by the T renders).** The offline pose no longer matches the shader in `src/scene/figures/figureShader.ts`. The names it reads are all still there, so it runs, but it will pose people differently from the screen:
- Step length now follows pace. `aState.z` is the stride share (0.4 to 1, see `strideShare` in `src/scene/figures/crowd.ts`); the shader multiplies the half step, knee bend (`0.45 + 0.55 * stride`), arm swing, shoulder twist and sway by it. The exporter still poses every walker at the full step, which is the "lunge" the critics named.
- Walk strength moved from the per-instance `aGait.y` to the global uniform `uFigGait` (`walk = aGait.y * uFigMotion * uFigGait`). `aGait.y` is now the raw 0 to 1 walking share.
- `ELBOW_REST` is 0.12 and `ELBOW_SWING` 0.22 (were larger); `IDLE_SWAY` 0.042 and `IDLE_TWIST` 0.07 now scale a held weight shift (`figHold`), not a sine.
- Standing people have a pose the exporter does not know: weight on one leg with the other knee slack (`IDLE_KNEE`), head turn and nod about a new pivot `uNeck` (manifest `pivots.neck`, weight in `_fig.y` on trunk vertices: 1 on head, hair and headwear, fading down the neck, long hair and scarf), a phone held in front of the chest for some queue members, a reach towards the rack for browsers. `aState.w` says what they are doing (1 browsing, -1 queueing). All of it runs off `uFigTime`, which is now the standing clock (`standingTime()` in `src/scene/live/stepClock.ts`), reset to the simulated time after a seek, so a still at a given moment is the same every run.
- Tones: skin is no longer one tone. `aLook.w` carries a tone index 17 to 21 (five skin tones, `SKIN_HEX` in `palette.ts`, `TONE_COUNT` is 22). The exporter follows `aLook`, so this should carry over; check one render.
- Ghost look: the ghost tone (index 16) is a darker mid grey, `uFigGhost` is 0.88 (`GHOST_FLATTEN`), opacity is 1 and the material keeps `transparent: true` (your `exportScene.ts` picks ghosts by that flag). Ghosts do not move (`uFigLive` is 0 for them).
- The instance matrix is no longer a uniform scale: x and z carry a per-person girth of up to 7 percent either way (`GIRTH_SPREAD`).
- Mesh: 768 to 840 triangles per figure (was 622 to 694), 12-sided heads and torsos. `figures.glb` is 270676 bytes.

**Lead (`src/sim`, `scripts`).**
- Two people stand 0.19 m apart at the head of the checkout line for seconds at a time, in the engine, not in the drawing: at t=701.75 to 705.25 (seed 7) two shoppers in phase payQueue are reported at z 0.14 and z 0.20, 0.20 m apart, with the next member at 1.70. `node .tmp/scratch/fig3/queue-trace.mjs 700 16 1` prints it; the drawn place equals the engine's on those rows.
- The store-10x sheet samples every 0.5 s, which is 5 simulated seconds: a walker is 6 m further on in the next cell whatever is drawn. Per rendered frame the motion is continuous (numbers below). `everyMs: 100` in `scripts/capture-motion.mjs` for that sequence would let a sheet show it.
- The frame-time gate passed at exactly the limit (p95 33.4 ms, mean 17.9 ms) in a run where other captures were using the GPU and S04 came out blank. Please re-run it on a quiet machine. My `--only` captures also overwrote `cook/stills/latest/report.json` with a one-shot report.

**perf3** has been told about `queueRipple.ts`, the new `Crowd.update` argument and the changed meaning of `tx/tz`.

## What changed on screen (wave 3)

1. **People who stand look alive.** Each person shifts weight from one leg to the other and holds it, lets the free knee go, turns and nods the head, and the shoulders follow a little. Every rate and phase comes from the person's own seed. In a queue about four in ten take out a phone for a while (forearm across the chest, head down). At a rack people look down and now and then reach forward. Browsers standing at a rack also take a half step sideways (up to 0.15 m) and turn up to 0.5 rad every 6 to 15 simulated seconds, at 4x and below.
2. **The queue advances as a ripple.** `src/scene/live/queueRipple.ts`: once per engine report, members are ordered head first; a member starts to step only when the drawn gap to the person ahead has opened by the spacing plus that person's own reaction gap (0.16 to 0.40 m), steps at 0.9 m/s with an eased start and end, never closes under 0.62 m and is never drawn ahead of the engine. Nothing in `src/sim` changed.
3. **Stride matches speed.** Step length is `clamp(0.4 + 0.36 * speed, 0.4, 1)` of the full step, and the cycle advances by distance over that step length, so feet do not slide. Arm swing, knee, twist and sway scale with it; the elbow bend at rest and in the swing is roughly halved.
4. **Close range.** 12-sided heads and torsos, 8-sided limbs and neck, five head rings; 768 to 840 triangles. Five skin tones in shares 3:5:4:3:1. Per-person girth. The ten variants are unchanged in kind (shirt, long hair, hijab, songkok, dress, cap, robe, ponytail, two staff).
5. **Ghosts** are opaque mid grey people frozen at their last seen pose, each on a last-seen ring (0.38 m, perf3's `MARK_LAST_SEEN`).
6. **Fast playback.** Walk pose strength is one global uniform, so standing people stay standing at 30x and 60x.

## API changes since wave 2 (the block further down is the wave 2 text)

- `FigureInstance.speed` now sets step length, arm swing and lean (was lean only). Pass the drawn pace in metres per simulated second (`crowd.pace[s]`).
- `FigureInstance.walk` takes the raw walking share; do not multiply it by a gait strength. Call `setFigureGaitStrength(gaitStrength(rate))` once per frame instead (exported from `src/scene/figures`).
- `FigureInstance.activity?: number`: 1 browsing at a rack, -1 waiting in a queue, 0 neither. Ease it (`crowd.activity[s]`).
- `commit(timeS)`: pass `standingTime()` from `src/scene/live/stepClock.ts`, after `tickStandingClock(frame, dt, playing, timeS)`. The ambient clock stands still under a shot preset and would freeze the idle motion in every judged capture.
- Manifest: `pivots.neck`. Mesh attribute `_fig.y` on trunk vertices is the head share.
- `src/scene/live/crowd.ts` (mine this wave by agreement with perf3): `update(view, uncertain, dt, timeS, rate, layout)`; new arrays `pace`, `activity`, `phase`; `tx/tz` are where a figure is drawn towards, `ex/ez` the engine's report.
- Triangle limit in `blender/figures/make_figures.py` is 900.

## Measured (seed 7)

- Queue, `cook/motion/dev-figures/walk-pay`, pixels changed over the line between frames 0.5 s apart (`python .tmp/scratch/fig3/framediff.py cook/motion/dev-figures/walk-pay 380 120 120 420 6`): 2034 to 11199 per pair, 0 of 11 pairs unchanged. Round 2 with the same crop: 3 of 11 pairs unchanged. The front band peaks at pair 02-03, the next at 03-04, then 05-06, then 06-07: a wave from the head back over about two seconds.
- Ripple against the engine (`node .tmp/scratch/fig3/queue-trace.mjs 700 16 1`): frames with someone drawn more than 6 cm ahead of the engine: 0. Smallest drawn gap 0.20 m, which is the engine's own (see Needs).
- Motion on the private build at 60 fps (`node .tmp/scratch/motion.mjs --local --speed N --at 450 --seconds 6`):
  - 1x: roughness 0.06, largest turn in a frame 19.7 deg, largest step 0.02 m, jumps 0.
  - 10x: roughness 0.11, largest step 1.57 m (one long frame), jumps 0, 84 frame-turns over 25 deg, largest 89.9 deg.
  - 30x: 9 frames where one person moved 1.6 to 1.75 m (limit 1.5 m at that speed), largest turn 120 deg.
  - 60x: jumps 0, largest step 2.99 m, largest turn 138.9 deg.
  The steps at 30x come from the beat between 60 Hz frames and engine reports in `StepClock` (unchanged this wave). Left alone: widening its window trails people further behind and perf's wave 2 rack cut-through count would come back.
- Frame time: `node scripts/gate.mjs perf` passed, "p95 frame 33.4 ms, mean 17.9 ms over 336 frames", on a contended machine. Figures alone (`node .tmp/scratch/fig-perf.mjs 300 1`, cap lifted): 300 walking figures mean 1.97 ms, p95 3.4 ms (wave 2: 1.44 and 2.2). Store overview uncapped (`measure.mjs --shot S01 --uncapped`): median frame 3.6 ms with shoppers, 3.0 ms with `off=shoppers`.

## Stills and sheets

- `cook/stills/dev-figures/S01.png` to `S08.png` (real engine). S04 and S08 are the close ones; S07 shows the ghosts.
- `cook/motion/dev-figures/walk-pay.jpg`, `walk-browse.jpg`, `store-10x.jpg` and their frame folders.
- Crops looked at: `.tmp/scratch/fig3/s04-queue.png`, `s08-gate.png`, `s08-zone.png`, `pay-strip.png`, `sheet-b14.png`, `phone-strip.png`.

## Not done, and why

- Faces: left out on purpose. The art direction and the store's own privacy notice ("does not recognise faces") both say no faces.
- Garments on racks (flat slabs in five colours) belong to the scene builder; the pill pulse on state change belongs to perf.
- More body shapes: still ten meshes. Per-person height and girth, five skin tones and outfit tones make neighbours differ; new meshes would need new specs, a re-export and a bake check.
- A trail connecting positions at 10x was not added: lines several metres long behind every walker would crowd the floor overlays.
- Appearance follows the crowd slot, not the engine id: after a page reload mid-capture the same people come back in other clothes.

## Commands (Git Bash, from E:/Ai/ainxt-research/omniflow)

- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp` first, always.
- Export meshes: `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/figures/make_figures.py -- --export`
- Captures: `node scripts/capture-motion.mjs --round dev-figures --only walk-pay,walk-browse,store-10x`, `node scripts/capture-stills.mjs --round dev-figures --only S04,S07,S08`
- Preview: `node scripts/probe-webgl.mjs "http://localhost:5273/figures-preview.html?view=sheet&t=14" <absolute out.png>` (front row alternates queueing and browsing; add `focus=0&dist=3.4` for one figure).
- Who stands where in a shot: `node .tmp/scratch/fig3/who.mjs S04 -12.6 -6.0 3`
- Private build when the shared server is broken by an engine edit: `node node_modules/vite/bin/vite.js build --config .tmp/scratch/vite.private.mjs`, then pass `--local` to `motion.mjs`.
- `npx tsc --noEmit`, `node scripts/gate.mjs slop`, `npx vitest run`.

---

# Wave 2 record (as first published; the wave 3 notes above override it where they differ)

## API READY

Import from `src/scene/figures` (index.ts). Stable from here on: shapes, tones and the walk will keep improving behind it, the signatures will not change.

```ts
function createFigureCrowd(capacity: number, options?: FigureCrowdOptions): FigureCrowd
function setFigureReducedMotion(reduced: boolean | null): void   // null follows the system setting (the default)

interface FigureCrowd {
  readonly object: Group            // add to the scene or the store group: holds every mesh
  readonly capacity: number
  readonly ready: boolean           // false until the GLB has loaded; until then write and commit do nothing
  readonly whenReady: Promise<void>
  begin(): void                     // start a frame: every slot is hidden until written again
  write(slot: number, figure: FigureInstance): void   // slot: stable number below capacity per person
  commit(timeS: number): void       // upload; timeS drives standing figures' weight shift (pass ambientTime())
  dispose(): void                   // frees GPU buffers; the crowd stays usable (safe under React strict mode)
}

interface FigureInstance {
  x: number; z: number
  heading: number                   // radians, 0 faces +z: the engine's heading unchanged
  variant: number                   // shoppers: ShopperView.variant 0..7; staff: any stable integer
  walk: number                      // 0 standing .. 1 walking, eased by the caller (crowd.walk[s])
  staff?: boolean                   // system-blue staff body with apron or vest and lanyard
  speed?: number                    // m/s, forward lean only
  outfit?: number                   // any integer; default is derived from the slot
  bag?: boolean | number            // shopping bag in hand; a fraction eases it in
  emphasis?: number                 // 0..1 tone shift towards the blocked colour (standing in the walkway)
  scale?: number                    // 0..1 appear and leave easing
  walkedM?: number                  // optional: metres walked; otherwise the crowd measures slot movement itself
}

interface FigureCrowdOptions {
  look?: 'solid' | 'ghost'          // ghost: pale, see-through, no shadows (areas the store cannot see)
  castShadow?: boolean              // default true for solid
  contactShadow?: boolean           // default true for solid
  renderOrder?: number              // figure meshes, default 0
  shadowRenderOrder?: number        // contact shadows, default 9 (after the floor marks)
}
```

What the crowd does by itself, so the live layers should stop doing it: leg and arm swing, knee bend, bob, lean, standing weight shift (drop `BOB_M`, `LEAN_RAD`, `STRIDE_RAD_PER_S`, `IDLE_TURN_RAD`), per-person height spread, two-tone outfits, the contact shadow under the feet, reduced motion, and stride length tied to distance (it measures how far each slot moved between frames; a jump over 1.5 m is treated as a cut).

### Adopting it in `src/scene/live/Shoppers.tsx`

```ts
import { createFigureCrowd, type FigureCrowd, type FigureInstance } from '../figures'

interface Rig { crowd: Crowd; solid: FigureCrowd; ghost: FigureCrowd; marks: FloorMarks; dispose: () => void }
function createRig(): Rig {
  const solid = createFigureCrowd(MAX_SHOPPERS)
  const ghost = createFigureCrowd(MAX_SHOPPERS, { look: 'ghost', renderOrder: 6 })
  const marks = new FloorMarks(MAX_SHOPPERS, 4)
  return { crowd: new Crowd(), solid, ghost, marks, dispose: () => { solid.dispose(); ghost.dispose(); marks.dispose() } }
}

// One reused object: the frame loop allocates nothing.
const fig: FigureInstance = { x: 0, z: 0, heading: 0, variant: 0, walk: 0 }

useFrame(() => {
  // ... crowd.update(...) as today ...
  solid.begin(); ghost.begin()
  for (let s = 0; s < MAX_SHOPPERS; s++) {
    if (!crowd.alive[s]) continue
    fig.x = crowd.x[s]; fig.z = crowd.z[s]; fig.heading = crowd.heading[s]
    fig.variant = crowd.variant[s]
    fig.walk = crowd.walk[s]
    fig.scale = crowd.scale[s]
    fig.emphasis = crowd.blocking[s]          // tone shift for people standing in the walkway
    fig.bag = false                           // true once the shopper has paid (ShopperView.phase is 'exiting')
    ;(crowd.ghost[s] === 1 ? ghost : solid).write(s, fig)
    // floor marks as today
  }
  solid.commit(ambientTime()); ghost.commit(ambientTime())
})

return (<><primitive object={rig.solid.object} /><primitive object={rig.ghost.object} /><primitive object={rig.marks.mesh} /></>)
```

### Adopting it in `src/scene/live/Staff.tsx`

```ts
const figures = createFigureCrowd(MAX_STAFF)
const fig: FigureInstance = { x: 0, z: 0, heading: 0, variant: 0, walk: 0, staff: true }
// per frame, replacing the body and collar instanced meshes:
figures.begin()
for (let i = 0; i < n; i++) {
  fig.x = rig.x[i]; fig.z = rig.z[i]; fig.heading = rig.heading[i]; fig.walk = rig.walk[i]
  fig.variant = i                              // alternates the two staff bodies (apron, vest)
  figures.write(i, fig)
}
figures.commit(ambientTime())
// JSX: <primitive object={figures.object} />
```

Notes for the adopter
- Figures stand with their soles at y = 0 of `crowd.object`. The floor discs sit at `LAYER.disc` = 0.046 m and would slice through the shoes (about 0.09 m tall); either lower the disc under the contact shadow or accept it. The contact shadow is drawn at 4 mm, after the floor marks (render order 9), depth tested, no depth write.
- Heights now come from the meshes (1.57 to 1.85 m); `HEIGHT[]` and `TONES[]` in Shoppers.tsx are no longer needed.
- Preview: http://localhost:5273/figures-preview.html?view=close&t=1.0 (also view=wide, view=sheet, n=300&load=1&perf=1).

## Finished and verified (16:00)
- Generator `blender/figures/make_figures.py` (+ figure_geo, figure_body, figure_specs, figure_pose, figure_render). Export writes `public/models/figures.glb` (230436 bytes, 10 meshes: 8 shoppers, 2 staff, 622 to 694 triangles each with the bag; the export fails above 700) and `figures.json`.
- Realtime: `src/scene/figures/` manifest.ts, figureShader.ts, palette.ts, contactShadow.ts, crowd.ts, index.ts, previewCast.ts, preview.tsx and `figures-preview.html`. `npx tsc --noEmit` exits 0 with no output; `node scripts/gate.mjs slop` passes.
- Six review passes plus two strict scorings after API READY. Cycles renders done: `cook/stills/dev/figures-sheet.png`, `figures-group.png` (CPU, 48 samples).
- Realtime captures in `cook/stills/dev/`: `figures-rt-wide.png`, `-close.png` (t=1.0), `-close-t2.png` (t=2.6), `-close-still.png` (reduced motion), `-sheet.png`, `-detail-a/b/c.png`, `-ghost.png`.
- Frame time, 1920x1080, Intel Arc 140T, frame cap lifted: 300 walking figures mean 1.44 ms, 95th percentile 2.2 ms; one figure mean 0.96 ms. The crowd's own per-frame write for 300 figures is 0.44 ms.
- The manifest gained `gait.bagX`; palette.ts gained `EMPHASIS_TRIM_SHARE` and `scarfTone`. Nothing in the public API changed.

## Not finished
- Ghost figures show their own overlaps (an arm over the torso is paler twice). A depth pre-pass fixes it but adds a second mesh per variant, which the bake exporter in `src/scene/bake/` does not expect; left out.
- Cycles renders ran on the CPU at 48 samples to keep GPU kernel caches off C:.

## Commands (Git Bash, from E:/Ai/ainxt-research/omniflow)
- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp` first, always.
- Export: `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/figures/make_figures.py -- --export`
- Renders: same with `--sheet --samples 48 --cpu` or `--group --samples 48 --cpu` (one per run).
- Capture: `node scripts/probe-webgl.mjs "http://localhost:5273/figures-preview.html?view=close&t=1.0" cook/stills/dev/figures-rt-close.png`
- Preview flags: `view=wide|close|sheet`, `t=<s>`, `n=<count>`, `load=1`, `perf=1`, `still=1`, `ghost=1`, `focus=<variant>`, `side=<deg>`, `dist=<m>`, `row=back`.
- Frame time: `node .tmp/scratch/fig-perf.mjs 300 1` (scratch script, Playwright with the frame cap lifted, reads `window.__perf`).
- Types: `npx tsc --noEmit`
