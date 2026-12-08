# Progress: sites wave 1, concourse builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Started 2026-12-08. Status: build finished, not committed, preview server stopped.

## Needs from the lead
1. `scripts/check-landing.cjs` stops at its last line, which is about the evidence page, not the concourse: `assert((await page.locator('body').innerText()).includes('Lisbon'))`. On `public/benchmark.html` the only "Lisbon" now sits inside the closed pop-over `div#ev-method.of-pop.of-card.ev-pop` (display none at load), so the visible text no longer has it. The three concourse runs and the console run before that line pass. Either the evidence builder keeps the place name visible at first load, or the lead changes that one line to open `#ev-method` first. I did not touch it: the page is not mine and the assertion must not be weakened. Until then the script cannot print `VERSION 22 PASS`.
2. `cook/ROUNDS.md` and `README.md` in the sites repo still describe version 21 (skip link, footer, `#action` doubling as the replay button). They are not in my row. They need a version 22 entry: full-bleed concourse on the twin grid, primary becomes `Enter the store` after the decision, replay is `#replay`.
3. Shell gaps I built in my own stylesheets in the shell's language, candidates to move into `omniflow.css` so the other pages can share them: the view rail (`.rail`, landing.css), the state disc with corner glyph (`.disc`), forecast option rows with segmented bars (`.opt`, controls.css), the timeline card (`.timeline`, `.tl__*`), count-ring call-outs with leader lines (`.tag`, scene-tools.css), the pressed and hatched state of a top-bar chip (`.link-chip`), a tooltip that opens beside its control instead of below it.
4. The 5G chip in the top bar is a `button.of-chip` (it cuts and restores the simulated link), not a link. If the shell expects only links in `.of-topbar__end`, say so.

## Gates
1. `check-landing.cjs`: concourse parts pass (`desktop passed, action bottom 394/900`, `phone passed, action bottom 830/844`, `fallback passed, action bottom 558/568`); final `VERSION 22 PASS` line blocked by item 1 above.
2. `shoot-sites.mjs`: `concourse desktop: "Concourse | OmniFlow" words=50 scroll=1440x900`, `concourse phone: "Concourse | OmniFlow" words=45 scroll=390x844`, link line `Enter the store -> https://omniflow.m-naim.workers.dev/`, no error lines. Met.
3. `states.mjs`: 62 checks ok, `ALL STATES PASS` (desktop and phone; includes no console errors or failed requests, accessible names, no scroll, no-WebGL fallback with reduced motion). Met.
4. Full-size review against `cook/stills/r03/S01.png` and `S02.png`: done on `s2/`, fix pass applied, re-shot in `s4/`. Contrast audit (`contrast.mjs`): no visible text under 4.5:1 in four states at two sizes except the three disabled arrivals buttons during a cut link.

## What was built
- Full-bleed 3D concourse on paper; cards on the twin's grid: brand card top left, 5G chip and switcher top right, view rail left, decision card right, timeline bottom, readings bottom right. The camera composes the model inside the free rectangle between the cards.
- Twin grammar on the floor and the plan: red hatch, amber rings for waiting, red rings in the walkway, grey hatch and "?" when the link is cut, blue staff and blue lane-2 light, call-outs with count ring, count over capacity and one state word.
- Decision card: arrivals 3/6/12, one forecast row per staffing choice, `Open lane 2` / `Keep one lane`; after the choice the primary is `Enter the store` to `https://omniflow.m-naim.workers.dev/`, with `Replay rush` and `Save shift card` below.
- Timeline: two minutes of history, the forecast dashed, a play button that replays the rush before the choice and plays or scrubs the minute after it.
- Phone: scene on top, readings pill, timeline after the choice, decision as a bottom sheet.

## How to continue
- Preview: from `E:/Ai/ainxt-research/omniflow-sites`, `python -I -m http.server 5312 --bind 127.0.0.1 --directory public` (TEMP and TMP on E).
- All states with screenshots: from `.tmp/scratch/sites/concourse/`, `node states.mjs <outDir> [only=desktop|phone]`.
- Contrast: `node contrast.mjs`. Evidence-page probe for item 1: `node lisbon.mjs`.
- Call-out positions per layout live in the `reach` table at the top of `public/incident.js`.

## Not done
- The scene is still between actions: no idle sway of figures or bunting (it would need a continuous render loop; left out to keep the page cheap on phones).
- The timeline scrubs only the minute after the choice; the two minutes before it replay with the play button but cannot be dragged.

## Log
- 21:35 read brief, contract, twin stills and CSS; baseline shots in `.tmp/scratch/sites/concourse/before/` (62 words desktop, 61 phone).
- Structure and shell: index.html rewritten on the shell, version meta 22.
- Centrepiece: world.js recomposed (free-rectangle camera, twin state colours, lane-2 cashier walks in), plan.js redrawn, shoppers recoloured.
- States: landing.js, incident.js, scene-tools.js rewritten; shift card export redrawn in the new look.
- Phone layout, then review rounds p1, s1, s2 with fixes; final shots in `s4/` and `final/`.
- Last fix pass: link-chip hint moved beside the chip (it covered the headline), plan call-out for the tills lifted clear of the wall, shift-card plan centred, cut-link text raised to 4.5:1.
