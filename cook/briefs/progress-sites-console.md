# Progress: sites wave 1, console builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Status: all five increments done and verified, 2026-12-08. Not committed, not pushed, not published.

## Needs from the lead
- Two new files ship with the page and must be deployed with it: `public/console.css` and `public/console-plan.js`. `console.html` loads `omniflow.css`, `console.css`, `omniflow-switch.js` and `flow.js`; `flow.js` is now an ES module that imports `console-plan.js`. Nothing else in the repo loads `flow.js`.
- `scripts/check-landing.cjs` (not mine) clicks `#rush`, then `#respond`, then reads `#lanes-count` with no wait. That path is covered by my own check and passes (the tile now reads 2 the moment lane 2 is confirmed). I did not run the landing check itself because it belongs to the concourse builder and writes its own screenshots.
- Components the shell does not have, built in `console.css` with a `cx-` prefix. Worth lifting into the shell if another page needs them: zone rail with state dots, count-over-capacity ring badge with a leader line, option row with segmented prediction bars, timeline (play, clock, chapter tabs, stepped chart, scrubber), switch, headline disc.
- One shell override in the page stylesheet: `body.console > .of-topbar--float { position: static }` in the stacked (phone) layout, so the top bar scrolls with the page instead of covering the model.
- Removed from the page: the footer and the cross-page text links to the benchmark and analysis (the switcher is the navigation now). The AI NXT and U Mobile links moved into the About sheet. The live uplink trial link is an icon button in the 5G card.
- Behaviour added beyond the old page, all from the same model: the response minute is shown as a forecast (both lanes) as soon as the rush is on, each chapter replays at 10 simulated seconds per real second, the timeline can be scrubbed, and a shift-log row jumps to its minute.
- Accepted limit: in compare mode at 1440 px the two models are each about half the single model's size, because the pair is limited by width. At 1920 px they read well.
- Under about 720 px of window height the shift log runs past the column and fades out; the column scrolls (wheel or keyboard focus). Everything else stays in view down to 1366x650.

## Plan
The page becomes the twin's layout: a full-bleed scale model of the concourse drawn in SVG (orthographic camera, drag to turn, plan and tilt views), with floating cards on the twin's grid.

1. Structure and shell: `console.html` rewritten on the shell, own styles in `console.css` (new file), `flow.js` becomes an ES module, the model renderer in `console-plan.js` (new file). Done.
2. Centrepiece: the maquette (floor, zones, tills, stanchions, pawns, hatch), zone badges and the lane 2 decision anchored on the plan. Done.
3. States: ordinary flow, rush replay, spill, lane 2 open, uplink interrupted, compare one lane or two. Done.
4. Phone width. Done.
5. Review against `cook/stills/r03/S01.png` and `S02.png`, fix pass. Done, four rounds.

## Kept from the old page (ids the landing check uses)
`#observe`, `#rush`, `#respond`, `#lanes-count` (text is the bare number), `#demand`, `#link-toggle`.

## Evidence
- Model parity with the old page's function: `node .tmp/scratch/sites/console/model-test.mjs` prints `model ok: 7828 checks, peak line 21`.
- Behaviour, keyboard, focus ring, target size and contrast: `node .tmp/scratch/sites/console/interact.mjs` prints 55 `ok` lines and `all checks passed`.
- Official count: `console desktop: "Console | OmniFlow" words=95 scroll=1440x900`, `console phone: ... words=85 scroll=390x1295`. Limit is 110.
- Every state at 1440x900 and 390x844 with no error lines: `.tmp/scratch/sites/console/shots/`.
- One script runs all of it: `bash .tmp/scratch/sites/console/final.sh`.

## Log
- 21:20 read the brief, the contract, the shell, the twin's art direction and chrome styles. Design decided, see Plan.
- Increment 1: page rewritten on the shell, model moved into an ES module with a per-second record and a person schedule; parity test written.
- Increment 2: SVG maquette with its own camera, pawns on amber discs in the queue zone, red hatch in the passage, badges with leaders, the lane 2 button pinned to till 2.
- Increment 3: all six states plus forecast, plan view, zone zoom, heavy arrivals and the About sheet.
- Increment 4: stacked layout for phones; badges shrink to glyph and number, the lane button sits under the model.
- Increment 5, round 1: entrance pawn read as a fourth passage pawn, sensor read as a flag, planter under the lane button, chart too flat. Fixed.
- Round 2: headline disc colour disagreed with the headline, two-line hints made the card jump, selection outline replaced the state colour, compare captions far from their models. Fixed.
- Round 3: chart and log showed a minute before it had played. Now both grow with the playhead.
- Round 4: `.cx button { font: inherit }` was overriding every single-class font size (chapter tabs were 15 px beside a 12 px one); the lane tile read 1 for a tenth of a second after confirming lane 2; the shift log ran under the tiles card at 768 px height; forecast dashes stayed on the chart while the uplink was interrupted; the arrivals slider was 20 px tall; threshold labels overlapped on a tall chart scale. All fixed and re-shot.
