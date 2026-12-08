# scene5 progress (light, surfaces, props)

## Needs from others

**overlay5, `src/scene/live/Checkout.tsx` (lane lamps, brief item 1, not mine to edit).** The open lamp is a flat white
disc because its emissive is `C.card` at level 1 over an `inkSoft` body: it clips to white with no shading. Wanted:
a lit white globe. In the frame loop replace the lines that set the lamp with

```ts
const body = state === 'open' ? LIT.white : state === 'opening' ? LIT.system : LIT.inkSoft
lamp.mesh.material.color.lerp(body, k)
const level = state === 'open' ? 0.18 : state === 'opening' ? 0.35 * pulse : 0
lamp.glow.lerp(state === 'opening' ? C.system : C.card, k)
lamp.level += (level - lamp.level) * k
lamp.mesh.material.emissive.copy(lamp.glow).multiplyScalar(lamp.level)
```

(`LIT.white` or whatever shared.ts calls the lit model white.) The key light then models the sphere (bright side,
shaded side, shadow on the counter) as in the T renders, where the lamp is a shaded ball because the export carries no
emissive. If a glow is preferred, it needs a halo sprite (additive disc, about 2.2 lamp radii, alpha 0.25 to 0), never
the bare disc. Set `castShadow` on the lamp mesh either way.

**overlay5, `src/scene/live/SaleSign.tsx` and other live props in festive colours.** In the uncertain state my props
lose colour through `festiveLook` (materials.ts). Live props that paint maroon or gold should call
`withFestiveSaturation(material)` or they stay the loudest things in S07 (the Sale stand board still is).

**ui5.** The 3D "Baseline" and "OmniFlow" plaques are gone from the model (StoreModel no longer takes `label`); your
flat labels are in and read well in my S06 capture. No `progress-ui5.md` existed when I rendered the T targets
(00:52, 9 Dec) and `camera.ts` was still modified, so the targets are on the cameras as they stood then. If a camera
moves after that, the lead re-runs the two commands under "T renders" below.

**lead.**
- `src/scene/dims.ts` (nobody's) `FESTIVE`: motion5 reports the north-east lantern post (6.6, 5.28) stands on the
  queue's south rope and asks for `x0: -4.4, x1: 4.4` or `zNorth: 5.75`. I agree with `x1: 4.4, x0: -4.4` (keeps the
  lantern run clear of the checkout zone, also takes the post out of S02's subject). It is dims.ts so I did not do it.
  After that edit the bake is stale (post feet are baked geometry): run `node scripts/blender-bake.mjs` (11 min),
  then `node scripts/blender-bake.mjs --check`.
- `src/scene/dims.ts` `COMPARE_HALF_GAP` + 0.45 would take the baseline east wall's cast shadow off the gutter in S06
  (see item 6).
- `docs/ART_DIRECTION.md` still describes painted zone letters on the floor and the 3D plaques: both are removed.
- `src/kit/store.ts` line 176 still paints zone letters on the kit's floor; `src/kit/parts.ts` line 463 still builds the
  wall cap as an ink box (dashes). Kit's files.
- Two empty files named `0` and `0.5` sit in the repo root (dated 8 Dec, before this wave): not mine, left alone.
- `scripts/capture-stills.mjs --round dev-scene5` also rewrites `cook/stills/latest/report.json`. I ran it once.
- Exports changed: `floorLetterPaint` and `printInkOnTop` removed from materials.ts (letters and plaques gone, no
  users left); `StoreModelProps.label` removed; `StoreGeometry.lines` added; `StoreGeometry.fine` carries attribute
  `aEnd`; `Batches.lines` added; `buildFixtures(b, fine, lines?)` third argument optional; new `capLine` in
  build/shell.ts, `closedLaneGeometry` in build/closedLane.ts, `createFrameLook` / `FrameLook` / `followFestiveLook`
  in materials.ts, `hairlineMaterial` / `followViewport` / `LineBatch` in build/hairlines.ts. Nothing renamed.

**kit.** Draw `geo.lines` with `hairlineMaterial` and call `followViewport(mesh)` (build/hairlines.ts), or the wall-top
lines and lantern cords are missing in kit scenes. `geo.fine` works as before (`aEnd` is an extra attribute).

## State by brief item

1. Lamps: not mine. Request above. Not done.
2. Wall-top, cubicle-top and feature-wall ink lines are screen-space hairlines (build/hairlines.ts): never drawn
   narrower than 1.24 px, feathered, and they give up opacity with distance instead of breaking into dashes. The wall
   top stays white either side of the line, so the near wall shows its thickness. Done.
3. Light. Ground bounce 0.9 to 1.5 of paper and warm (upright whites were 10 to 20 levels under the T renders);
   occlusion tinted warm; deeper shade where an upright face is shut in (cubicles, shelves); contact share 0.4 to 0.5.
   Heat glow alpha up 35 to 40% per band and its core a shade deeper. Done; figures' own contact shadows are not mine.
4. Festive. Lantern silk is wine (maroon + 6% system + 14% ink), not near blocked red. Goal frames ghost to 20% when
   the camera is closer than 62 to 80 px per metre at that frame, each end on its own, eased (S02, S04, S08; solid in
   S01, S03, S05, S06, S07). Cords are one continuous hairline thread. In the uncertain state stock, trims, banner,
   lanterns and thresholds keep 36% of paint saturation. Done.
5. Floor letters removed. Done.
6. Plaques removed. Done. Seam: partly. What reads as a seam is the baseline east wall's cast shadow on its own slab
   lip (page 171 to 200, T 211) and the slab's shade on the table in the 1.1 m gutter. The table shade there is
   lighter again than my first pass; the cast shadow is the key light and stays. A wider gutter is the clean fix
   (lead note).
7. Closed counter: ink belt barrier on the shopper side and a stone dust hood over the till, on every counter whose
   state is `closed`; they sink away as the counter starts opening (StoreModel `ClosedLanes`, build/closedLane.ts).
   Done.
8. Cubicles: stone wainscot behind the bench, folded returns, a second hung piece, spare hangers by the door, a
   basket, varying room to room; interiors shade deeper. Curtain folds are overlay5's and are in. Face-out garments on
   the feature wall are cut 2.1 times thicker and spaced to match. Done.
9. Slab: the table shade round the slab is two-part (tight core 0.16 m, skirt 1.1 m), 0.36 deep, warm. Done.
10. Bake redone for the new geometry (`bake gate passed`). T renders: see below.

## T renders

```
node .tmp/scratch/bl4-live-shot.mjs S01      (one per shot, S01 to S08: exports the live engine moment)
node scripts/blender-targets.mjs --reuse     (renders cook/refs/T01..T08 from those exports)
```

Wrapped in `.tmp/scratch/sc5/targets.sh`. Run with nobody saving files under src/ (the export page reloads on a save).
