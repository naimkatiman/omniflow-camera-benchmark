# Rubric coverage on the dashboard and twin (10 Dec 2026)

Deadline: 10 Dec 2026 noon MYT. Working copy `E:\Ai\ainxt-research\omniflow`, branch master, base commit 6fff406.

## Why

The organiser's scoring sheet says what each row is looking for. A fresh judge using only that sheet scored the live captures 7.0 of 10 and marked these MISSING or weak: who experiences the problem, why current approaches fall short, an information-flow picture, why timely and mobile connectivity matters, a real-store way to check the benefit. A team member's one-pager adds: no single response-time number, the link never changes the outcome, space utilisation stops at capacity, the rule that fired is only in a tooltip, privacy wording.

No new page and no new module: everything goes into the existing dashboard (`public/dashboard/`) and the existing twin. The first screen keeps its layout.

## The sheet (use these words for the card titles)

| Row | Weight | What we are looking for |
|---|---|---|
| Problem fit and user understanding | 20% | Identify one specific problem within a building challenge, who experiences it and why current approaches fall short. |
| Meaningful AI use | 15% | Show what AI analyses, predicts or recommends, and how its output helps a user decide or act. |
| Purposeful 5G integration | 15% | Explain information flow, why timely/mobile connectivity matters and where 5G fits. |
| Working prototype, usability and demonstration | 35% | Demonstrate a working core task, clear user flow and how the prototype responds when conditions change. |
| Practical benefit and sustainability | 10% | Explain what improves and one way to check it; show plausible benefits for people, resource use or the environment. |
| Presentation and storytelling | 5% | The deck session's. Not in this plan. |

## Honesty rules (hard)

- Every figure on screen comes from `surge.json` or `trial.json`. Nothing typed in by hand except fixed wording.
- Simulated figures carry the existing Simulated mark, measured ones the Measured mark. No 5G figure is presented as measured. The line "A phone on a 5G network: not yet tested." stays until a real run exists.
- No money figure, no claim about a real store, no claim that a pilot was run.
- Statements about "today" describe the scenario's baseline (nobody is told; a manager who notices late), with the simulated figures behind them. Do not assert facts about how real stores work.
- If a recorded figure does not support a sentence, the sentence goes, not the figure.

## Data contract (worker A writes it, worker B reads it; names are fixed)

All new keys are additions. Every existing key and value in `surge.json` stays byte-for-byte the same.

```jsonc
// top level
"ledger": {
  "about": "<one sentence: what is counted and from which runs>",
  "seeds": 30,                       // the same 30 seeds as days
  "alerts": 0,                       // alerts counted across the 30 OmniFlow runs, staff-escalation alerts excluded
  "steps": [                         // in this order, seconds, across those alerts (only alerts that reached the step)
    { "id": "notice", "n": 0, "medianS": 0, "p90S": 0 },   // problem starts -> alert raised (Incident.onsetToAlertS)
    { "id": "decide", "n": 0, "medianS": 0, "p90S": 0 },   // alert raised -> manager decides (decidedAtS - raisedAtS)
    { "id": "effect", "n": 0, "medianS": 0, "p90S": 0 },   // decision -> action in effect (actionedAtS - decidedAtS); phone accept and the walk are inside this
    { "id": "total",  "n": 0, "medianS": 0, "p90S": 0 }    // problem starts -> action in effect
  ],
  "checkAfterS": 120,                // RULES.verifyAfterS, read from the engine
  "verdicts": { "checked": 0, "worked": 0, "noChange": 0 },   // outcome.improved across checked alerts
  "byAction": [ { "action": "Reorganise queue", "checked": 0, "worked": 0 } ],   // sorted by checked, descending
  "run": { "alert": "Queue blocks walkway", "noticeS": 0, "decideS": 0, "effectS": 0, "totalS": 0 }   // the charted run's walkway alert (seed 7)
}

// inside links
"outageSweep": {
  "about": "<one sentence>",
  "fromS": 1037,                     // same start as links.outage
  "none": { "walkwayAlertS": 0, "walkwayBlockedS": 0 },      // must equal the main run
  "levels": [ { "forS": 10, "walkwayAlertS": 0, "withheld": false, "walkwayBlockedS": 0 } ]   // forS 10, 30, 60, 120; the 10 s level must equal links.outage
}

// top level
"space": {
  "about": "<one sentence; say the peaks are sampled every 10 s of the charted run>",
  "sampleS": 10,
  "queueSpacingM": 0.75,
  "zones": [ { "id": "A", "name": "Main sale", "areaM2": 93.75, "capacity": 24,
               "baseline": { "peak": 0, "m2PerPerson": 0 }, "omniflow": { "peak": 0, "m2PerPerson": 0 } } ],   // A, B, C, D; peak is the true count
  "checkoutQueue": { "baseline": { "people": 0, "metres": 0, "inWalkway": 0 }, "omniflow": { "people": 0, "metres": 0, "inWalkway": 0 } },   // longest queue, and most people standing in the walkway
  "funnel": { "baseline": { "entered": 0, "served": 0, "left": 0, "inside": 0 }, "omniflow": { "entered": 0, "served": 0, "left": 0, "inside": 0 } }
}

// inside each run.actions[i], only when the incident carries a forecast receipt
"forecast": { "spanS": 270, "predictedEnd": 4, "noActionEnd": 5 }   // where the two predicted lines end; rounded like the twin's alert card
```

The recorder must fail loudly (throw) when: the sweep's `none` differs from the main run, the 10 s level differs from `links.outage`, or the charted run's ledger times do not match `run.actions` (raisedS, actionedS).

## Dashboard (worker B)

Evidence section becomes five cards in the sheet's order, each titled with the sheet's row name. First-screen chips become five, one per card, on one row at 1280 wide.

1. **Problem** (`#ev-problem`): the problem in one line (the checkout queue grows into the walkway, under 1.5 of 3 m clear, in a festive sale surge); who experiences it (shoppers who cannot pass, the floor manager, the 6 staff); why today's approach falls short: the existing late-manager bars move here (acts on the alert, 1, 2, 5 minutes late, never). Space block: peak people per zone against capacity without OmniFlow and with, m² per person at peak, longest checkout queue in people and metres. The first-screen link "A manager 2 minutes late" points here.
2. **AI** (`#ev-ai`): a three-step strip in the sheet's words: Analyses (camera model: people per zone, the existing camera test), Predicts (forecast for the charted alert: where the count ends with the action and with none, from `run.actions[i].forecast`), Recommends (the action chosen for each alert). Then how it helps the user act: decided in `ledger.run.decideS` s in the charted run, median `ledger.steps.decide`. The existing camera test and the camera-error re-run stay.
3. **5G** (`#ev-link`): an information-flow strip (SVG): 5 cameras → model on site, counts only → uplink → supervisor (rules and forecast) → manager's screen → staff phones. Under the arrows, recorded figures only: bytes of counts, worst age, live video 5 × 2 Mbps = 10 of 34 Mbps up (the link model's assumption, marked simulated). Why timely: the outage sweep as bars (link down 10, 30, 60, 120 s just before the queue reaches the walkway → walkway blocked, alert time). Where 5G fits: the existing link table (video cameras that fit per link). Why mobile: one line, only what the page can back (the staff phones and the cameras are not wired; the measured relay ran over a public internet path). The measured relay and "not yet tested" stay.
4. **Prototype** (`#ev-demo`): the user flow as a strip with the ledger on the arrows: problem starts → alert → manager decides → action in effect → checked after 2 minutes. Median and slowest tenth (p90) under each arrow, `n` stated once. Verdicts: worked in X of Y checked alerts, by action. "When conditions change": three rows that jump to the re-runs (camera counts wrong → AI card, link drops → 5G card, manager late → Problem card), each with its one figure.
5. **Benefit** (`#ev-benefit`): what improves (existing three figures); one way to check it in a store, worded as a method not a result ("Not yet run: ..."); people, resource use, environment lines backed by figures already on the page (same 6 staff, +12 served, 781× less data than video).

Constraints: shell tokens and existing `db-`/`ev-` conventions; Plus Jakarta Sans only; no uppercase text; nothing under 13 px; no numbered 01/02/03 counters, no eyebrow labels, no em dashes; no horizontal overflow at 390, 1280, 1440, 1920; first screen at 1280×720 unchanged in height. Diagrams over sentences. Word limit in `scripts/sites-check.mjs` may rise to at most 990 with a comment saying why.

## Twin (worker C)

- `src/ui/panels/PrivacyPanel.tsx`: the header "Never collected" becomes "Never stored" (the camera model forms tracks to count people and 5G carries live video on request, so "collected" overclaims; nothing is stored, which the panel's own "Frames stored 0" says).
- `src/ui/incident/IncidentCard.tsx` and `src/ui/lib/copy.ts`: the rule that raised the alert in words on the card, under the title, built from the rule's own thresholds in the engine (not typed numbers).
- Raw values at bar ends: already there (the side-by-side bars print min:sec at each bar end). No change.

## Added after the builders (10 Dec, from 02:55)

A second session added three published 5G measurements (`public/dashboard/5g-dataset.json`, written by `scripts/analyze-5g-dataset.mjs` from downloads that are not checked in), a quick jump and dashboard links on the twin, and committed and published the lot. The honesty rules gain one line for it: other people's measurements may be shown, under the tag "Measured by others" with where each was taken, never under the solid Measured tag and never as this prototype's. Corrections made on top (commits 98b90de, df87d75, 010f63a):

- Data: the outage sweep tracks `withheld` by alert id over the whole run and records `actionedS`; each forecast names its `measure`; each action carries `ruleWords`; `inputs` carries `walkwayAlertAfterS` and `staleAfterS`. The dataset file drops an unsupported note and says who reported the Ookla medians and that the walking traces are mmWave. No figure changed.
- Dashboard: the published block is tagged "Measured by others"; the chip reads "Relay measured, 5G simulated"; "A phone on a 5G network: not yet tested." is back and no longer depends on trial.json loading; the simulated 5G run of the trial's counts is back; the outage rows show when the action took effect; the stand-in manager is named on the flow and its decide time is off the AI card; the walkway head count (9 and 3) is shown. Removed as unbacked: the lab-validation lines, "46.7% of commercial electricity" with its citation (the figure is for the whole wholesale and retail trade and the Act named does not carry it), "proves", "no Ethernet cabling".
- Twin: "Calibrated to Ookla" becomes the engine's own "Illustrative assumption, close to the published U Mobile 5G median"; the dataset rows are tagged "5G measured by others" over the not-yet-tested line and are held to the JSON by a test, as is the jump time to `run.openAtS`.

## Left out, with the reason

Learning loop, layout experiment, multi-store comparison, CSV import: engine or product changes that cannot be built and verified before noon. The one-pager's "12 × 15 fps × 4 Mbps ≈ 720 Mbps" is not used: this store has 5 cameras at 2 Mbps in the model.

## Gates

| Gate | Check | Expect |
|---|---|---|
| R1 data | `node scripts/record-surge.mjs --check public/dashboard/surge.json` | exit 0 |
| R2 types and tests | `npx tsc -b --noEmit`; `npx vitest run` | exit 0; all pass |
| R3 page | `node scripts/sites-check.mjs` | "sites check passed" |
| R4 rows | `.tmp/scratch/rubric-probe.mjs`: each of the five cards exists, has its sheet title, and each data-bound figure equals the value in surge.json | "rubric probe passed" |
| R5 eyes | captures at 390, 1280×720, 1440×900, 1920×1080 read by the lead | no overflow, no clipped text |
| R6 judges | three fresh judges scoring with the sheet's wording only | reported as scored, no target claimed |
| R7 live | clean-checkout build, deploy, `sites-check --live`, watch-check | pass |

## Round 14 (10 Dec, from 03:25): after the judges and an overclaim audit of the published pages

Scores on the round 13 pages: 7.1, 6.6, 6.3 of 10, with every recomputed headline figure passing. A fourth reader was asked only to attack the claims. What is changed for it, with the rule that every added line is worked from the data files:

- First screen: the saving against the same advice acted on 2 minutes late is printed beside the headline's (66% against 89%). Chips: "One public clip", "Wi-Fi measured, 5G simulated", "61 s to act, simulated".
- Problem card: the who-list is tagged "Assumed, not yet checked in a store". Nothing on the page had said so.
- AI card: the "2 of 2 people" figure is off the card (two people cannot head it; it stays on the camera evidence page). The walkway rule is given with its people threshold. New record `forecast` in surge.json: the forecast's last sample against the count the same run then reached, 88 of 103 within 2 people. The forecast is a copy of the same simulated store with the same random draws, so this is a consistency check and the page says "Forecast accuracy not yet measured" in front of it.
- 5G card: the link table says its settings are not measured and that what 5G adds is live video (printed only while the walkway figures agree within a second). The relay line says the 3 s is the relay's own set wait and the store model waits 10 s. The outage rows carry a new recorded count, `floorChecks`: after a 30 or 60 s drop the stand-in manager kept sending someone to look at the checkout (9 and 6 times), so nobody was free to tidy the queue, which is why a 120 s drop (1 look) ends better. Found by trace (.tmp/scratch/r14-inv), then recorded.
- Prototype and benefit cards: "Step medians do not add up" (printed only when they do not), "between simulated medians", "energy not measured", "adds 5 cameras, a computer and a mobile link".
- Twin: the walkway rule's words are "2+ queuing in the walkway for 10 s" and follow the "Alert at" control; the link panel's "5G measured by others" tag is outlined; under 480 px wide the chrome no longer overlaps.
- Word limit of the dashboard: 1250 (1242 measured). The reason is in scripts/sites-check.mjs.

- The twin's word limit (80) counts the interface and prints the 3D floor's marks beside it. The first live check after publishing failed on a phone at 86 words; the same build read 71 and 88 on two loads, because the floor marks mount as the scene loads. The interface is 60 words at both sizes.

Landed: 4895c8c (data and dashboard in one commit; the separate data commit failed on its message), 5ccbd74 (twin), fbc15a6 (check). Published from the clean checkout at 5ccbd74 at 04:46 as Worker version fcaf37f3. Gates, captures and scores are in cook/ROUNDS.md under round 14.

Round 14 second publish: c2b7d7a as Worker version 8d33f91a at 05:09.

Round 15 (10 Dec, 08:25): the Devin session landed the link change (eb9980c, 7aecf14, 7d56204, 515fef0: a floor check on links with no room for live video, and two links that replay published 5G and 4G traces). A three-lens review confirmed six defects in it. Fixed and landed: 6840f05 (dashboard and data wording), 0c4098d (twin link panel and phone row height), 361566e (engine: the floor check is sent without waiting on a discarded scoring; no recorded figure moved). Published from the clean checkout at 361566e as Worker version cd06b1ea. Details are in cook/ROUNDS.md, round 15.

Not done, with the reason: a forecast scored on fresh random draws (an engine change, hours before the deadline); a link scenario where 5G changes the walkway result (the engine has none, and inventing one would be a claim, not a finding); a money figure (no basket data).
