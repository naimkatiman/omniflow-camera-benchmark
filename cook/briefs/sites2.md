# Sites wave 2: one world, from the lead, 2026-12-09 00:45

Wave 1 gave the six pages one top bar, typeface, button and switcher. Three fresh critics scored the result (`cook/critics-sites-s01.md`, read all of it): pages 6 to 8, consistency of the set 6.5, bar 9.9. All three gave the same reason. The chrome is one product; the pictures are five. Look at `cook/sites/s01/sheet-all-first-load.jpg` at full size: a white store with realistic figures (the twin), a green and terracotta toy market (concourse), a board of pawns (console), capsules on a grey grid (analysis), ghost devices on a plinth (trial), a camera still with no 3D at all (evidence). Four state icon sets, three rail vocabularies, five clocks, and two different forecasts for the same lane decision.

The user's words: "make all sync with each other", "focusing on the ui/ 3d interactive ... instead of too many readeable text", bar 9.9. Submission closes 10 December noon; the pages are live and judges open them.

`cook/briefs/sites1.md` still holds: the page table, the twin as master, tokens, type, surfaces, provenance pills, word limits (concourse 60, console 110, evidence 110, analysis 110, trial 70 and 90 in later states), the slop list, and its Rules section. Read it. What follows adds to it.

## The decision: one world, built from the twin's own source

The twin's store, its light, its materials and its figure crowd become a plain three.js module that every page loads. Nobody draws a person, a counter, a floor or a state mark by hand any more. Two shared files join the shell (byte-identical in three places, as the switcher is):

| File | What it is | Owner |
|---|---|---|
| `omniflow-world.js` (+ `figures.glb`, `figures.json`, and `vendor/three.module.js`, `vendor/three.core.js` in each place) | The twin's scene code built without React: store geometry, slab, floor, light, materials, figure crowd, props, zone frames and hatch, camera views, a way to pin interface elements to places | world |
| `omniflow-ui.js` (+ additions to `omniflow.css`) | The twin's interface parts for pages without React: state marks, marker pill, play bar, totals tiles, rail, clock, and the one lane model | parts |

### One vocabulary (fixed, do not vary per page)

- **States**: Clear, Building, Spilling, Blocked, Uncertain. One mark for each: the twin's thin ring with its centre glyph (see `src/scene/live/gaugeParts.tsx`, `src/scene/live/icons.ts`, `src/ui/`). No solid discs, octagons, triangles or diamonds of a page's own. State colours mean states and nothing else; measurement overlays (tracker dots, zone outlines on footage) use blue, ink and hatch.
- **Marker**: ring, count, limit, state word ("5 /5 Spilling"), pinned beside its place with a thin leader that runs round the model, never across a person or a counter. Every marker on every page has this form, at desktop and at 390 px.
- **People**: the twin's figures, from the world module. Staff in system blue.
- **Time**: a simulation shows elapsed time as `m:ss / m:ss` in the brand card, as the twin does. Measured data keeps its real timestamp, marked Measured. No wall clock on a simulation, no relative "−2:00 to +1:00".
- **Play bar** (bottom left card): play or pause, speed chips where more than one speed exists, reset, a track with event pins and a forecast drawn as grey dashes, the axis with its unit. The playhead never sits on an axis label.
- **Totals** (bottom right card): Blocked, Wait, then one figure of the page's own (Served, Lanes), in that order, with the twin's leading icons and info dots.
- **Rail** (left): places with state badges, one component. View and layer switches (3D or plan, zoom, layers) are a second group under a divider, all labelled the same way.
- **Top right**: at most one page action chip, the 5G chip where the page has a link to show, the switcher.
- **First load shows the moment that matters**, never an empty or solved state: the spill before the decision, the miss on the frame, a replayed session on the trial.
- **One lane model**: concourse and console show the same decision with the same default (6 arrivals) and the same forecast numbers from one module (`laneModel` in `omniflow-ui.js`, taken from the existing `public/model.js` and `incident.js`; the numbers come from that model, do not invent new ones).
- A state said twice must agree: no "Passage is clear" beside a "Blocked" header, no total that grows after the fix without saying it is a total, no crowd standing in an aisle reported clear.

## Builders

| Builder | Owns | Done when |
|---|---|---|
| world | twin repo: `src/kit/**`, `vite.kit.config.ts`, `scripts/build-kit.mjs`, `package.json` script `build:kit` only, `public/shell/omniflow-world.js`, `public/shell/figures.*`, `public/shell/vendor/**`; sites repo: copies of the same in `public/` and `live/site/`, `scripts/check-shell.mjs`; `cook/briefs/world-kit-contract.md` | see "world" below |
| parts | sites repo: `public/omniflow-ui.js`, `public/omniflow.css` (additions only), `public/shell-demo.html`; copies in `live/site/` and twin `public/shell/` via `node scripts/check-shell.mjs --write`; `cook/briefs/ui-parts-contract.md` | see "parts" below |
| concourse | sites repo: `public/index.html`, `landing.*`, `scene-tools.*`, `controls.css`, `incident.js`, `plan.js`, `world.js`, `shoppers.js`, `model.js`, new `public/concourse-scene.js`, `scripts/check-landing.cjs` | the concourse is built from the world module's parts and figures and is recognisably the same mall as the twin |
| console | sites repo: `public/console.html`, `console.css`, `console-plan.js`, `flow.js` | the console shows the concourse scene (`concourse-scene.js`) in plan, with the same people, not its own board |
| evidence | sites repo: `public/benchmark.html` (data files unchanged; you may add image files cut from the dataset) | the tracked people stand on a floor board in the twin's style with the camera drawn; the frame is an inset |
| analysis | twin repo: `public/analysis/**` (`results.json` unchanged) | the three options play out in the twin's checkout bay |
| trial | sites repo: `live/site/**` except the shared files (`worker.mjs`, `wrangler.jsonc`, the API unchanged) | a phone on a post in the twin's checkout bay sends to a supervisor screen; the first load plays the recorded session |

world and parts run first, at the same time. The five page builders start when both contracts exist.

### world

Package what the twin already draws; do not redraw it. `src/scene/build/**` (store geometry), `lighting.ts`, `materials.ts`, `FloorMaterial.ts`, `dims.ts`, `src/scene/figures/**` (the instanced figure crowd and its shader, `public/models/figures.glb`), `src/scene/live/stanchions.ts`, `floorMarks.ts`, `ribbon.ts`, `gaugeGeom.ts` and `src/sim/layout.ts` are plain three.js and TypeScript. The `.tsx` files show how they are assembled (`StoreScene.tsx`, `StoreModel.tsx`, `Studio.tsx`, `Festive.tsx`, `live/ZoneFloors.tsx`, `live/Shoppers.tsx`, `camera.ts`). Four other builders are changing `src/scene/**` and `src/ui/**` right now for round 5: import their modules, do not copy or edit them, so a rebuild of the kit picks up their work. The one edit you may make outside `src/kit/` is an optional base-address parameter in `src/scene/figures/manifest.ts`, so the crowd can load `figures.glb` from beside the module (`new URL('./figures.glb', import.meta.url)`).

- Build: a Vite library build (`vite.kit.config.ts`, entry `src/kit/index.ts`, one ES module, no React in the output, `three` and `three/examples/jsm/*` resolved so that the bare `three` import becomes `./vendor/three.module.js`, the copy the pages already ship, r187, the twin's version). `npm run build:kit` writes `public/shell/omniflow-world.js` and copies the figure files; then `node scripts/check-shell.mjs --write` (extend its file list and make it copy from the right source) puts identical copies in the sites repo `public/` and `live/site/`. No new dependency.
- What the pages need (shape it as you judge best, then write it down in `cook/briefs/world-kit-contract.md` with a working example for each call):
  - `createWorld(canvas, options)`: renderer, scene, camera, the twin's light and paper background, the slab. `options.store: true` puts the whole twin store on it; `false` gives the bare slab and floor for a page that builds its own layout from parts. A render loop that sleeps when nothing moves, resize handling, device pixel ratio capped as the twin caps it, reduced motion respected, `dispose()`.
  - Camera: named views of the twin store (overview, the checkout bay, the entrance, the walkway, plan) plus a free view by target, distance and angles; an eased `flyTo`; optional orbit by drag and pinch with the twin's limits.
  - `crowd`: the twin's figure crowd as it is (begin, write, commit), shoppers and staff.
  - Parts for layouts that are not the store: walls and floor in the twin's materials, a counter or till, a stanchion run, a lantern and its string, a sale sign or banner, a rack, a planter if the twin has one. Parts the twin does not have are built in `src/kit/` with the twin's materials and proportions.
  - Zones: a floor frame with hatch in a state colour, as the twin draws them, eased between states.
  - `pin(element, [x, y, z], options)`: keeps a page's own HTML element beside a place in the scene each frame, on the emptier side, never over a figure, with a leader line that runs round the model; hidden while the camera flies.
  - A check a page can call in tests: is WebGL available, did the first frame draw.
- Without WebGL `createWorld` must fail in a way the page can catch, so the concourse's fallback still works.
- The trial page runs under a strict content security policy (`default-src 'none'`, scripts and styles from 'self' only). The module must work there: no eval, no inline style elements, no worker from a blob. If the figure textures need `img-src blob:`, say so in the contract; the trial builder adds exactly that and nothing wider.
- Proof before you write the contract as ready: a test page of your own (in `.tmp/scratch/sites/world/`) that mounts the store at the overview view with sixty figures placed, captured at 1440x900 beside `cook/stills/r04/S01.png`. The two must read as the same building, light and people. Then a second capture of a bare slab with two counters, a stanchion run, a zone frame in Blocked and ten queueing figures with three pinned markers. Zero console errors. Put both images in `cook/sites/s02-kit/`.
- The first line of the contract is `STATUS: READY` only when all of that is true. If something is missing, the first line is `STATUS: PARTIAL` and the next lines say exactly what is missing.

### parts

The twin's interface parts as plain DOM, same pixels as the twin (compare against `src/ui/**`, `src/ui/styles/*.css`, `src/scene/live/gaugeParts.tsx`, `gaugeWrite.ts`, `icons.ts`, and the stills in `cook/stills/r04/`). Additions to `omniflow.css` only (do not change what wave 1 pages already use unless it is wrong against the twin; say so if you do), and `omniflow-ui.js` exporting small functions that return elements:

- `stateMark(state, size)`: the ring with its glyph for the five states. `marker({ count, limit, unit, state, label, compact })`: the marker pill, with an `update()`.
- `clock(elapsedS, totalS)` for the brand card; `playBar({ duration, speeds, events, forecast, unit, onSeek, onPlay, onReset })`; `totals([{ icon, label, value, unit, info }])`; `rail({ places: [{ id, icon, label, state }], tools: [...] })`; `stepper`, `optionRow` (a decision option with its bar drawn to scale, saving and "Recommended") as the twin's decision card has them.
- `laneModel`: the one lane decision model for concourse and console, moved from `public/model.js` and `incident.js` without changing its numbers; default arrivals 6. Print a table of its outputs for arrivals 3, 6 and 12 in the contract so both page builders can check their screens against it.
- Keyboard and names: every control reachable, visible focus ring, accessible name, as wave 1.
- `public/shell-demo.html` shows every part in every state at 1440 and 390, beside a crop of the twin for comparison. Screenshots in `cook/sites/s02-kit/`.
- `cook/briefs/ui-parts-contract.md`: first line `STATUS: READY`, then each function with a copyable example. Works under the trial's content security policy (no inline styles written as style attributes by string; set styles through the CSSOM or classes).

### All page builders

Read your section of `cook/critics-sites-s01.md` (three critics) and the "Defects seen at full size" for your page in the verifier's list at the bottom of this file. Every gap and defect there is yours: fix it, or say in your report why not. Then:

- Mount the world module and the parts; delete your page's own people, counters, state icons, marker pills, play bar and totals code in the same pass. Dead code goes.
- Keep every behaviour the page had after wave 1 and its existing tests (`check-landing.cjs`, `live/relay.test.mjs`). Update a test only where a selector moved; never weaken an assertion.
- Fill the canvas: no dead band, no empty column. If a card has nothing to say in a state, it is not shown in that state.
- 390 px: the stage is full-bleed with the decision or result in a bottom sheet (the concourse pattern), the play control is there from first load, markers keep count, limit and state.
- Words stay inside the limits. Sentences become a mark and a number.
- Your page's 3D responds: drag to orbit within limits, the rail flies the camera, a marker click focuses its place.

### concourse
The layout stays (stalls, two tills, the walkway, the entrance; the user approved keeping this scene), rebuilt in `concourse-scene.js` from the world module: the twin's slab, floor and light; stalls as white structures with awnings in the twin's festive tokens (the maroon and gold of its sale banner and lanterns), not forest green and terracotta; the twin's counters, stanchions, lanterns; the twin's figures, enough of them that the spill reads as a crowd, the queue physically across the walkway on the red hatch. `concourse-scene.js` exports the scene so the console can show the same place in plan; agree nothing with the console builder, write its interface at the top of the file. The plan view is that same model seen from above, not a separate drawing. "Enter the store" still leads to https://omniflow.m-naim.workers.dev/ after the lane decision. The no-WebGL fallback still passes `check-landing.cjs`.

### console
The board is `concourse-scene.js` in plan (tilted as now if that reads better), with the same people. Starts when `public/concourse-scene.js` exists with its interface comment; until then do the interface work (parts, one vocabulary, layout). Open on the checkout rush with the forecast filled in, not on calm with skeleton rows. Compare keeps the layout and the totals and gives each board half the stage. The clock and the data agree in every state (12:03 against a 12:02 sample was a defect; with elapsed time this goes away, check it does). The primary action sits where the concourse has it.

### evidence
A floor board in the twin's style is the stage: the corridor of the clip as a slab, the left and right zones as floor frames, each tracked person as a twin figure at its measured floor position for the current frame (positions from the CSV files already loaded; the anchors file gives the floor mapping), the reviewed count against the tracker count as two markers, the camera drawn with its view cone. The footage frame is an inset screen that follows the play bar, shown at native scale. Find or cut clean frames: the hero is cropped from `occupancy-review.jpg`, which has annotations baked in, so layers cannot switch off. If no clean frame exists in the repo or its history, keep the annotated image in the inset and draw no second set of the same marks over it. The headline is the finding (exact in 8 of 16, under 2, over 6), large. Overlay colours follow the vocabulary. Track badges read T2, not 2. One export control instead of five links. On a phone the result is on the first screen.

### analysis
The stage is the twin's checkout bay from the world module (counters 1 to 3, stanchions, staff in blue, the twin's figures in the queue, the walkway beside it). Open on two counters with the spill visible; choosing an option plays it out on the floor with the shared play bar, and the picture agrees with the numbers at every moment (no crowd in an aisle reported clear). Lead with one plain result from `results.json`; the demand recipe goes behind the info button. One bar per metric with the chosen option in blue. A left rail holds the scenario and the 3D or plan switch.

### trial
The stage is the twin's checkout bay: a phone on a post at the counters (the sender), a link drawn as an arc with a packet travelling on it and the round-trip time riding on the arc, a supervisor screen at the other end showing the same bay in small. First load plays `replay.json` so the scene is alive before a session exists; the bar says Replay then, and Measured only once real samples arrive (the critics caught "Measured" over a replay). Only the zone in a state takes its colour. Sentences become state chips; the network chips collapse behind one Measured chip. Actions that do not apply are hidden, not disabled. The bottom strip is never an empty card. Charts scale to the session length and label their axis. The alert card is the width of its column and its shadow is not cut. The policy widens by `img-src blob:` only if the world contract says it must. `node --test live/relay.test.mjs` passes; `worker.mjs` is not edited.

## Rules (additions to sites1.md)
- The only build step is `npm run build:kit` in the twin repo. Pages stay plain files.
- Ports for previews: world 5331, parts 5332, concourse 5333, console 5334, evidence 5335, analysis 5336 (`--directory E:/Ai/ainxt-research/omniflow/public`), trial `wrangler dev --port 5337` in `live/`. Stop your server before you report and check the port is free.
- Do not touch `E:/Ai/ainxt-research/omniflow-live` or `E:/Ai/ainxt-research/omniflow-sites-live` (the lead's clean checkouts), the dev server on 5273, or anything on drive C or D.
- Headless Chrome here renders with SwiftShader: slow, so judge motion by frames, not by wall clock, and give page loads time.
- Progress file after each increment: `cook/briefs/progress-sites2-<you>.md` in the twin repo.
- Do not commit, push or publish.

## Report (your final message)
What changed for someone looking at the page; each critic gap and defect for your page as done, partly, or not done and why; the commands you ran with their output lines (word counts, errors, tests); paths of your screenshots; anything you need from the lead.

## Verifier's defect list from wave 1 (by page)

Concourse
- The timeline knob covers the last digit of "+1:00" (lane 2, phone); on desktop it touches the label.
- Plan view on a phone: the "1 Blocked" marker sits on the plan's frame corner; the till numerals are tiny.
- First load, desktop: the forecast column header reads only "Blocked"; "next 60 s" is hidden at 1440.
- After lane 2: the tile "Blocked 1:15" beside "The passage is clear", nothing says it is a total.
- At 390 px the timeline is hidden before the lane choice, so the rush cannot be played; the four place buttons in the rail are hidden too.

Console
- The blocked pin and the lane-opened pin overlap on the chart at 12:02.
- The "Compare on the plan" tooltip covers "11 waiting" (a hover state left open).
- In compare, "Open lane 2" overlaps the corner of the second board, and an empty band of about 160 px sits above the dock.
- The playhead knob touches the "12:03" and "12:01" axis labels.
- "One lane" and "Two lanes" in soft grey over the hatch look low in contrast.
- "Open lane 2" appears 115 ms after pressing Checkout rush, before the spill is drawn.
- Playback at 1440 in software rendering took 16 s for a 6 s minute (4 fps): keep the scene light.

Evidence
- The layers do not switch fully off (annotations baked into the image).
- A 240 px empty gap in the right column between the frame card and the tiles.

Analysis
- On a phone the "Queue 1.3/8" marker covers counter 3 and its cashier.
- The walkers stand in one interpenetrating clump with the "0 Clear" marker on their heads; the "Aisle" floor label is nearly invisible.

Trial
- The alert card's shadow is cut in a straight line, leaving a faint rectangle behind the right column.
- The red alert card is 2 px wider on each side than its neighbours.
- The dock readings card does not line up with the right column and changes width with its content.
- The dock is an empty white card with only "Results CSV" until the first sample.
- Tile units "s" and "ms" are about 9 to 10 px.
- On a phone the bench is cut by both viewport edges; the "Sender This device" pill starts at x=8 and "Supervisor This device" ends at x=382, inside the 16 px margin; "New session" is at the page bottom for the sender and at the top for the supervisor.
- Screens with samples show the local network operator's name and number, fetched during the session. Collapse behind the Measured chip, and do not show it in the replay.
