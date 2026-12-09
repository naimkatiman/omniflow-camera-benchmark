# Progress: dashboard (brief: cook/briefs/dashboard.md)

## Needs from the lead

None yet.

## Increment 1: recorder and data (done)

- `scripts/record-surge.mjs`: the 11:59 draft, finished. Loads `/src/sim/index.ts`, `layout.ts`, `params.ts` and `/src/ui/lib/copy.ts` through Vite `ssrLoadModule` (no new dependency, engine unchanged). Seed 7 is recorded twice (`runComparison` and a 10 s sampled run of each arm) and the two must agree bit for bit, so the walkway-so-far series is the engine's own `walkway.blockedS`. Added the engine's `series.blocked` per arm; the outcome of an action is now taken whenever the engine filled `Incident.outcome` (with `followWord`), null otherwise.
- `public/dashboard/surge.json`, 14 609 bytes, no timestamp.
- `node scripts/record-surge.mjs --check public/dashboard/surge.json`:
  `check: public/dashboard/surge.json matches the engine (14609 bytes, 105.3s)`
  `seed 7: walkway blocked 7:03 -> 1:38, checkout wait 1:03 -> 0:38, fitting wait 2:56 -> 1:35, served 121 -> 140; actions 3; 30 runs better walkwayBlockedS 28/30, avgPayWaitS 29/30, avgFitWaitS 30/30, served 30/30`

### Headline numbers as recorded

| Measure | Without (seed 7) | With OmniFlow (seed 7) | 30 runs (101 to 130): better / level / worse | Median without, with |
|---|---|---|---|---|
| Walkway blocked | 7:03 | 1:38 | 28 / 2 / 0 (seeds 114 and 121: 0:00 in both arms) | 9:28, 1:04 |
| Checkout wait | 1:03 | 0:38 | 29 / 0 / 1 (seed 121: 0:15 without, 0:16 with) | 1:11, 0:37 |
| Fitting wait | 2:56 | 1:35 | 30 / 0 / 0 | 1:59, 0:59 |
| Shoppers served | 121 | 140 | 30 / 0 / 0 | 120.5, 133 |

Where OmniFlow is not better: checkout wait in seed 121 (one second worse), walkway level in seeds 114 and 121 (never blocked in either arm). The page prints "worse in 1" on the checkout figure.

Actions in seed 7 (OmniFlow arm, from the engine's incidents): 10:12 Zone A blocked, Sign to B (in effect 10:32, cleared 20:34); 13:36 Nearing capacity, Prepare for peak (in effect 14:31, cleared 20:09); 17:53 Queue blocks walkway, Reorganise queue (in effect 18:37, cleared 20:37). The engine raised each alert a few seconds earlier (10:05, 13:31, 17:47). All three cleared before the engine's own 2-minute check ran, so `outcome` is null for all three: the page shows no "Worked" verdict because the engine gives none.

Not exposed by the engine, left out: nothing asked for is missing. The store limit (120) and people inside at the start (16) are recorded but not shown.

## Increments 2 to 6: the page (done)

Files: `public/dashboard/index.html`, `dashboard.css`, `dashboard.js`, `surge.json`. Plain HTML, CSS and one ES module; loads `../shell/omniflow.css`, `omniflow-switch.js`, `omniflow-ui.js` (icon, mmss, stateMark) and `favicon.svg`. No innerHTML, no style attribute written as text, no dependency.

First screen at 1440x900 (no scroll, `scroll=1440x900`), in reading order:
1. Top bar: brand, "Dashboard", Simulation pill, "30 min, seed 7" in the clock style; Data chip (downloads surge.json), switcher `current="dashboard"`.
2. One line "Same sale surge, shoppers and staff" with the key (grey ring: without, blue dot: with OmniFlow).
3. Four figure cards (walkway blocked, checkout wait, fitting wait, shoppers served): OmniFlow value 44 px, the value without beside it, the change as the twin's Scoreboard prints it (blue when better, ink when worse, "=" when level). Under a rule, the 30 runs of the same measure on one axis: blue dots with, grey rings without, middle half as a band, median as a tick, and "28 of 30 runs better" / "29 of 30 runs better, 1 worse" / "All 30 runs better" in one type. Hover a dot: that run both arms; focus or hover off a dot: medians and middle halves.
   The twin's Compare scoreboard draws bars with a 30-run error mark; this is a different form (every run a dot), so not the same panel.
4. Chart card: measure switch (Walkway blocked so far, Checkout line, Fitting line, In store), 0 to 30 min, grey area and line without, blue line with. Action marks (the twin's blue action pin) on the OmniFlow line at the decision time; hover, focus or tap shows time, alert, action, in effect and cleared times. Crosshair reads both lines at the pointer, snapped to the 10 s samples; keyboard: arrows, Page Up/Down, Home, End, Escape, with an aria-live readout.
5. Right column: Actions list (in step with the marks: hovering, focusing or tapping either lights both); Inputs (staff 6, counters 2/3, fitting rooms 8, walkway limit 1.5 m, arrival curve with its peak 15); the one button "Watch this run" to https://omniflow.m-naim.workers.dev/.
6. File failing: "The recorded runs did not load" and the Data link, nothing else.

390 px: same order in one column, figures two by two with aligned rows, chart full width with the measure switch under it (40 px buttons), `scroll=390x1544`, no horizontal scroll.

Checks (`node .tmp/scratch/sites/dashboard/shoot.mjs`, scratch `.tmp/scratch/sites/dashboard/`):
- `load 1440: words=110 scroll=1440x900 mainBottom=900 errors=0`
- `load 390: words=110 scroll=390x1544 mainBottom=1544 errors=0` (the one "fault" is the shell hiding the Data chip's word at 760 px or less, by design)
- `keyboard 1440: 15 stops, without a focus ring 0`, the same at 390; measure switch by arrow keys works
- `fail 1440: words=15 ... errors=1` (the one console error is the aborted surge.json request itself)
- `reduced 1440: running animations 0, errors=0`, the same at 390
- Screenshots in `.tmp/scratch/sites/dashboard/shots/`: `{1440,390}-load`, `-measure-{pay,fit,inside}`, `-crosshair`, `-mark-focus`, `-mark-tap`, `-strip-hover`, `-kbd-chart`, `-kbd-mark`, `-kbd-switch`, `-fail`, `-reduced`, `390-load-full`.

Final data check (after the last page change): `check: public/dashboard/surge.json matches the engine (14609 bytes, 104.4s)`, exit 0. Preview server on 5351 stopped.

The run name in the brand card ("30 min, seed 7") is rewritten from `durationS` and `seed` once the file loads; the HTML carries the same words as the fallback for the failure state.

Own review, what is still under the bar:
- The 30-run strips carry no scale; the values are behind hover and focus (word limit). Their direction is read from the tally words.
- The checkout and fitting lines are raw 10 s counts and zigzag; not smoothed, on purpose (every number is the engine's).
- No table view on the page; the Data chip gives every number as JSON.
- On a phone, tapping an action in the list lights its mark, which may be scrolled out of sight above.
