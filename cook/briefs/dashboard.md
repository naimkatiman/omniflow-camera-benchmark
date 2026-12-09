# Brief: the simulation dashboard, the second of two displays (9 December, 12:05)

## The owner's words

"can you create dashboard for data simulation...easy for judge to understand... Dont create new module, use the existing one. make sure no duplicate things... this one already good enough https://omniflow.m-naim.workers.dev/"

Then, at 12:00: "we need only 2 main display for now. the simulation and the dashboard..remove duplicate"

## What the lead decided

- OmniFlow has two displays from now on: the simulation (the 3D store twin at `https://omniflow.m-naim.workers.dev/`) and the dashboard (`https://omniflow.m-naim.workers.dev/dashboard/`). The page switcher already shows only these two tiles (`current="twin"` and `current="dashboard"`). The concourse, console, camera evidence, checkout analysis and mobile trial pages are out of the navigation; nothing on the dashboard links to them and nobody works on them.
- The store twin is frozen. Nothing under `src/scene`, `src/ui`, `src/harness`, `src/state` or `src/sim` changes.
- The dashboard is built in the twin repo, beside the engine that feeds it: `public/dashboard/index.html`, `public/dashboard/dashboard.css`, `public/dashboard/dashboard.js`, `public/dashboard/surge.json`. It is the flat display: charts and numbers, no 3D. The simulation shows the store; the dashboard shows what the runs add up to. Nothing the twin already draws (the 3D store, the incident cards, the play bar, the stage rail, the devices) is drawn again here. Page title `Dashboard | OmniFlow`, brand heading "Dashboard".
- The sites worktree (`E:/Ai/ainxt-research/omniflow-sites`) is not edited by you at all. An earlier start of this job wrote nothing there that needs keeping.
- The data is the store twin's own engine, recorded. `src/sim/index.ts` already exports `runComparison(seed)` (both arms of one seed: `baseline` and `omniflow`, each with `metrics`, `series` sampled every 10 simulated seconds, `staffHours`) and `runMonteCarlo(seeds)` (median and quartiles per arm of `walkwayBlockedS`, `avgPayWaitS`, `avgFitWaitS`, `overCapS`, `served`), plus `metricsForSeed(seed)`. The twin runs seed 7 by default and compares seeds 101 to 130 (`src/state/store.ts`, `DEFAULT_SEED`, `MONTE_CARLO_SEEDS`). The dashboard shows those same runs, so a number on the dashboard equals the number the twin shows for the same run. No number is typed by hand and no second model is written.

## The judge this page is for

A hackathon judge with 15 seconds and no briefing. After one look at the first screen they can say: a 30-minute festive sale surge in one store was simulated; the same shoppers and the same staff were run twice; with OmniFlow the walkway is blocked for X instead of Y and the checkout wait is A instead of B; this holds across 30 different days, not one lucky run; all of it is simulated and says so. If they cannot, the page has failed, whatever it looks like.

## Data: one recorded file, checked against the engine

Twin repo, new file `scripts/record-surge.mjs` (tooling only; it may load the engine through Vite's `ssrLoadModule` on `/src/sim/index.ts`, or any way that runs the TypeScript engine unchanged without adding a dependency):

- `node scripts/record-surge.mjs --out <file>` writes the file. `node scripts/record-surge.mjs --check <file>` records again in memory and exits 1 with the first differing path if the file differs. The file carries no timestamp, so the same engine gives the same bytes.
- Contents (shape is yours to settle; keep it small, round series to what a chart needs): the seed and duration; both arms of seed 7 with metrics and series; for the OmniFlow arm the list of what the console did during the run (each alert with its simulated time, place, the action taken and, if the engine reports it, the outcome), read from the engine's own snapshot or events, not reconstructed; the 30-seed summary for both arms; per seed the metrics of both arms, so the page can say in how many of 30 runs OmniFlow was better on each measure; the inputs a judge would ask about, read from `src/sim/params.ts` and `src/sim/layout.ts` (staff on the floor, counters, fitting rooms, the arrival curve, the walkway limit), each only if the engine really has it.
- Read the engine files you need (`types.ts`, `snapshot.ts`, `outcome.ts`, `incidents.ts`, `params.ts`) before settling the shape. Do not edit anything under `src/sim`. If the engine does not expose something you want, leave it out and say so in your report.
- The recorded file lives at `public/dashboard/surge.json` in the twin repo. Sixty-two full store runs take about a minute; that is fine for a script.
- An earlier start of this job left a first draft of `scripts/record-surge.mjs` (written 11:59, never run to the end). Read it, keep what is right, finish it.

## The page

Twin repo, `public/dashboard/` (Vite copies `public/` into the build as it is, so the page is plain HTML, CSS and ES modules: no build step, no dependency, no TypeScript, charts drawn as SVG by the page's own code). The shared shell is in `public/shell/` and is loaded as `../shell/omniflow.css`, `../shell/omniflow-switch.js`, `../shell/omniflow-ui.js`, `../shell/favicon.svg` (the font is declared in the stylesheet). Use its tokens and classes and the parts in `omniflow-ui.js` wherever one fits (pills, state marks, icons, totals, tips, popovers). `public/analysis/index.html` is a working example of a page in this repo on the same shell: read its head and top bar and reuse that structure. Read `cook/briefs/ui-parts-contract.md` and `cook/briefs/sites1.md` (tokens, the slop ban list, word limits) first. Load the `dataviz` skill before drawing a chart and the `frontend-design` skill before laying out the page.

Preview: serve the twin repo's `public/` folder on port 5351 (`python -I -m http.server 5351 --bind 127.0.0.1 --directory E:/Ai/ainxt-research/omniflow/public`) and open `/dashboard/`. Stop it before you report.

No 3D canvas on this page. That is the point of it.

First screen at 1440x900, in reading order (the grid is yours; nothing clipped, nothing overlapping, no scrolling needed to get the answer):

1. Top bar as on the twin and the analysis page: brand, "Dashboard", the Simulation pill, the run ("30 min, seed 7" in the page's clock style). At the right a Data chip that downloads `surge.json`, then the switcher (`<omniflow-switch current="dashboard">`).
2. The answer, as four figures: walkway blocked, checkout wait, fitting-room wait, shoppers served. Each shows the value with OmniFlow large, the value without beside it, and the change. One short line above them says what was compared in plain words (same shoppers, same staff, 30 minutes). Durations as min:sec in the twin's format.
3. The run over time: one chart, 0 to 30 minutes, two lines (without OmniFlow in the neutral tone, with OmniFlow in the brand blue), a way to switch the measure between walkway, checkout line, fitting line and people in store. On the OmniFlow line a mark at each action the console took; pointing at, focusing or tapping a mark shows time, alert and action. A crosshair reads both lines at the pointer. Beside or under the chart the same actions as a short list, in step with the marks.
4. Thirty days, not one: for each of the four measures the median and the quartile range of both arms on one axis, and "better in N of 30 runs" from the per-seed metrics. If OmniFlow is not better on a measure, the page says so with the same weight. Honest numbers beat a clean story.
5. What went in: the few inputs that exist in the engine, as figures or a small arrival curve, not prose.
6. One button to the simulation: watch this run (`https://omniflow.m-naim.workers.dev/`). It is the only link to another page.

At 390 px the same order in one column: the four figures two by two, the chart full width with the measure switch reachable by thumb, nothing running off either edge, no horizontal scroll.

States to build and capture: first load; each of the four measures; a mark focused; the crosshair; the file failing to load (a plain message and the Data link, no broken charts); reduced motion; keyboard only (every control reachable, visible focus); 390 px for all of them.

Words: at most 110 visible at first load, labels and numbers, no paragraph. Colour roles as on the other pages: blue is OmniFlow and the primary action, the neutral tone is the comparison arm, red is blocked. No second accent. Colour is never the only carrier: line style or labels tell the arms apart too.

## No duplicates

- Two displays, two jobs. The simulation is where a judge watches the store and decides alerts. The dashboard is where a judge reads the result. Before you add anything to the dashboard, look at the twin (`cook/stills/r04/*.png`, and `http://localhost:5273/` is the running dev server: look, do not restart it) and ask whether the twin already shows it in that form. The twin's scoreboard shows three live totals for the run in progress and its Compare view sets the two stores side by side; the dashboard shows the finished run over time, the 30 runs, and the actions as a record. Same numbers where the run is the same, never the same panel.
- The dashboard has no play bar, no speed control, no stage rail, no alert card to decide, no device, no 3D. Where a judge wants the live picture, the one button leads to the simulation.
- Inside the dashboard every number has one home. A figure shown in the four figures is not repeated as a caption under the chart or in the inputs.

## Rules

- Environment as for every builder: Windows with Git Bash; TEMP and TMP set to `E:/Ai/ainxt-research/omniflow/.tmp`; nothing on drive C or D; long one-line shell commands are refused, so anything beyond a short command goes into a script file under your scratch folder and is run from there. Playwright runs from the twin repo folder (channel `chrome`).
- Do not commit, push or publish. Do not start, stop or restart the dev server on port 5273. Do not edit the shared files (`omniflow.css`, `omniflow-switch.js`, `omniflow-ui.js`, `omniflow-world.js`, `figures.*`, `sky.*`, `vendor/`) or `scripts/check-shell.mjs`; write what you need from them under "Needs from the lead".
- Every file the page loads is addressed relative to the page. Links to other OmniFlow pages use `https://omniflow.m-naim.workers.dev/...` addresses only.
- Nothing half-working: a change that cannot be finished is taken back out before you report.
- Progress file `cook/briefs/progress-dashboard.md` after every increment, so a successor could continue. Scratch `E:/Ai/ainxt-research/omniflow/.tmp/scratch/sites/dashboard/`, screenshots of every state at both sizes in its `shots/` folder.
- Before you report: look at your own screenshots at full size, list what is weaker than a shipped product dashboard at 8.5 (the bar here is 9.9), and fix what you can. Run `node scripts/record-surge.mjs --check public/dashboard/surge.json` and quote its output. Report: what a judge sees on the page, the headline numbers as recorded, the commands you ran with their last output lines, screenshot paths, what you need from the lead.
