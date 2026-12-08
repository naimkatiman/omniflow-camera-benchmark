# Progress: sites wave 1, analysis builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Page: `public/analysis/` in the twin repo. Preview: `python -I -m http.server 5315 --bind 127.0.0.1 --directory E:/Ai/ainxt-research/omniflow/public`, then `http://127.0.0.1:5315/analysis/`. Scratch: `.tmp/scratch/sites/analysis/`.

## Needs from the lead
- Shell has no switch, no option row, no count ring and no scene call-out tag. This page carries local copies under `an-` names with the twin's values (`style.css`, `parts.js`). If the shell gains them, swap the local ones out.
- `<omniflow-switch>` renders nothing without JavaScript, so a no-script visitor has no link back to the other pages. A plain `<a>` fallback inside the element would fix it for all four sites.
- A `data-tip` tooltip stays visible while the pointer rests on a button whose sheet is open. Fixed here with a page rule (`body:has(.an-sheet:popover-open) [data-tip]::after`); the shell could carry it.
- `results.json` says "The camera recorded 1 crossings in the selected direction" (the `method` string of both cases). The page prints it verbatim in the method sheet. The grammar fix belongs in `scripts/retail_analysis/build.py`, not here.
- Stray files `0` and `0.5` sit at the twin repo root. Not mine, not touched.
- The evidence page had not been rebuilt when I checked, so the "same tiles and charts grammar" is aligned to the shell tiles and the twin's option rows. Worth one side-by-side look once the evidence builder lands.
- Tablet layout puts the camera card before the results card visually (left column); DOM and tab order keep results first.

## Done
1. Structure and shell: shared top bar, page name as the `h1`, Simulation pill, Results chip, shared switcher. Cards on the twin grid: inputs (left), interventions (right), results and camera sample (bottom).
2. Centrepiece: a 3D checkout stage on a 2D canvas, no dependency (`stage.js`). Counters, waiting places, queue figures, hatched aisle footprint to scale, clear width dimension line, 24 walkers at the mean speed. Drag or arrow keys rotate, 3D and Plan views, Replay. Call-out tags with leaders as on the twin.
3. Every state: two demand cases, cashier and space switches, each option viewed, loading, load failure (Reload and Results JSON), four info sheets, reduced motion, no script, `/analysis/` and `/analysis/index.html`.
4. Widths: 1920, 1440, 1280x720 (floating cards over the scene, no page scroll), 900 (two columns), 390, 360 and 320 (one column).
5. Strict review against `cook/stills/r03/S01.png` and `S02.png` and fix pass: status card centred on the page, loading spinner inline, no-script message replaces the spinner, tablet columns balanced, camera sources wrap as a group, sticky first table column on phones, box shadows for counters and fittings, floor lettering clear of the arrows.

## Last check output (2026-12-08)
- `node .tmp/scratch/sites/analysis/shoot.mjs .tmp/scratch/sites/analysis/shots`: every size `words=102 ... errors=0`; states 101 to 105 words; error state `words=25` with only the forced 404; loading `words=8`; noscript `words=16`.
- `node .tmp/scratch/sites/analysis/contrast.mjs`: lowest ratio 4.63, `below 4.5: 0` in every state and sheet.
- `node .tmp/scratch/sites/analysis/clip.mjs`: 390, 360 and 320 wide, `scrollWidth` equals the viewport, `errors=0`; the one "truncated" hit is the shell's visually hidden chip label.
- `node .tmp/scratch/sites/analysis/fps.mjs`: 16.7 ms median frame at 1440 1x, 1440 2x and 390 3x. The 100 ms figure in `shoot.mjs perf` comes from its software GL flags.
- `git diff -- public/analysis/results.json`: empty.

## How to continue
- Files: `public/analysis/index.html`, `style.css`, `analysis.js` (data to DOM), `parts.js` (icons, ring, radios), `stage.js` (the scene). `results.json` untouched.
- Start the preview with the command at the top, run the four scripts above from the twin repo root with `TEMP` and `TMP` set to `.tmp`.
- Screenshots: before in `.tmp/scratch/sites/analysis/before/`, after in `.tmp/scratch/sites/analysis/shots/`.
- Nothing committed, nothing published.
