# Progress: dashboard round 2 (brief: cook/briefs/dashboard2.md)

## Needs from the lead

1. **Word limit conflict.** The page measures 188 tokens at first load at every desktop size (187 at 390, where the shell hides the word "Data"); 145 if bare numbers (1:38, 77%, 0, 10, 20, 30) are not counted. The strings the brief itself requires add up to about 176 tokens, so 150 cannot be met while keeping all of them. Pick what goes if 150 counts numbers (candidates: the middle y tick, "in total," on the walkway card, the chart's "This run" tag, "Same in both runs:").
2. **Switcher text is 12 px.** `public/shell/omniflow-switch.js:140` sets `font: 600 12px/14px` on the panel inside the shadow root, so the "Store twin" / "Dashboard" tile labels stay 12 px. No part or variable reaches it from the page. Needs a shell change (13 px) through `check-shell.mjs --write`.
3. **"Watch this run"** links to `https://omniflow.m-naim.workers.dev/?autopilot=1&autostart=1`; it plays the recorded run only once the other builder's `?autopilot=1` lands and is deployed.

## Increment 1: the recorder records the so-far series (done)

- `scripts/record-surge.mjs`: `recordArm` keeps `snapshot().metrics` at every 10 s sample for `walkwayBlockedS`, `avgPayWaitS`, `avgFitWaitS`, `served`. `armOut` writes them as `run.<arm>.series.<metric>` (181 samples each) and throws if a last sample differs from the final metric, raw and as written. The queue-length and people-in-store series are gone from the file.
- `node scripts/record-surge.mjs --out public/dashboard/surge.json`: `wrote public/dashboard/surge.json: 16692 bytes in 305.9s`
- `node scripts/record-surge.mjs --check public/dashboard/surge.json`, exit 0:
  `check: public/dashboard/surge.json matches the engine (16692 bytes, 234.4s)`
  `seed 7: walkway blocked 7:03 -> 1:38, checkout wait 1:03 -> 0:38, fitting wait 2:56 -> 1:35, served 121 -> 140; actions 3; 30 runs better walkwayBlockedS 28/30, avgPayWaitS 29/30, avgFitWaitS 30/30, served 30/30`
- The recorder has not changed since that check.

## Increments 2 to 6: the page (done)

Files: `public/dashboard/index.html`, `dashboard.css`, `dashboard.js` (imports only `mmss` from the shell). No innerHTML, no style attribute as text.

Reading order, one screen at 1280x720, 1440x900, 1920x1080:
1. Top bar: brand, Dashboard, Simulation pill; Data chip and switcher at the right. "30 min, seed 7" is gone.
2. The sentence, built from the data: "OmniFlow alerts staff before queues block the store. In a simulated 30-minute sale surge, the walkway was blocked 77% less and 16% more shoppers were served." It says "more"/"fewer"/"as many" from the verdict, so a worse figure would print as worse.
3. "Same in both runs: shoppers, 6 staff, 2 of 3 counters open at the start, 8 fitting rooms, arrivals peaking at 15 a minute", read from `inputs`.
4. "THIS RUN", then four cards that are the radio group for the chart (arrow keys, roving tabindex, blue ring when chosen). Each: measure and meaning ("in total, min:sec", "average per shopper, min:sec", "in 30 minutes"), the OmniFlow value large over "with OmniFlow", the other value over "without", the change in words in a pill (blue when better, red when worse, grey when level). Under a rule, 30 pips sorted better (blue disc), level (grey ring), worse (red triangle), and the count, whose glyphs are the key: "Better in 28 of 30 other runs, 2 level" on the first card, "Better in 29 of 30, 1 worse", "Better in all 30" after it. Each pip row is one tab stop; arrows, Home, End move between pips; hover or focus shows "Run 21 of 30, worse: 0:16 with OmniFlow, 0:15 without".
5. The chart of the chosen measure, titled as its axis ("Walkway blocked so far, min:sec"), tagged "THIS RUN". 0, half and top ticks; time axis 0, 10, 20, 30 with "minutes into the run". The gap is shaded blue where OmniFlow is ahead and red where it is behind (fitting-room wait, minutes 15 to 17). Lines named at their right ends with the card's own number ("Without OmniFlow 7:03", "With OmniFlow 1:38"); the label placer keeps each clear of both lines, the marks and the other label, and stacks name over value when no single line fits (390 px). Marks 1, 2, 3 on the OmniFlow line at `actionedS` (10:32, 14:31, 18:37), the twin's timeline moments. Crosshair with both values and "17m 30s into the run"; keyboard arrows, Page Up/Down, Home, End, Escape.
6. "What OmniFlow did": three numbered rows joined by a rail, "10m 32s" over "Zone A blocked" over "-> Sign to B" (twin's words from surge.json). At 720 px high the time moves to the end of the alert line. Hover, focus or tap lights the row and its mark together.
7. "Watch this run", the only link out besides the switcher.

390 px: sentence, same line, cards two by two (pips 15 + 15), chart, actions, button. No horizontal scroll.

Round 1 defects:
- 1280x720 and 1920x1080 fill the viewport: `scroll=1280x720`, `scroll=1920x1080`; the type grows at 1920 (sentence 36 px, figures 60 px).
- Marks no longer replay on resize: they are made once and only moved. `resize.mjs`: opacity 1 for all three marks 50 ms after each resize to 1280x720, 390x844, 1920x1080.
- Mark focus ring hugs the 22 px number (4 px), clear of the time labels 26 px below the axis.
- Phone tab order follows the screen: Data, switcher, card radio, pip rows, chart, marks, actions, button.
- Failed load: "The recorded runs did not load." and one Retry button; the Data chip is hidden; Retry with the file back brings the page up (`retry ... state=ready`).
- Smallest text 13 px at every size on the page (the shell's 12 px pill and phone page name raised in dashboard.css); tooltips 13 px and up. Exception: the switcher panel, see Needs.
- Names: "Without OmniFlow", "With OmniFlow"; no queue is named on the page.

Checks (`powershell .tmp/scratch/sites/dashboard2/node.ps1 .tmp/scratch/sites/dashboard2/shoot.mjs all`):
- `load 1440x900: words=188 (without bare numbers 145) scroll=1440x900 view=1440x900 min=13px errors=0`
- `load 1280x720: words=188 (without bare numbers 145) scroll=1280x720 view=1280x720 min=13px errors=0`
- `load 1920x1080: words=188 (without bare numbers 145) scroll=1920x1080 view=1920x1080 min=13px errors=0`
- `load 390x844: words=187 (without bare numbers 145) scroll=390x1708 view=390x844 min=13px errors=0`
- `keyboard <each size>: 15 stops, without a focus ring 0`; `card switch by arrow: avgPayWaitS / Average checkout wait so far, min:sec`
- `fail <each size>: words=10 ... controls=["Retry"] errors=0`, `retry: state=ready`
- `reduced <each size>: running animations 0, errors=0`
- `states <each size>: errors=0`

Screenshots: `.tmp/scratch/sites/dashboard2/shots/` at 1440x900, 1280x720, 1920x1080, 390x844: `-load`, `-measure-{avgPayWaitS,avgFitWaitS,served}`, `-crosshair`, `-mark-focus`, `-act-tap`, `-pip-hover`, `-pip-focus`, `-kbd-card`, `-kbd-chart`, `-kbd-switch`, `-fail`, `-reduced`; `390x844-load-full`, `{1440x900,390x844}-switcher`, `resize-*`.

First-look test from `1440x900-load.png` and `390x844-load.png` alone:
- What was simulated: a 30-minute sale surge in the store (the sentence).
- What the product changes: it alerts staff before queues block the store; the three actions it took are listed.
- By how much: walkway blocked 1:38 against 7:03 (77% less), shoppers served 140 against 121 (16% more), checkout wait 0:38 against 1:03, fitting-room wait 1:35 against 2:56.
- One run or many: the cards and chart are "THIS RUN"; the pips are "30 other runs", better in 28 of them.
- Real or simulated: simulated, in the sentence and the pill.
At 390 the first screen shows the sentence, the same line and the first two cards with their pips and the "other runs" count; the chart is below the fold.

Still under the bar:
- 188 tokens against the 150 limit (see Needs 1).
- Cards 2 to 4 say "Better in all 30" without "other runs"; they lean on card 1.
- No table view; the Data chip gives the JSON.
- At 1440x900 the actions card keeps about 60 px of white space under the third action.
- Switcher labels 12 px (Needs 2).

Preview server on 5351 stopped after the last capture.
