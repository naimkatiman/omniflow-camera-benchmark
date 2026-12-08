# progress-ui5 (time, cards, framing)

Owner: ui5. Files: `src/ui/**`, `src/scene/camera.ts`, `src/scene/CameraRig.tsx`.

## Needs from others

- **scene5: the cameras are final as of 2026-12-09 00:52.** Re-render the T targets from `window.__camera` now. What moved: overview fill 0.95 to 1 (S01, S07), pay azimuth -24 to -12 (S02), fit centred with fill 0.88 (S04), enter subject cut to the gate (S08), compare subject without the name-plate box (S06), and every view is now centred in the room the open cards leave (see Framing below).
- **scene5: the gutter between the two stores in the comparison.** It is about 40 px on a 1920 screen against 60 px and more of outer margin. It is `COMPARE_HALF_GAP` in `src/scene/dims.ts`, not a camera value. Raise it by about 1.5 m; the compare framing solves for whatever it is.
- **lead: `index.html` title.** The page sets `document.title = 'Store twin | OmniFlow'` when the interface mounts, but the static title is still "OmniFlow AI: festive store twin (simulation)" and shows until then (and in link previews). Change it to `Store twin | OmniFlow`.
- **lead: word budgets are at the limit in S05 (50 of 50) and S08 (39 of 40).** The counts include the zone markers (overlay5): 6 words in S05 ("m S4 m A B Blocked"), 2 in S08. One more marker word in S05 breaks the gate. Either raise S05 to 54 in `cook/SHOTS.md` and `src/harness/shots.ts`, or overlay5 keeps its count in S05 at 6.
- **lead: deck fact.** `scripts/deck/facts.json:274` quotes the staff phone as 'Cashier trained'. The phone now says "Cashier" behind the trained badge (one word, to stay in the S05 budget). The fact itself is unchanged.
- **motion5 or lead: a capacity measure for the entrance alert.** "Nearing capacity" is still listed by "Walkway blocked" because that is what the engine sets (`Incident.compare = 'blockedS'`). Listing it by peak in the interface would print 87 against 89 people beside a card whose own forecast says 113 (93 to 132): the option roll-out and the fluid forecast disagree. The engine should either list this rule by peak with a roll-out that agrees with `store.forecast5`, or expose the forecast under each option.

## State

All of it type-checks (`npx tsc --noEmit` exit 0), `node scripts/gate.mjs slop` passes, `npx vitest run` 29 files 415 tests pass.

### Time language (done)
- Alert chip, decision card: `Open 1:27` behind a history icon; decided: tick and `Decided in 1:27`, frozen; on old data: pause icon and the age frozen at the last count.
- Phone: no clock in the status bar. A new task carries `0:03 ago` behind a send icon; later phases keep it under the reason; the done row is `For 1:12`.
- Header: stopwatch icon, `14:25 / 30:00`, right after the Simulation pill. Tooltip and accessible name say elapsed, min:sec.
- Bottom strip: the two durations stand over one rule that carries `min:sec`; Served is a count.
- Timeline axis: `30 min` on the last tick, 12 px.
- No "0:21 min" anywhere: Fitting wait is `Wait   min:sec` over `0:21`.

### Decision card (done)
- Every bar on one track at one scale; behind each a paler bar to where doing nothing ends, so the gap is the gain. The stray tick is gone.
- The gain is the large number of the recommended row (`saves 4:07`); the predicted value is small, on the bar's line.
- "Watch 1:00" is `Snooze 1:00` behind an alarm icon. Dismiss is the X in the card header.
- `Confident` + `held 0:40`: the basis is how long the rule's symptom has held (`evidence.sustainedS`).
- Captions 12 px or more.
- S08 measure: not done, see Needs.

### Stepper and charts (done)
- All four steps named at all times.
- Receipt: 132 px tall, unit on the scale, both ends of both axes ticked, a bracket between the two predicted ends with the difference (`-2` or `=`), legend entry with end value for every line; the band is in the Predicted key.
- Entrance forecast: limit rule with `120` on it, time ticks -10, 0, +5, the ring's unlabelled forecast tick removed.

### Cards (done)
- Fitting: `0 of 8 free`; busy rooms filled in the card's state colour, free hollow.
- Sign card: one flat row, arrow, `Zone B`, `Stock 51`. The marketing sentence and the maroon tile are gone.
- Entrance rates: `/min` is the heading of the figures' column, figures right-aligned under it.
- Phone: pool counts sit behind a head icon; the walk bar says `26 m left`.

### S07 lost link (done)
- Link down: the panel is `Counts 0:30 old`, `Alerts: 1 on hold`, `Staff phones: Connected`, and a `Verify on floor` button that dispatches the one action the engine offers on old data.
- Link up: the profile comparison, current profile selected; data as `KB/min` and `MB/min`.

### S06 (done except the gutter)
- Flat chips `Baseline` and `OmniFlow` over the stores, in the bar colours.
- One line per arm: bar, the 30-run mark over it in ink (middle half and median tick), value on the same line.
- `-77%` without the arrow. `Scaled per measure` in the head. Marker key (`Alert`, `Action`) under the switch.
- Gutter: scene5, see Needs.

### Framing (done, S08 crowd partly)
- `frame()` centres the subject in the room it has (window edge or nearest panel beside, above, below), not in the window. A framing may list `spare` boxes that the camera keeps out from under a card where it has the room (browse: the checkout and east wall).
- S01 fills the canvas; S04 fitting zone centred with margin; S07 centred between rail and panel; S08 pushed in on the gate; S03 right wall clear of the card.
- S08: the alert card still covers the far right of the sale zone behind the gate. Uncovering it pushed the gate up and the crowd out of frame, so it was taken back out.
- Side edges of the window fade to paper, so a figure leaving the view dims and is not cut.
- Cards ease in from 30 percent into the glide (was after it). Fly to pay turns 36 degrees (was 48).

### Brand and budget (done)
- Brand card: OmniFlow | Store twin | Simulation | elapsed. `document.title` is `Store twin | OmniFlow`.
- Rail: names at the overview; with a stage open they step back and return on hover or focus. One constant, `NAMES_AT_OVERVIEW_ONLY` in `src/ui/chrome/Rail.tsx`.

## Word counts (own capture, seed 7, 1920x1080)

| Shot | Count | Budget |
|---|---|---|
| S01 | 27 | 30 |
| S02 | 46 | 60 |
| S03 | 38 | 40 |
| S04 | 26 | 40 |
| S05 | 50 | 50 |
| S06 | 36 | 50 |
| S07 | 39 | 45 |
| S08 | 39 | 40 |
