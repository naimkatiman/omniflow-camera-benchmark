# Interface and composition builder progress (wave 3)

Brief: cook/briefs/wave3.md, findings in cook/critics-r02.md ("Camera and framing", "Interface") plus four from docs/DECK_COVERAGE.md. Owns src/ui/**, src/scene/camera.ts, src/scene/CameraRig.tsx. Keep this file current, not a log.

## Needs from others
- lead, S08 word budget: the engine now raises the "Nearing capacity" alert in manual mode at the S08 moment, so S08 carries a full alert card. The budget of 40 was set without one (S02, with the same card, has 60). S08 is at 40/40 after cuts; two of the 40 are perf's (the gate tag "/min" and the zone A pill "Blocked" in frame). One more word in that state fails the gate. Either raise S08 to 50 or have perf hide the gate tag on the Enter stage (next line).
- perf, entrance gate tag: "15 /min" on the gate repeats "In 15" on the Entrance card when that stage is open (critic C). Hide the gate tag while the Enter stage is selected.
- perf, state words. The interface uses one word per state, all from `stateWord` and `zoneLook` in src/theme/tokens.ts: Clear, Building, Spilling, Blocked, and for old data Uncertain (stale) and Link lost (lost). In the outage still (S07) the floor pills now read "Uncertain" while the link is lost; the header chip reads "Link lost 0:30" and a device card opened in that state reads "Link lost". Either the pills take `zoneLook(state, quality).word` like the rest, or the lead rules that "Uncertain" is the floor word for both and I change the cards to match. Tell me which.
- perf, held state: the store pill holds its state longer than the engine (`shownState` in src/scene/live/ZoneGauges.tsx). In the real-engine S01 the pill reads "Building 85/120" while the rail's Enter mark and the Entrance card read Clear from `snap.store.state`. One of the two has to give: either export the held state for the interface to read, or drop the hold.
- perf, walkway tag: the Checkout card reads "Walkway clear 1.1 / 3 m" (clear width left, 0.0 is blocked). The floor tag shows the same figure ("1.1 m"); if it keeps a number it should be this one and not flip faster than the card.
- perf or blender: in S06 at 1440x900 the entrance pill of the left store covers the "Baseline" plate.
- engine (lead): forecast receipts have no band because `Incident.receipt` carries none. src/ui/incident/Receipt.tsx already draws one when the receipt has `lo: number[]` and `hi: number[]` (the 10 to 90 percent band of `predicted`, same length and sampling). Add those two arrays and the band appears.
- lead: someone outside this wave added a "More measures" disclosure with an inline `<style>` block to src/ui/chrome/Scoreboard.tsx (uncommitted, seen 19:35). It is not mine and I left it. It makes the compare panel 49 px taller, which moves the S06 free rectangle (bottom 776 to 727) and so the S06 camera: position -1.706, 73.06, 66.985, target -1.706, 0, 5.681. Blender's T06 was exported before that.

## Cameras
- **Cameras final at 18:46.** camera.ts has not changed since (a two minute trial of a more diagonal S04 at 19:27 was put back unchanged). Angles and subjects:

| Framing | Shots | Azimuth | Elevation | Fov | Subject |
|---|---|---|---|---|---|
| overview | S01, S07 | 24 | 32 | 24 | whole store |
| pay | S02 | 6 | 46 | 22 | zone D from the queue line east, down to the front edge of the slab (exit in frame) |
| browse | S03 | -12 | 52 | 22 | zones A and B and the sale sign |
| fit | S04 | -22 | 46 | 22 | zone C only: cubicles, waiting lane, room display |
| staff | S05 | 12 | 48 | 22 | the store from x = -6.5 eastwards (the west part lies under the phone) |
| compare | S06 | 0 | 50 | 24 | both stores |
| enter | S08 | 16 | 42 | 22 | the gate, people counter and privacy notice with the walkway behind |

- Azimuth is degrees east of due south, elevation degrees above the floor. The position is solved per window so the subject fills the rectangle the panels leave free (src/ui/lib/layout.ts `freeRect`). No lens shift.
- For offline renders read the pose from the running page at the render's size and state: `window.__camera` = `{ position, target, fov, tiltShift, preset, width, height, free }`. The pose depends on which panels are open. Solved at 1920x1080 in the fixture:

| Shot | position | target | fov | free rectangle |
|---|---|---|---|---|
| S01 | 19.728, 31.817, 49.256 | -0.982, 0, 2.74 | 24 | 116,164 to 1900,948 |
| S02 | 12.835, 26.812, 30.12 | 10.129, 0, 4.369 | 22 | 432,88 to 1496,948 |
| S03 | -10.734, 46.935, 33.973 | -3.11, 0, -1.895 | 22 | 432,88 to 1496,948 |
| S04 | -17.546, 26.839, 17.064 | -7.837, 0, -6.967 | 22 | 432,88 to 1496,948 |
| S05 | 13.172, 48.037, 44.145 | 4.179, 0, 1.838 | 22 | 396,88 to 1496,948 |
| S06 (with "More measures", see above) | -1.706, 73.06, 66.985 | -1.706, 0, 5.681 | 24 | 116,164 to 1900,727 |
| S07 (link panel open) | 27.272, 34.927, 52.874 | 4.538, 0, 1.811 | 24 | 116,88 to 1496,948 |
| S08 (fixture: no alert card) | -5.481, 16.646, 24.74 | -10.576, 0, 6.969 | 22 | 432,88 to 1496,948 |

- In the real engine S08 now has the alert card open on the right, so its free rectangle is narrower than in the fixture row above. Read the pose from the live page for T08.
- Stage change without a shot preset: checked with `node scripts/capture-motion.mjs --round dev-ui --only fly-to-pay` (cook/motion/dev-ui/fly-to-pay.jpg). The camera glides from the overview and is at rest on the S02 framing by about 1.3 s. No change to CameraRig.tsx was needed; it is as committed.

## Layout
- Top bar is one full-width band for the solver (`data-panel-row="1"` on the brand card and the top-right chips, read in src/ui/lib/layout.ts): the subject is never composed up beside the header.
- The numbers card (Blocked, Wait, Served) is always in the bottom right except in compare, so the timeline has one width on every stage shot. Its "simulated" tab is gone: the dashed ring beside each label is named once, in the Simulation pill of the brand card.
- Compare: the result panel and the timeline run the full width. The 30-seed quartiles and median are drawn on each bar's own centre line, with a key in the "30 seeds" button; the ticks beside the values are gone; the rail's state shapes are hidden (they did not say which store).
- Fixture S03 and S04 open their own incident card as the real engine does (`signeffect`, `attendant` in src/ui/dev/preview.ts).
- Checked at 1440x900 (S02, S03, S05, S08) and 1366x768 (S02 undecided and checked): the full alert card ends above the numbers card with room to spare, so no short-window rule was added.

## Words and figures (all in src/ui/lib/copy.ts unless said)
- Per-rule words: `MEASURES[stage]` names the predicted seconds in the option list, the outcome line and the receipt. Checkout: "Walkway blocked". Zone A: "Zone A blocked". Fitting: "Long queue". Entrance: "Walkway blocked".
- The alert card no longer prints the rule's count or share. The device card of the stage is always open beside the full alert and already shows them (queue, zone count, people inside), so the card carried the same number twice under a second name. The count is in the tooltip of the confidence pill, which now starts the heading row of the options.
- Alert titles: "Queue blocks walkway", "Zone A blocked", "Long fitting queue", "Nearing capacity", "Task not accepted".
- Walkway: one figure, on the Checkout card: "Walkway clear 1.1 / 3 m". The alert does not repeat it. "Spill in 5 min" shows only while the walkway is still open, as a prediction in ink.
- Decision clock: "Undecided 1:05" while it runs (card title row and pill), "Decision 0:07" once frozen, shown until the action is in effect. No tick.
- Options: heading "<symptom>, next 5 min"; every track is the five minutes; a tick marks where doing nothing ends; "saves 4:07" under the figure; predicted figures use `.of-pred` (lighter, dashed underline; src/ui/styles/base.css). "Recommended" sits inside its row. Answers: "Dispatch", "Watch 1:00" (the countdown that follows is also min:sec), "Dismiss".
- The disc beside an alert title shows the state shape of that part of the store while the alert is undecided, except that an early warning on a place that is still Clear shows the stage icon alone (a green tick on an open alert read as "nothing to do"). After the decision it shows the action's progress.
- After the decision: steps Sent, Accepted, Active, then the verdict from `outcome.improved`: "Worked" (tick) or "No change" (no tick, ink). The staff id shows only while someone is on the way.
- Receipt: scenario clock at both ends of the axis, third legend item reads "Do nothing", "Actual" appears with the second measured point, band drawn if the engine supplies one. Outcome is one labelled line on the rule's own measure, before and after.
- Devices: Entrance card (was Store) with "inside", "In 15", "Out 8" over one shared "/min", and the forecast as "+5 min 115 95–134", smaller than the measured count and set as a prediction; Sign card without the bare "4"; Fitting card with a small door map, a key that lists only states present, "Queue" and "Wait"; phone with the reason and "Sent 12:28" under the task, pool as "Floor 3", "Counters 3" (role ids in the tooltip).
- Staff phone countdown (src/ui/lib/arrival.ts): the ring beside "Ready" now runs from the arrival of whoever finishes last. A task for several people ("Prepare for peak" sends three) used to count from the first arrival, so the ring was already at 0 when the button became live. The length follows the errand: 6 s at the door, 10 s at the sign, set-up plus 6 s at a counter or the queue.
- Link: chip is "5G" with the simulated ring (age in the tooltip); in an outage "Link lost 0:30". Panel shows "Source: ..." for the selected profile, greys the delays while the link is down, and the outage switch is an icon button in its header (`data-testid="drop-link"` kept).
- Timeline: the plan ahead of the playhead is a dashed outline and fades while the link is down.
- Fixture states added: `&ui=nochange` (checked, no improvement), `verified` now carries `improved: true`.

## Word counts at 1920x1080 (budget)
- Real engine, `node scripts/capture-stills.mjs --round dev-ui` then `node scripts/gate.mjs words`: S01 23 (30), S02 43 (60), S03 38 (40), S04 23 (40), S05 43 (50), S06 25 (50), S07 37 (45), S08 40 (40). Gate passes. S08 has no room, see "Needs from others". S03 has two words of room: its sign card repeats the customer sign's six words.

## Not done
- S04 framing is partly done: the cubicle fronts and the waiting lane are centred, but zone A stands in front of zone C from any view that shows the cubicle fronts, so its racks still fill the lower right and run under the timeline.
- Forecast band on the receipt: waits on the engine (see "Needs from others").
- 3D pills and tags (state words, outage wording, gate tag, held state): perf's, listed above.

## Commands (set the temp folder first, drive C: is off limits)
- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp`
- Type check: `cd E:/Ai/ainxt-research/omniflow && npx tsc --noEmit`
- Slop gate: `node scripts/gate.mjs slop`
- Stills: `node scripts/capture-stills.mjs --round dev-ui` (add `--fixture` for the frozen snapshot), then `node scripts/gate.mjs words`
- Several pages at one size with camera, free rectangle and word count printed, and a contact sheet: `SHEET=x.jpg node .tmp/scratch/ui3/cam.mjs 1440 900 .tmp/scratch/ui3/out "S04=shot=S04&seed=7&fixture=1" "S07=shot=S07&seed=7&fixture=1&ui=linkdown&panel=link"` (env `BOX=1` draws the free rectangle, `WORDS=1` lists the counted words, `PANELS=1` the panel boxes)
- Fixture states: add `&ui=sent|accepted|arrived|effect|verified|nochange|withheld|verify|signon|signeffect|attendant|linkdown` and `&stage=staff`, `&panel=link`, `&compare=1`
- Live checks: `node .tmp/scratch/live.mjs <outdir> [incidents]` (38 checks: landing, rail, speed, seek, link, compare, alerts, phone, escalation)
