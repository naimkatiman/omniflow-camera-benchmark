# Figures builder: progress

Wave 4 (round 4), last updated 2026-12-08 22:00. Owner: figures4. Nothing is committed; the lead commits.
`src/scene/live/crowd.ts` is mine this wave by agreement with perf4 (lead informed); its public arrays and `update()` are kept.

## Needs from others

**engine4 (`src/sim`).** Nothing open. Answers received 21:55:
- Standing distance is 0.50 m centre to centre (`MOVE.keepApartM` in `src/sim/params.ts`, was 0.44). Queue pitch stays 0.75 m along the line and 1.4 m between serpentine lanes. engine4 measures 55 to 199 pair-seconds of two stopped people under 0.50 m in a 1500 s run (was 193 to 628), most of it a browser asked to make room beside a staff post. My half step at a rack was cut from 0.15 to 0.11 m sideways so two rack neighbours (0.72 m apart) stepping towards each other stay 0.50 m apart.
- Fitting attendant post moved from (-13.2, -6.9) to (-13.9, -7.0): 1.36 m from the queue head (`FITTING_ATTENDANT_POST` in `src/sim/layout.ts`). Seen in `cook/stills/dev-figures/S04.png`: the attendant stands beside the first booth, clear of the line.
- Sign. engine4 confirmed the sign diverts 45 percent of new arrivals at the door and moves nobody already in zone A. So "people who visibly leave A along the chevrons" is not something the engine does, and I draw nothing the engine does not report. If the lead wants that movement on screen it is an engine change.

**perf4 (`src/scene/live` except my files).** Nothing open.
- Withdrawn: at 21:24 I reported the stanchion rope crossing the held queue in S07. perf4 checked the live page: the rail is straight and was never re-laid; in that one frame the figures stood fanned out across it. The frame was taken about a minute after a hot reload of the figure shader (the capture before it had no figures at all) and I cannot reproduce it. Settled state, `node .tmp/scratch/fig4/drawn-vs-engine.mjs S07 3`: 66 held people, every one drawn exactly where the engine has them, three loads out of three; the 21:29 still shows a straight rope beside a straight line.
- Left alone by both of us: if the queue is re-laid while zone D cannot be seen, the posts follow the new layout at once and held people stay where last seen. No judged shot reaches it; engine4 would decide first whether the snapshot reports the layout as last seen.

**blender4 (`src/scene/bake/exportFigures.ts`).** Nothing open. The exporter now runs the page's own figure shader, so it follows every pose and tone change by itself. The full list of changes went to blender4 at 21:20 with one correction at 21:24. Only one thing does not export: the pale edge on held figures is added in the fragment shader (`uFigRim`).

**Lead.**
- Every still is taken paused. Until now a paused store drew every walker standing (see finding 2). Stills now show walkers in mid stride; the T renders will too once blender4 re-exports.
- My `--round dev-figures` captures still overwrite `cook/stills/latest/report.json` (the script writes both).
- Figure cost was measured while other builders were capturing; two of three runs had stalls of up to 2 s. The clean run is quoted below. Re-run on a quiet machine before the perf gate is trusted.

## What changed on screen (wave 4), finding by finding

1. **Close range: done.** Heads have a flat face plane that catches the light (no features), a narrower jaw, and hair that closes in on the head at its edge with a hairline and a parting: eight cuts (short, full, crop, fringe, long, bob, bun, ponytail) plus hijab, songkok and cap. Hands are their own shape: wrist, palm, a blunt finger block curled in, a thumb. Three new bodies: a youth with a backpack, a woman in a skirt with a ponytail, a stout man. 13 meshes, 796 to 898 triangles (limit 900). 18 outfits and four hair tones, picked per person; the body is picked per person too, so two neighbours rarely match. Measured in S02, S03 and S08 (`pairs.mjs`): of 58, 37 and 69 pairs standing within 1.2 m, 0, 0 and 1 share body and outfit. Garments on racks are blender4's and read as hanging garments in the dev stills.
2. **Standing people: done, and the cause was not only the pose.** Arms now hang relaxed (elbow 9 degrees, 6 to 14 degrees out from the body, chosen per body so the hand clears the cloth), feet are set a little apart, and each person has a habit: hands folded in front, hands behind the back, phone in a queue, a garment held low at a rack. The second cause: in a paused store the crowd read "walking" off what was drawn, nothing drawn moves while paused, so within half a second every walker settled into a half-decayed stride, and browsers walking between racks got rack gestures in the aisle. A paused store is now a frozen moment: walk, pace and activity are read from the engine on a seek and held while paused (`Crowd.update(..., playing)`, same in `Staff.tsx`). Test: `src/scene/live/crowd.test.ts`.
3. **Walking: done for pace and stop; phase is random per person, not checked against neighbours.** Each person starts somewhere else in the cycle and takes steps up to 13 percent longer or shorter than the next person at the same pace, on top of different leg lengths per body, so two people side by side drift out of step within a few strides. It is a random draw: of 331 pairs within 3 m in S02, 4 start within 6 percent of a cycle and 2 percent of step length of each other. Someone the engine halts dead is drawn decelerating at 2 m/s2 over the step they trail and ends exactly at the engine's place about half a second later (test: 0.18 s before, over 0.3 s now).
4. **Zone A movement: partly.** Browsers at a rack take a half step (up to 0.11 m sideways) every 4 to 11 s (was 6 to 15) and walkers between racks are now drawn walking in stills. People leaving A for B along the chevrons: not done, the engine does not move them (see Needs from others).
5. **Queue: partly.** Each member stands up to 6 cm to one side of the line and is turned up to 0.24 rad while standing; height differs by up to 4 percent on top of the body's own; bodies and outfits differ. Spacing along the line is the engine's and stays 0.75 m; the engine now keeps standing people 0.50 m apart everywhere (was 0.44).
6. **Staff in a queue: done on the drawing side.** Staff stand with their hands behind the back, wear a white band right round the body (waist on the apron body, hem on the vest body) and a lanyard, and nobody else wears saturated blue. The attendant's post is now 1.36 m from the queue head (engine4).
7. **Held figures: done.** A held person keeps the light and dark of their own clothes (dark cloth is pulled 30 percent toward the uncertain grey, the palest 62 percent), so the crowd separates by value; a pale edge keeps one grey body apart from the next. One thin ring per person, radius 0.42 (perf4's mark, dashes close up, one ring from a distance).
8. **Half-transparent figures: done.** They were tones, not fades: a pale top at the value of the floor (S03), and 44 percent emphasis on pale cloth, which stops at pink (S05). Pale cloth now moves 86 percent toward the blocked red; slate and stone tones are darker. The red ring under someone in the walkway is full strength or absent (radius 0.46, grows into place).

## Measured (wave 4)

- Triangles: 796 to 898 per figure, `figures.glb` 372556 bytes (wave 3: 768 to 840, 270676 bytes).
- Figure cost, preview, cap lifted (`node .tmp/scratch/fig-perf.mjs 300 1`), clean run: 300 walking figures mean 2.06 ms, p95 2.9 ms, per-frame write 0.37 ms; one figure mean 1.21 ms, p95 1.3 ms. Wave 3: 1.97 ms and 3.4 ms.
- `npx tsc --noEmit`: exit 0, no output. `node scripts/gate.mjs slop`: "slop gate passed: 5 banned patterns absent, controls tripped". `npx vitest run src/scene`: "Test Files 4 passed (4), Tests 37 passed (37)".

## API changes (wave 4)

- `FigureInstance.person?: number`: a stable number per person. Looks, size, step length and start phase hang off it. `Crowd.person[s]` is a one-way hash of the engine id.
- `Crowd.update(view, uncertain, dt, timeS, rate, layout, playing = true)`.
- Manifest: `variant.arm { shoulderX, elbowX, abductDeg }`. Shader: new uniform `uSide` (vec3), `uFigRim` (fragment), `uFigGhost` is 0 or 1.
- Palette: `TONE_COUNT` 26 (cream 22, taupe 23, hairBrown 24, hairGrey 25), `hairTone(pick)`, `Outfit` has no `hair`, `GHOST_FLATTEN` 0.3, `GHOST_FLATTEN_PALE` 0.62, `GHOST_RIM` 0.1, `EMPHASIS_STRENGTH_PALE` 0.86.
- Preview flags: `y`, `tilt`, `z` (camera), 13 figures on the sheet.

## Stills and sheets (wave 4)

- `cook/stills/dev-figures/S01.png` to `S08.png`, `cook/motion/dev-figures/walk-pay.jpg`, `walk-browse.jpg`, `store-10x.jpg`.
- Preview: `.tmp/scratch/fig4/final-sheet.png` (all 13 bodies), `final-close.png`, `final-ghost.png`, `final-heads.png`.
- Crops looked at: `.tmp/scratch/fig4/s02-q.png`, `s04-q.png`, `s05-h.png`, `s07-q.png`, `s07-a.png`, `s08-a.png`, `s08-b.png`, `pay-tail.png`.

## Own review, as a strict critic

- S04 (fitting queue, close): 7 customers, 7 different silhouettes and tones, relaxed arms, staff apart at the head. Fails: two neighbours both hold a forearm forward (phone and folded hands look alike from the side); heads are still plain ovals at this size, the face plane shows only where the light hits it.
- S08 (entrance): people walk in mid stride with arms swinging. Zone A behind is mostly grey and dark tones; warm tones (tan, maroon, cream) are about one person in four.
- S02 and S05 (checkout): the line reads as separate people; at 0.75 m spacing shoulders still overlap backs from this camera. The blocked people are clearly red; four rings in a row overlap into a chain.
- S07 (outage): held people separate by value and each has a ring; the palest tops are still close to the floor value.
- walk-pay: the ripple and the stop read; one walker joins the tail without freezing. walk-browse: several people cross the aisles in every frame.

## Not done, and why

- People leaving zone A along the chevrons: the engine does not do it.
- A guarantee that no two neighbours ever share a phase: it is a random draw (numbers above). A neighbour check each frame would cost more than the fault is worth.
- Queue pitch stays 0.75 m (engine4's decision), so from the S02 camera shoulders still overlap backs.
- Faces: none, by art direction.

## Commands (Git Bash, from E:/Ai/ainxt-research/omniflow)

- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp` first, always.
- Export meshes and capture preview views: `bash .tmp/scratch/fig4/iter.sh --export "name=view=sheet&t=14"` (without `--export`: captures only).
- Triangles and body size: `python .tmp/scratch/fig4/tris.py`.
- Drawn place against the engine's in a paused shot: `node .tmp/scratch/fig4/drawn-vs-engine.mjs S07 3`.
- Neighbour variety in a shot: `node .tmp/scratch/fig4/pairs.mjs S02`. Who stands where: `node .tmp/scratch/fig3/who.mjs S04 0 0 40`.
- Captures: `node scripts/capture-stills.mjs --round dev-figures`, `node scripts/capture-motion.mjs --round dev-figures --only walk-pay,walk-browse,store-10x`.
- Gates: `npx tsc --noEmit`, `node scripts/gate.mjs slop`, `npx vitest run src/scene`.

---

# Wave 3 record (as written then; the wave 4 notes above override it where they differ)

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
