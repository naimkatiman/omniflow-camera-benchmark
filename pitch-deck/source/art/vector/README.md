# Vector art (VectorCraft)

Every file in `public/art/` is authored through VectorCraft's command API: `build.mjs` has one function per asset that emits VectorCraft commands, `vc-build.mjs` runs them through `vectorcraft-cli run` (0.25.3, headless, no window) and the engine writes the SVG. Nothing in `public/art/` is hand-written SVG.

## Rebuild and check

PowerShell or Git Bash, from `E:\Ai\ainxt-research\omniflow-deck`, with `TEMP` and `TMP` set to `E:\Ai\ainxt-research\omniflow-deck\.tmp`:

```sh
node art/vector/build.mjs                    # all 28 assets + public/art/manifest.json (about 4 s)
node art/vector/build.mjs icon-tryon loop    # only these; the manifest is rebuilt from all files
node art/vector/check.mjs                    # headless Chrome: contact sheet, part lookup, draw-on
```

`vc-build.mjs` sets `VECTORCRAFT_NO_PREFS=1`, `SOURCE_DATE_EPOCH` and `VECTORCRAFT_CONFIG_DIR=art/vector/out/vc-config`; on first run it copies `tools/effectcraft-work/fonts/plus-jakarta-sans/PlusJakartaSans[wght].ttf` into that folder's `Fonts/` so the zone letters outline in the deck typeface. The command list of every asset is kept in `out/steps/<name>.steps.json` and replays with `vectorcraft-cli run --commands <file>`.

`build.mjs` fails (exit 1) if any SVG has a `<text>` element, a gradient or a repeated id. `check.mjs` fails if a manifest part cannot be found by `querySelector('[data-name="…"]')` with all 28 files inlined in one page, or if an id repeats across that page. It closes its browser before it exits.

Outputs of `check.mjs`: `out/contact-sheet.png` (everything at 96 px on paper, icons also at 20 px, plans large, the fitting plan switched through slide 5's three room states), `out/contact-icons.png` (the icon grid alone), `out/draw-on.png` (mark segments and loop arcs at dash offset 1, 0.5, 0).

## Family

Tokens at the top of `build.mjs`: the identity's colours only; icons on a 24 px grid with 1.75 px round-capped, round-joined ink strokes and no fill; system blue only where the system acts (the counter's beam, the heatmap core, the room sensor point, the receipt's data line, the demand peak, `tick`, the loop arcs, the fitting attendant, the room "check" flag). State badges are solid shapes in the state colour with a white glyph, a different silhouette each: clear circle with tick, building triangle with bar, spilling box with an arrow running out, blocked octagon with bar, uncertain hatched circle with a question mark.

## Using the files in the deck

- Export settings: `objectIds: "unique"` (every id carries a per-file prefix) and `responsive` (no width or height on the root). Select parts by `[data-name="…"]`, never by id or tag (a straight path exports as `<line>` or `<polyline>`, a circle as `<circle>`).
- When inlining, strip the `<?xml …?>` line and, if hover tooltips are unwanted, the `<title>`.
- Draw-on: set `pathLength="1"` on the stroke, then `stroke-dasharray: 1 1.01` and animate `stroke-dashoffset` from 1 to 0. Use a gap a little longer than 1: with `1 1` a sliver shows at offset 1. Arrowheads (`arc-N-head`, `arrow-head`, `entrance-head` …) are separate paths: fade or draw them after their shaft.
- `mark.svg`: viewBox 32, the product favicon redrawn. `tile`, then `ring` holding `seg-1` to `seg-5` (each 8.2 long, butt caps; `seg-5` at 42 % opacity).
- `loop.svg`: viewBox 900, ring centre (450, 450), radius 360, `node-1` at 12 o'clock and the rest clockwise every 72 degrees (`data-step` 0 to 4). `arc-N` runs from node N to node N+1 (arc-5 back to node 1); `arc-N-head` is its arrowhead; `arc-N-group` holds both. `ring` is the faint full track the pulse can ride. The centre is empty for the store.
- `fitting-plan.svg`: viewBox 808 x 290, 60 px per metre from the product plan. `room-1` (west) to `room-8`, each with four layers `[data-state="occupied|unknown|check|free"]` plus `walls`. The file shows slide 5 step 0 (rooms 3 and 6 unknown, the rest occupied); the other layers carry `opacity="0"`. To show a state set opacity 1 on that layer and 0 on the other three (CSS beats the attribute). Do not use `display` or `visibility` in the build: the engine drops hidden objects from the export. Also `queue-1` (head, west) to `queue-10`, `attendant`, `lane`, `display`. No camera symbol anywhere.
  - occupied: curtain closed, ink lamp. unknown: hatched room, curtain half drawn, hollow grey lamp. check: dashed blue outline in the room, blue target lamp. free: curtain open, green tick, green lamp.
- `zone-map.svg`: viewBox 960 x 660, 30 px per metre, store corner (x -15, z -10) at (30, 30). `zone-a` to `zone-d` (the zone rectangles, `data-zone`), `letter-a` to `letter-d` (outlined), `walkway`, `racks` (`rack-a1` … `rack-b5`, 13), `fitting-rooms` (`room-1` … `room-8`), `counters` (`counter-1` … `counter-3`), `walls`, `entrance`, `exit`, `floor`.
- `phone.svg`: viewBox 360 x 720, `screen` is the empty white area at (16, 16), 328 x 688, radius 43; `island`, `body`, `button-*`.
- `public/art/manifest.json`: per file the viewBox and every named part, plus the extra numbers above.

## Engine facts found here (not in research/vectorcraft.md)

- `object.setProps {visible: false}` objects are left out of the SVG export entirely.
- `object.setProps {opacity}` is a percentage: 42 means 0.42.
- Plus Jakarta Sans is not bundled. With `VECTORCRAFT_CONFIG_DIR` pointing at a folder whose `Fonts/` holds the TTF, `text.fontList` lists it (ExtraLight to ExtraBold) even with `VECTORCRAFT_NO_PREFS=1`.
- `text.create` then `type.createOutlines` then `object.setBounds {x, y, reference: 4}` centres an outlined letter on a point.
- SVG `A` arcs in `path.create {d}` are converted to cubic curves; `getTotalLength()` of a mark segment is 8.2, the favicon's dash length.
