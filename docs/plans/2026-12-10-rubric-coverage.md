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
