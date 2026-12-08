# Progress: sites wave 1, evidence builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Owned file: `E:/Ai/ainxt-research/omniflow-sites/public/benchmark.html` (styles and script are inline, data files untouched). Preview port 5314. Scratch: `.tmp/scratch/sites/evidence/`.

Status: all five increments done. Nothing committed, pushed or published.

## Needs from the lead
- Shell components this page had to build itself as `ev-` copies of the twin's values (`src/ui/styles/chrome.css`): the left rail, the switch, the round play button, the timeline playhead, and a tile that is a button. If the shell gains them, this page should take them from there.
- Load flash, shell level: Chrome can style a page once before `omniflow.css` arrives when the page has its own inline style block, and then `of-iconbtn` fades from the browser's default link blue and button grey (its 160 ms colour transition). Measured here: link colour `rgb(0, 0, 238)` at DOMContentLoaded, `rgb(38, 42, 186)` on the first frame. Guarded in this page with `.ev[data-state='loading'] :is(a, button) { transition: none; }`. `shell-demo.html` does not show it. Other pages with a large inline style block may.
- `data-tip` tooltips stay open after a tap on a touch screen. Guarded in this page with `@media (hover: none)`. A shell fix would cover every page.
- Two constants are not in the data files: the floor polygon `AREA = [[83,32],[159,32],[290,252],[98,252]]` (from the benchmark README) and the review sheet geometry (4 columns, cell origin `x = col * 384`, `y = 83 + row * 314`, measured from `occupancy-review.jpg`). If either file changes, these two constants must follow. Putting the polygon in `results.json` would remove the first.
- The 16 stills are crops of the review sheet and carry its own thin marks (green dots, orange ring, yellow outline, blue line). They show when the layers are switched off. Clean frames would need the raw clip frames, which are not in this repo. The method sheet says so.
- The right column is 344 px on the tight grid, against the twin's 324 px, because "Adjacent dark silhouette" plus its tag does not fit in 324.
- `shell-demo.html` stays or goes: the lead's decision.

## Design, decided before writing markup
- Same composition as the twin at 1440 by 900: brand card top left, switcher top right, a layer rail at the left edge, the object in the centre (here the camera frame), one reading card in the right column, the timeline along the bottom and the headline tiles bottom right.
- The picture is one SVG with `viewBox="0 0 384 288"`, the clip's own pixel grid. The still is a crop of `occupancy-review.jpg` (cell origin `x = col * 384`, `y = 83 + row * 314`, measured with `sheet.py`), and every overlay is drawn in the same coordinates, so they line up at any width.
- Two-colour grammar instead of state colours: ink disc is a reviewed person, blue ring is a tracker anchor, grey hatch is the uncertain silhouette. Green, amber and red stay reserved for crowd state.
- Data facts checked with `probe.mjs`: exact 8, under 2, over 6 of 16 without the silhouette; 6, 10, 0 with it. Track 1 ends at frame 91 and track 4 starts at 104, which is the miss at frame 100. Track 6 starts at 243 on the silhouette.
- The 16 stills carry the review sheet's own thin marks (green dots, orange ring, yellow outline, blue line). They cannot be removed without retouching evidence, so the layers are drawn to cover them when on.

## Increments
1. Structure and shell: done. Top bar untouched except the page name, now the `h1`.
2. Centrepiece (picture, layers, timeline chart): done.
3. States (loading, error, silhouette on, zoom, play, every frame, hover links, method sheet, reduced motion, hash): done, all checked by `shots.mjs`.
4. Phone width: done. 390 and 320 pass the clipping check; lighter strokes when the picture is 560 px wide or less; rows wrap under 360 px.
5. Strict review against `cook/stills/r03/S01.png` and `S02.png`, fix pass: done. Fixed in this pass: the load colour flash, entrance of the cards at ready, dimming of non-hovered marks, disabled button styles, small-view stroke weights.

## Last check run (r10)
- `node .tmp/scratch/sites/evidence/shots.mjs .tmp/scratch/sites/evidence/r10`: words 79 at 1440, 1920, 1024, 820 and 76 at 1280, 390, 320 (limit 110); tiles 8 2 6 2, then 6 10 0 2 with the silhouette; 26 named tab stops; "all checks passed".
- `node .tmp/scratch/shoot-sites.mjs .tmp/scratch/sites/evidence/after evidence=http://127.0.0.1:5314/benchmark.html`: words 79 desktop, 76 phone, no error lines.
- `node .tmp/scratch/sites/evidence/contrast.mjs`: lowest text contrast 4.72, none below 4.5.

## Left open
- The chart's count scale is short on very wide screens (one person is about 10 px at 1920). Readable, but a taller dock would help; it would take height from the picture.
- Safari and Firefox not run (Chrome only on this host). The page uses `@property`, container queries and the popover attribute.

## How to continue
- Preview: `python -I -m http.server 5314 --bind 127.0.0.1 --directory public` from the sites worktree.
- Checks: `node .tmp/scratch/sites/evidence/shots.mjs <outDir>` from the twin repo. It takes every size and state, counts words, recounts every frame, walks the keyboard, and exits 1 on any console error, failed request, clipped or overlapping card. `detail.mjs <outDir> "#frame=N"` takes 2x close-ups. `contrast.mjs` checks text contrast. `debug.mjs <page> <selector>` samples a colour on the first frames.
- Latest screenshots: `.tmp/scratch/sites/evidence/r10/` and `after/`. Before: `.tmp/scratch/sites/evidence/before/`.
- Things learnt the hard way: a `focus` listener on an SVG `g` makes it a tab stop in Chrome (marks take the pointer only, rows take the keyboard); a mark must never fade, because the review sheet's own green dot is under it.
