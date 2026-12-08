# Figures builder: progress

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
