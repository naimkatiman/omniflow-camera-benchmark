# Sites wave 2, parts builder: progress

Brief: `cook/briefs/sites2.md` section "parts". Contract: `cook/briefs/ui-parts-contract.md` (first line `STATUS: READY`).

## Needs from the lead
- **Concourse and console builders switch imports.** `public/model.js`, `incident.js` and `flow.js` are theirs and still hold the old arithmetic. The contract has the mapping table ("Switching over"). Until they switch, the model exists three times with equal numbers.
- **`STATE_WORD.uncertain`.** `public/model.js` says "Link lost"; the shared word is "Uncertain" (the vocabulary). Pages drop their own map.
- **World `pin()`.** The marker exposes the state colour as the custom property `--state` for the leader's end and fades while `data-travel="1"` is set on it. The world contract did not exist when I wrote mine, so my contract does not quote its `pin()` signature.
- **Totals icons at the tight grid.** The brief asks for the twin's leading icons; the twin itself hides them at 1500 px wide or less ("the narrow column fits the three names or their icons, not both"), and I follow the twin, so a 1440 px page shows names without icons. With the short fixed labels (Blocked, Wait, Served) both would fit. Your call: deleting the rule `.of-headline__label > .of-ico { display: none; }` in the tight-grid block of `omniflow.css` brings them back.
- **Published folder.** `public/shell-demo/` adds `demo.js` and 20 twin crops (332 KB) beside `shell-demo.html`. The demo page keeps wave 1's inline `<style>` block, so the demo itself does not run under the trial's policy; the parts do (proved on a separate page).
- **Follow-up, not done.** Event pins on the play bar are shapes with a `title`; inside a slider they are not read out. A hidden list of events beside the bar would fix that.

## Decisions taken (a successor should keep these)
- The twin draws a state two ways only: the small solid shape (`src/ui/widgets/glyphs.tsx` StateGlyph) on rail badges, card headers and timeline pins, and the ring of the marker pill with the place's mark in its middle. The brief's "thin ring with its centre glyph" is the marker. `stateMark(state, size)` returns the twin's shape; `{ ring: true }` the ring form; `{ word: true }` the shape with its word.
- Marker words: clear 82 % and blocked 90 % of the state colour over ink (the twin's figures). Building 60 % and spilling 77 %, one step deeper than the twin's 62 % and 80 %, which measure 4.32 and 4.33 to 1 on white (`.tmp/scratch/sites/parts/contrast.mjs`).
- `compact: true` keeps the state word (stacked under the count), because the brief requires count, limit and state at 390 px. `word: false` gives the twin's exact compare-mode pill.
- Play bar: the last axis label carries its unit; default ticks are four steps at most (0, 10, 20, 30 min on the twin's half hour); at 600 px or less the track drops under the transport when it would be under 180 px.
- Part roots set `line-height: 1.25` (the twin's), because the shell body is 1.4.
- The lane model is `laneModel` in `omniflow-ui.js`. `track().people[].ahead` is `flow.js`'s `target`.
- Twin crops for the demo are in `public/shell-demo/`, cut by `.tmp/scratch/sites/parts/crops.py` from `cook/stills/r04/`.
- `scripts/check-shell.mjs` was extended by the world builder (it already lists `omniflow-ui.js`); I did not edit it.

## Done
- [x] Read briefs, critics, shell contract, twin sources and stills.
- [x] `public/omniflow-ui.js`: icon, stateMark, marker, clock, playBar, totals, rail, stepper, optionRow, optionList, laneModel, mmss, STATES, STATE_WORD, DASH, ICON_NAMES.
- [x] `public/omniflow.css`: block "Interface parts" appended, 897 lines added, 0 removed (`git diff --numstat`).
- [x] Lane model equal to `model.js` and `flow.js` at HEAD: `laneModel: 12257 comparisons against model.js and flow.js at HEAD, all equal`.
- [x] `public/shell-demo.html` and `public/shell-demo/demo.js`: every part in every state beside twin crops; 1440, 390 and 1920 with no console error and no sideways scroll.
- [x] Compared at 1920 against the round 4 stills (`cook/sites/s02-kit/cmp-*.png`), looked at full size.
- [x] Content security policy: `csp: 76 parts mounted, updated and used; seeks reported 12; violations 0; console errors 0`.
- [x] Keyboard: `46 of 46 enabled part controls reached by Tab`, focus ring and name on each, at 1440 and 390; slider, stepper, option and rail answer keys.
- [x] `cook/briefs/ui-parts-contract.md`.
- [x] `node scripts/check-shell.mjs --write`: `check-shell: PASS, 12 files identical in 3 places`.

## Scratch (`.tmp/scratch/sites/parts/`)
`run.sh` (sets TEMP and TMP), `check-model.mjs`, `check-parts.mjs` (policy and keyboard), `shoot-demo.mjs`, `pairs.sh` (`shoot-pairs.mjs` + `compare.py`), `find-overflow.mjs`, `contrast.mjs`, `crops.py`, `icons.mjs`.
